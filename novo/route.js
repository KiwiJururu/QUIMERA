const SUPABASE_URL='https://zdhztatcmxxpehbqhvat.supabase.co',KEY='sb_publishable_afNazfZ4b57Oggo6VAK3Rg_p8jdsV1A',db=window.supabase.createClient(SUPABASE_URL,KEY),ID=new URLSearchParams(location.search).get('id');
function withTimeout(p,ms,msg){return Promise.race([Promise.resolve(p),new Promise((_,rej)=>setTimeout(()=>rej(new Error(msg)),ms))])}
function cachedSession(){try{const raw=localStorage.getItem('sb-zdhztatcmxxpehbqhvat-auth-token');if(!raw)return null;const p=JSON.parse(raw);const candidate=p?.currentSession||p?.session||p;if(candidate?.access_token)return candidate}catch{}return null}
async function sessionSafe(){try{const r=await withTimeout(db.auth.getSession(),3500,'tempo limite ao recuperar a sessão');if(r?.data?.session)return r.data.session}catch(e){console.warn('[Quimera auth]',e)}return cachedSession()}
async function directCharacter(session){const qs=new URLSearchParams({id:'eq.'+ID,select:'*'});const r=await withTimeout(fetch(SUPABASE_URL+'/rest/v1/characters?'+qs.toString(),{headers:{apikey:KEY,Authorization:'Bearer '+session.access_token},cache:'no-store'}),6000,'tempo limite ao carregar a ficha');let body=null;try{body=await r.json()}catch{}if(!r.ok)throw new Error(body?.message||('erro '+r.status+' ao carregar a ficha'));if(!Array.isArray(body)||!body[0])throw new Error('ficha não encontrada ou sem permissão');return body[0]}
async function loadCharacter(session){try{const q=await withTimeout(db.from('characters').select('*').eq('id',ID).single(),5000,'tempo limite da consulta');if(!q.error&&q.data)return q.data;if(q.error)throw q.error}catch(e){console.warn('[Quimera query fallback]',e)}return directCharacter(session)}

let sheetContext;
function loadScript(src) {
  return new Promise((resolve,reject)=>{
    const el = document.createElement('script');
    el.async = false;
    el.onload = resolve;
    el.onerror = ()=>reject(Error('Erro ao carregar a ficha. Verifique sua conexão.'));
    el.src = src;
    document.body.append(el);
  });
}
async function openSheet() {
  if (!ID) return location.replace('/');
  const session = await sessionSafe();
  if (!session) throw Error('Entre novamente para abrir a ficha.');
  const character = await loadCharacter(session);
  if (character.id !== ID) throw Error('Personagem não encontrado.');
  const {data:campaign,error} = await withTimeout(db.from('campaigns').select('*')
    .eq('id',character.campaign_id).single(),8000,'Tempo esgotado ao buscar a campanha.');
  if (error) throw error;
  const version = QuimeraSystems.resolve(campaign,character);
  sheetContext = {character,campaign,session};
  if (version === 'novo') {
    await Promise.all([loadScript('/novo/catalog.js'),loadScript('/novo/advantages.js'),loadScript('/novo/tests.js'),loadScript('/novo/powers.js'),loadScript('/novo/power-panel.js'),loadScript('/novo/inventory.js'),loadScript('/novo/bag-panel.js'),loadScript('/novo/combat.js'),loadScript('/novo/combat-panel.js'),loadScript('/novo/sheet.js')]);
    return openNovoSheet(sheetContext,db);
  }
  const fragment = document.querySelector('#classic-sheet').content;
  const scripts = Array.from(fragment.querySelectorAll('script'),el=>{
    const src=el.getAttribute('src');
    el.remove();
    return src;
  });
  fragment.querySelector('h1 small').textContent='Quimera Clássico';
  document.body.replaceChildren(fragment);
  document.body.inert=true;
  await Promise.all(scripts.map(loadScript));
  // First render must use the final classic functions, including all extensions.
  await boot();
  document.body.inert=false;
}
openSheet().catch(error=>{
  const box = document.createElement('section');
  box.style.cssText='padding:24px;text-align:center';
  const msg=document.createElement('p');
  msg.textContent=error.message || 'Falha ao carregar a ficha.';
  const retry=document.createElement('button');
  retry.textContent='Tentar novamente';
  retry.onclick=()=>location.reload();
  const home=document.createElement('a');
  home.href='/';
  home.textContent=' Voltar às campanhas';
  box.append(msg,retry,home);
  document.body.inert=false;
  document.body.replaceChildren(box);
});
