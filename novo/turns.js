// Marcador local do mestre. Nenhuma escrita em campanhas ou fichas.
const NovoTurns=(()=>{
  const start=()=>({round:1,active:null,done:[]});
  const allowed=(campaign,role)=>campaign?.system_version==='novo'&&role==='master';
  const storageKey=(uid,cid)=>'quimera:turns:v1:'+uid+':'+cid;
  function normalize(state,ids){
    if(!Number.isSafeInteger(state?.round)||state.round<1||!Array.isArray(state.done))return start();
    const done=[...new Set(state.done.filter(id=>ids.includes(id)))];
    const active=ids.includes(state.active)&&!done.includes(state.active)?state.active:null;
    return {round:state.round,active,done};
  }
  function step(state,ids,action,id){
    const s=normalize(state,ids);
    if(action==='reset')return start();
    if(action==='end'&&s.active){
      s.done.push(s.active);
      s.active=null;
    }else if(action==='next'&&ids.length&&s.done.length===ids.length){
      return {...start(),round:s.round+1};
    }else if(ids.includes(id)&&action==='pick'&&!s.done.includes(id)&&s.active!==id){
      if(s.active)s.done.push(s.active);
      s.active=id;
    }else if(ids.includes(id)&&action==='toggle'&&s.active!==id){
      if(s.done.includes(id))s.done=s.done.filter(x=>x!==id);
      else s.done.push(id);
    }
    return s;
  }
  function intervention(current,op,id,ids){
    if(op==='newScene')return null;
    if(op==='intervene'&&!current&&ids.includes(id))return {id,pending:true};
    if(op==='skipDebt'&&current?.pending)return {...current,pending:false};
    return current;
  }
  const memory=new Map();
  function mount(container,campaign,role,uid,people,esc){
    if(!allowed(campaign,role)||!uid||!campaign.id)return;
    const key=storageKey(uid,campaign.id);
    const ids=people.map(p=>p.id);
    let data=memory.get(key);
    if(!data){
      try{data=JSON.parse(localStorage.getItem(key))}catch{}
      if(!data||typeof data!=='object'||Array.isArray(data))data={};
      memory.set(key,data);
    }
    const panel=document.createElement('details');
    panel.className='turns';
    panel.open=data.open??true;
    container.prepend(panel);
    function save(){
      try{
        localStorage.setItem(key,JSON.stringify(data));
      }catch{
        panel.querySelector('.turn-store').textContent='Salvamento indisponível. O controle vale só nesta aba.';
      }
    }
    function draw(){
      const s=normalize(data.state,ids);
      const active=people.find(p=>p.id===s.active);
      const complete=ids.length>0&&s.done.length===ids.length;
      const action=(name,label,i='',primary=false)=>`<button type="button" class="btn small ${primary?'primary':''}" data-turn="${name}" data-person="${i}">${label}</button>`;
      const name=p=>esc(p.name||'Sem nome');
      const hint=active?'Vez de '+name(active):complete?'Todos agiram':ids.length?'Escolha quem age':'Sem participantes';
      panel.innerHTML=`<summary>Iniciativa · Rodada ${s.round} <span>${s.done.length}/${ids.length} agiram</span>
          <strong aria-live="polite">${hint}</strong></summary>
        <div class="muted turn-store">Só o mestre · Salvo neste navegador</div>
        ${active?'<p>Escolha o próximo para encerrar o turno atual ou marque o fim do turno.</p>':''}
        ${people.map((p,i)=>{
          const playing=p.id===s.active,done=s.done.includes(p.id);
          return `<div class="turn-person ${playing?'playing':''}"><div><b>${name(p)}</b>
            <small>${p.kind==='player'?'Personagem':p.kind==='npc'?'NPC':'Monstro'} · ${playing?'Em turno':done?'Já agiu':'Aguarda'}</small></div>
            ${playing?action('end','Encerrar',i,true):done?action('toggle','Reabrir',i):
              action('pick',active?'Próximo':'Iniciar',i)+action('toggle','Pular',i)}</div>`;
        }).join('')}
        <div class="turn-actions">
          ${complete?action('next','Abrir rodada '+(s.round+1),'',true):''}
          ${data.previous?action('undo','Desfazer'):''}
          ${data.state?action('reset','Reiniciar combate'):''}
        </div>
        <div class="turn-person"><div><b>Intervenção · ${data.intervention?'Usada':'Disponível'}</b>
          <small>Uma por cena para o grupo · registro privado</small></div>
          ${data.intervention?action('newScene','Nova cena'):''}</div>
        ${data.intervention?`<p>${name(people.find(p=>p.id===data.intervention.id)??{name:'Personagem fora da cena'})} · ${data.intervention.pending?'Deve perder o próximo turno':'Turno perdido registrado'}</p>
          ${data.intervention.pending?action('skipDebt','Marcar turno perdido'):''}`:
          `<label>Quem realizou a Intervenção?<select id="interventionPerson">${people.filter(p=>p.kind==='player').map(p=>`<option value="${ids.indexOf(p.id)}">${name(p)}</option>`).join('')}</select></label>
          ${people.some(p=>p.kind==='player')?action('intervene','Registrar após teste de DES'):''}`}`;
    }
    panel.ontoggle=()=>{if(panel.isConnected){data.open=panel.open;save()}};
    panel.onclick=e=>{
      const button=e.target.closest('[data-turn]');
      if(!button||!panel.isConnected||!panel.contains(button))return;
      const op=button.dataset.turn;
      if(op==='reset'&&!confirm('Voltar à primeira rodada e limpar os turnos deste combate?'))return;
      if(['newScene','intervene','skipDebt'].includes(op)){
        if(op==='newScene'&&!confirm('Iniciar outra cena e liberar a Intervenção do grupo?'))return;
        if(op==='intervene'&&!confirm('Registrar uma Intervenção do grupo? O próximo turno deste personagem deve ser pulado.'))return;
        const index=Number(panel.querySelector('#interventionPerson')?.value);
        if(op==='intervene'&&people[index]?.kind!=='player')return;
        data.intervention=intervention(data.intervention,op,ids[index],ids);
        draw();save();return;
      }
      if(op==='undo'){
        data.state=normalize(data.previous,ids);
        data.previous=null;
      }else{
        data.previous=normalize(data.state,ids);
        data.state=step(data.state,ids,op,ids[Number(button.dataset.person)]);
      }
      draw();save();
    };
    draw();
  }
  return {allowed,start,normalize,step,storageKey,mount,intervention};
})();
if(typeof module!=='undefined')module.exports=NovoTurns;
