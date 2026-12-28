// Preview da branch. Dados inventados e persistência apenas neste navegador.
// Este substituto de demonstração nunca faz requisições à API do Supabase.
(function(){
  const storage='quimera-preview-fixture-v1',roleKey=storage+':role';
  const master='demo-mestre',player='demo-jogador';
  let memory,role='master',channels=new Set();
  try{role=sessionStorage.getItem(roleKey)==='player'?'player':'master'}catch{}
  const uid=role==='master'?master:player;
  const copy=x=>structuredClone(x);
  function fixture(){
    const novo={id:'demo-novo',name:'Novo Quimera · demonstração',description:'Campanha fictícia para experimentar a ficha.',system_version:'novo',initiative:[],invite_code:'NOVOTEST',owner_id:master};
    const classic={id:'demo-classico',name:'Clássico · demonstração',description:'Exemplo fictício da ficha antiga.',initiative:[],invite_code:'CLASTEST',owner_id:master};
    const nova=QuimeraSystems.create('Lia','Jogador teste','Humano','Médio');
    nova.attrs.DES=2;
    const npc=QuimeraSystems.create('Guardião','','Espírito','Grande');npc.attrs.EXI=2;
    const old={char:{name:'Renan',player:'Jogador teste',concept:'Exemplo clássico',level:1,armor:0,pa:0,pressure:0,inventory:'',notes:'',luckNumber:'',otherResources:''},attrs:{CON:2,FOR:0,DES:0,INT:0,PER:0,CAR:0,ESP:0},resources:{pv:null,ps:null,pd:null},skills:{},modifiers:[],advantages:{},luckSources:{},advPayments:{},creation:{enabled:false,pa:0},bonds:[]};
    const stamp=new Date().toISOString();
    for(const c of [novo,classic]){c.created_at=stamp;c.updated_at=stamp;}
    const row=(id,c,name,sheet,kind='player')=>({id,campaign_id:c.id,name,kind,sheet,level:sheet.char.level,owner_user_id:kind==='player'?player:null,player_name:kind==='player'?'Jogador teste':null,folder_id:null,is_archived:false,is_in_scene:true,created_by:master,updated_at:stamp,created_at:stamp});
    return {campaigns:[novo,classic],campaign_members:[novo,classic].flatMap(c=>[{campaign_id:c.id,user_id:master,role:'master'},{campaign_id:c.id,user_id:player,role:'player'}]),characters:[row('demo-lia',novo,'Lia',nova),row('demo-guardiao',novo,'Guardião',npc,'npc'),row('demo-renan',classic,'Renan',old)],folders:[]};
  }
  function get(){
    try{const json=localStorage.getItem(storage);if(json)return JSON.parse(json)}catch{}
    if(!memory)memory=fixture();
    return copy(memory);
  }
  function save(data){memory=copy(data);try{localStorage.setItem(storage,JSON.stringify(data))}catch{}}
  const id=()=>'demo-'+(globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2));
  const member=(data,c)=>data.campaign_members.find(m=>m.campaign_id===c&&m.user_id===uid);
  const isMaster=(data,c)=>member(data,c)?.role==='master';
  function visible(t,row,data){
    if(t==='campaigns')return !!member(data,row.id);
    if(t==='campaign_members')return row.user_id===uid||isMaster(data,row.campaign_id);
    if(t==='folders')return isMaster(data,row.campaign_id);
    if(t==='characters')return isMaster(data,row.campaign_id)||row.kind==='player'&&row.owner_user_id===uid&&!!member(data,row.campaign_id);
    return false;
  }
  function notify(t,event,row,old){
    for(const ch of channels)for(const listener of ch.handlers){
      const f=listener.filter;
      if(f.table!==t||f.event!=='*'&&f.event!==event)continue;
      if(f.filter){
        const [k,v]=f.filter.split('=eq.');
        if(String(row?.[k]??old?.[k])!==v)continue;
      }
      setTimeout(()=>listener.cb({eventType:event,new:copy(row||{}),old:copy(old||{})}),0);
    }
  }
  // localStorage is shared by tabs, while simulated roles are per tab.
  // The storage event mirrors only visible row changes into each tab.
  window.addEventListener('storage',event=>{
    if(event.key!==storage)return;
    try{
      const old=event.oldValue?JSON.parse(event.oldValue):null;
      const next=event.newValue?JSON.parse(event.newValue):null;
      if(!old||!next)return;
      memory=copy(next);
      for(const table of ['campaigns','characters','folders','campaign_members']){
        const key=r=>r.id||r.campaign_id+':'+r.user_id;
        const before=new Map(old[table].map(r=>[key(r),r]));
        const after=new Map(next[table].map(r=>[key(r),r]));
        for(const [k,row] of after){
          const prev=before.get(k);
          if(!visible(table,row,next))continue;
          if(!prev)notify(table,'INSERT',row);
          else if(JSON.stringify(prev)!==JSON.stringify(row))notify(table,'UPDATE',row,prev);
        }
        for(const [k,row] of before)
          if(!after.has(k)&&visible(table,row,old))notify(table,'DELETE',null,row);
      }
    }catch{/* An invalid or cleared demo is ignored until the page is re-opened. */}
  });
  const session={access_token:'demo-only',user:{id:uid,user_metadata:{display_name:role==='master'?'Mestre teste':'Jogador teste'}}};
  const ok=data=>({data,error:null}),err=message=>({data:null,error:{message}});
  const client={
    auth:{getSession:async()=>ok({session}),onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}},
      signOut:async()=>{location.href='/';return ok(null)}},
    channel(){return {handlers:[],on(_type,filter,cb){this.handlers.push({filter,cb});return this},subscribe(callback){channels.add(this);setTimeout(()=>callback?.('SUBSCRIBED'),0);return this}}},
    removeChannel(ch){channels.delete(ch)},
    async rpc(name,args){
      const data=get();
      if(name==='create_campaign'||name==='create_novo_campaign'){
        const nameValue=String(args.p_name||'').trim();if(!nameValue)return err('Digite um nome.');
        const campaign={id:id(),name:nameValue,description:args.p_description||'',owner_id:uid,initiative:[],invite_code:id().slice(-8).toUpperCase()};
        campaign.updated_at=campaign.created_at=new Date().toISOString();
        if(name==='create_novo_campaign')campaign.system_version='novo';
        data.campaigns.push(campaign);data.campaign_members.push({campaign_id:campaign.id,user_id:uid,role:'master'});save(data);
        return ok(campaign.id);
      }
      if(name==='join_campaign_by_code'){
        const c=data.campaigns.find(x=>x.invite_code===String(args.code||'').toUpperCase().trim());
        if(!c)return err('Código de demonstração inválido.');
        if(!member(data,c.id))data.campaign_members.push({campaign_id:c.id,user_id:uid,role:'player'});
        save(data);return ok(c.id);
      }
      return err('Operação indisponível na demonstração.');
    },
    from(table){
      let filters=[],orders=[],op='select',payload,one=false,required=false;
      const q={
        select(){return this},eq(k,v){filters.push(r=>r[k]===v);return this},
        in(k,v){filters.push(r=>v.includes(r[k]));return this},
        order(k,o={}){orders.push([k,o.ascending!==false]);return this},
        single(){one=true;required=true;return this},maybeSingle(){one=true;return this},
        insert(v){op='insert';payload=v;return this},update(v){op='update';payload=v;return this},delete(){op='delete';return this},
        then(resolve,reject){return Promise.resolve().then(()=>{
          const data=get(),rows=data[table];
          if(!Array.isArray(rows))return err('Tabela indisponível na demonstração.');
          let selected=rows.filter(r=>visible(table,r,data)&&filters.every(f=>f(r)));
          if(op==='insert'){
            const values=Array.isArray(payload)?payload:[payload],changed=[];
            for(const value of values){
              const stamp=new Date().toISOString(),row={id:id(),is_archived:false,is_in_scene:false,folder_id:null,updated_at:stamp,created_at:stamp,...copy(value)};
              if(!visible(table,row,data))return err('Sem permissão na demonstração.');
              if(table==='characters'&&(data.campaigns.find(c=>c.id===row.campaign_id)?.system_version??'classic')!==(row.sheet?.quimeraSystem??'classic'))return err('Ficha incompatível.');
              changed.push(row);
            }
            rows.push(...changed);save(data);changed.forEach(r=>notify(table,'INSERT',r));selected=changed;
          }else if(op==='update'||op==='delete'){
            if(table!=='characters'&&selected.some(r=>!isMaster(data,table==='campaigns'?r.id:r.campaign_id)))return err('Sem permissão na demonstração.');
            const changed=[];
            for(const row of selected){
              if(op==='update'){
                const old=copy(row),stamp=new Date(Math.max(Date.now(),Date.parse(row.updated_at||0)+1)).toISOString();
                const next={...row,...copy(payload),updated_at:stamp};
                if(!visible(table,next,data))return err('Sem permissão na demonstração.');
                if(table==='characters'&&(row.campaign_id!==next.campaign_id||(data.campaigns.find(c=>c.id===row.campaign_id)?.system_version??'classic')!==(next.sheet?.quimeraSystem??'classic')))return err('Ficha incompatível.');
                Object.assign(row,next);changed.push(row);notify(table,'UPDATE',row,old);
              }else{
                rows.splice(rows.indexOf(row),1);notify(table,'DELETE',null,row);changed.push(row);
                if(table==='campaigns')for(const t of ['characters','campaign_members','folders'])data[t]=data[t].filter(x=>x.campaign_id!==row.id);
              }
            }
            save(data);selected=changed;
          }
          for(const [k,asc] of orders.reverse())selected.sort((a,b)=>(String(a[k]??'').localeCompare(String(b[k]??'')))*(asc?1:-1));
          if(one&&required&&!selected.length)return err('Registro indisponível na demonstração.');
          return ok(copy(one?selected[0]??null:selected));
        }).then(resolve,reject)}
      };return q;
    }
  };
  window.supabase={createClient:()=>{if(!memory)save(get());return client}};
  document.addEventListener('DOMContentLoaded',()=>{
    document.documentElement.classList.add('quimera-demo');
    const style=document.createElement('style');
    style.textContent='.quimera-demo::before{content:"DEMONSTRAÇÃO · dados fictícios neste navegador";display:block;background:#f4c95d;color:#241b10;text-align:center;font:700 13px/1.4 system-ui;padding:7px}.demo-tools{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;padding:8px;background:#292238;color:white}.demo-tools button{padding:7px 12px;background:#403652;color:white;border:1px solid #8874ad;border-radius:8px}';
    document.head.append(style);
    if(location.pathname==='/ficha'||location.pathname==='/sheet.html')return;
    const bar=document.createElement('div');bar.className='demo-tools';
    const switcher=document.createElement('button');switcher.textContent=role==='master'?'Ver como jogador':'Ver como mestre';
    switcher.onclick=()=>{sessionStorage.setItem(roleKey,role==='master'?'player':'master');location.href='/'};
    const hint=document.createElement('small');hint.textContent='Abra duas abas para simular mestre e jogador.';hint.style.cssText='flex-basis:100%;text-align:center;color:#ece1fa;margin:0';
    const reset=document.createElement('button');reset.textContent='Reiniciar dados fictícios';
    reset.onclick=()=>{if(confirm('Reiniciar apenas a demonstração deste navegador?')){for(let i=localStorage.length-1;i>=0;i--){
      const k=localStorage.key(i);
      if(k===storage||k?.startsWith('quimera:demo-')||k?.startsWith('quimera:turns:v1:demo-')||k?.startsWith('quimera:secret:v1:demo-'))localStorage.removeItem(k);
    }location.href='/'}};
    bar.append(switcher,reset,hint);document.body.prepend(bar);
  });
})();
