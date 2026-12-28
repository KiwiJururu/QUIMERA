// Real Auth, PostgREST and Realtime on a disposable local-only Supabase stack.
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {randomUUID} from 'node:crypto';

const url = new URL(process.env.API_URL||'http://127.0.0.1:54321');
assert.equal(url.origin,'http://127.0.0.1:54321','Only the isolated localhost Supabase is allowed');
const key=process.env.ANON_KEY;
assert.ok(key,'Missing local anonymous key');
const tag=randomUUID().slice(0,8);
async function request(path,{token,method='GET',body,representation=false,expectFailure=false}={}){
  const res=await fetch(new URL(path,url),{
    method,headers:{apikey:key,Authorization:'Bearer '+(token||key),'Content-Type':'application/json',...(representation?{Prefer:'return=representation'}:{})},
    body:body===undefined?undefined:JSON.stringify(body), signal:AbortSignal.timeout(15000),
  });
  const text=await res.text();
  const data=text?JSON.parse(text):null;
  if(expectFailure){assert.ok(!res.ok,path+' unexpectedly succeeded');return data}
  assert.ok(res.ok,method+' '+path.split('?')[0]+' HTTP '+res.status+' '+(data?.message||data?.msg||''));
  return data;
}
async function account(label){
  const email=label+'.'+tag+'@example.com',password='Fixture_'+randomUUID();
  await request('/auth/v1/signup',{method:'POST',body:{email,password,data:{display_name:label}}});
  const data=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
  assert.ok(data.access_token&&data.user.id);
  return {token:data.access_token,id:data.user.id};
}
const rest='/rest/v1/';
const rpc=(name,body,u)=>request(rest+'rpc/'+name,{method:'POST',body,token:u.token});
const list=(table,q,u)=>request(rest+table+'?'+new URLSearchParams(q),{token:u.token});
const insert=(table,body,u)=>request(rest+table,{method:'POST',body,token:u.token,representation:true});
const update=(table,q,body,u)=>request(rest+table+'?'+new URLSearchParams(q),{method:'PATCH',body,token:u.token,representation:true});
const clients=[];
const waitFor=async (fn,msg,ms=20000)=>{
  const until=Date.now()+ms;
  while(Date.now()<until){const v=fn();if(v)return v;await sleep(100)}
  throw Error(msg);
};
async function realtime(u,id){
  const wsUrl=new URL('/realtime/v1/websocket',url);wsUrl.protocol='ws:';
  wsUrl.searchParams.set('apikey',key);wsUrl.searchParams.set('vsn','1.0.0');
  const ws=new WebSocket(wsUrl),events=[],topic='realtime:fixture-'+randomUUID();
  const c={ws,events};clients.push(c);
  ws.addEventListener('message',e=>{events.push(JSON.parse(e.data))});
  await waitFor(()=>ws.readyState===WebSocket.OPEN,'Realtime socket not open');
  ws.send(JSON.stringify({topic,event:'phx_join',ref:'1',join_ref:'1',payload:{
    config:{broadcast:{ack:false,self:false},presence:{enabled:false},private:false,
      postgres_changes:[{event:'UPDATE',schema:'public',table:'characters',filter:'id=eq.'+id}]},
    access_token:u.token}}));
  let n=1;c.timer=setInterval(()=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify({event:'heartbeat',topic:'phoenix',ref:String(++n),payload:{}}))},10000);
  const reply=await waitFor(()=>events.find(e=>e.event==='phx_reply'&&e.ref==='1'),'Realtime join failed');
  assert.equal(reply.payload.status,'ok');
  // Wait for the Postgres subscription to be registered, rather than just the WebSocket join.
  await waitFor(()=>events.find(e=>e.event==='system'&&e.payload?.extension==='postgres_changes'&&e.payload?.status==='ok'),'Postgres Changes did not subscribe');
  return c;
}
try{
  const [gm,player,outsider]=await Promise.all(['mestre','jogador','visitante'].map(account));
  const classic=await rpc('create_campaign',{p_name:'Clássica '+tag,p_description:null},gm);
  const novo=await rpc('create_novo_campaign',{p_name:'Novo '+tag,p_description:null},gm);
  assert.ok(classic&&novo&&classic!==novo);
  const [c]=await list('campaigns',{id:'eq.'+novo,select:'*'},gm);
  assert.equal(c.system_version,'novo');
  assert.equal((await list('campaigns',{id:'eq.'+classic},gm))[0].system_version,null);
  assert.deepEqual(await list('campaigns',{id:'eq.'+novo},player),[]);
  assert.equal(await rpc('join_campaign_by_code',{code:c.invite_code},player),novo);
  assert.equal((await list('campaigns',{id:'eq.'+novo},player)).length,1);
  const npc=(await insert('characters',{campaign_id:novo,kind:'npc',name:'NPC privado',created_by:gm.id,sheet:{quimeraSystem:'novo'}},gm))[0];
  const pc=(await insert('characters',{campaign_id:novo,kind:'player',name:'Ficha fictícia',owner_user_id:player.id,created_by:player.id,sheet:{quimeraSystem:'novo',resources:{pv:8}}},player))[0];
  assert.deepEqual(await list('characters',{id:'eq.'+npc.id},player),[]);
  assert.deepEqual(await list('characters',{id:'eq.'+pc.id},outsider),[]);
  assert.deepEqual(await update('characters',{id:'eq.'+npc.id},{name:'Bloqueado'},player),[]);
  await request(rest+'characters',{method:'POST',token:gm.token,body:{campaign_id:novo,kind:'npc',name:'Misturada',created_by:gm.id,sheet:{}},expectFailure:true});
  await request(rest+'characters?'+new URLSearchParams({id:'eq.'+pc.id}),{
    method:'PATCH',token:player.token,body:{sheet:{...pc.sheet,char:{armor:0},creation:{enabled:false}}},expectFailure:true});
  console.log('PASS Auth, invites, row-level restrictions and stale classic client rejection');
  const [m,p,o]=await Promise.all([realtime(gm,pc.id),realtime(player,pc.id),realtime(outsider,pc.id)]);
  // Two independent authenticated sessions attempt to write the same version.
  const q={id:'eq.'+pc.id,campaign_id:'eq.'+novo,updated_at:'eq.'+pc.updated_at};
  const changes=await Promise.all([update('characters',q,{sheet:{quimeraSystem:'novo',resources:{pv:7}}},gm),
    update('characters',q,{sheet:{quimeraSystem:'novo',resources:{pv:6}}},player)]);
  assert.deepEqual(changes.map(x=>x.length).sort(),[0,1],'CAS must reject one stale edit');
  const winner=changes.find(x=>x.length)[0];
  const match=x=>x.events.find(e=>e.event==='postgres_changes'&&e.payload?.data?.record?.id===pc.id&&
    e.payload.data.record.sheet?.resources?.pv===winner.sheet.resources.pv);
  await Promise.all([waitFor(()=>match(m),'Master has not received Realtime event'),waitFor(()=>match(p),'Player has not received Realtime event')]);
  await sleep(1500);
  assert.equal(o.events.filter(e=>e.event==='postgres_changes').length,0,'Unauthorized Realtime event');
  assert.equal((await list('characters',{id:'eq.'+pc.id},player))[0].sheet.resources.pv,winner.sheet.resources.pv);
  console.log('PASS: two authenticated sessions, concurrent writes, Realtime event and unauthorized subscriber isolation');
}finally{
  for(const c of clients){clearInterval(c.timer);c.ws.close()}
}
