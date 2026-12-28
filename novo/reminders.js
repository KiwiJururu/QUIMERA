// Consulta exclusiva da interface do mestre. Lembretes não integram a ficha,
// não são enviados ao servidor e ficam separados por conta/campanha/personagem.
const NovoReminders=(()=>{
  const allowed=(campaign,role,uid)=>!!(uid&&campaign?.id&&campaign.system_version==='novo'&&role==='master');
  const storageKey=(uid,cid,id)=>'quimera:reminders:v1:'+JSON.stringify([uid,cid,id]);
  const views=new Map(),unpersisted=new Map();
  function capture(container){
    const panel=container?.querySelector('#novoReminders');
    if(!panel)return;
    const focused=panel.querySelector('textarea:focus');
    views.set(panel.dataset.scope,{open:panel.open,
      expanded:new Set([...panel.querySelectorAll('details[open]')].map(x=>x.dataset.reminderKey)),
      focus:focused?{id:focused.dataset.characterId,start:focused.selectionStart,end:focused.selectionEnd}:null});
  }
  function mount(container,campaign,role,uid,people,esc){
    if(!allowed(campaign,role,uid))return;
    const players=people.filter(p=>p.kind==='player'&&p.campaign_id===campaign.id);
    const scope=JSON.stringify([uid,campaign.id]),view=views.get(scope);
    const expanded=view?.expanded||new Set();
    const panel=document.createElement('details');
    panel.id='novoReminders';panel.className='reminders';panel.dataset.scope=scope;
    panel.open=view?.open??false;
    const C=combatRules(QuimeraSystems);
    const cards=players.map((p,i)=>{
      let effects=[],resources='',error='';
      try{
        QuimeraSystems.resolve(campaign,p);
        const d=QuimeraSystems.stats(p.sheet);
        effects=QuimeraSystems.effectDetails(p.sheet,d,C.effects);
        resources=['pv','ps','pd'].map(k=>k.toUpperCase()+' '+(d.current[k]??'—')+'/'+d.max[k]).join(' · ');
      }catch{
        error='Não foi possível consultar esta ficha. Abra a ficha completa para verificar.';
      }
      const key='player:'+p.id;
      return `<details class="reminder-player" data-reminder-key="${esc(key)}" ${expanded.has(key)?'open':''}>
        <summary><b>${esc(p.name||'Sem nome')}</b><small>${esc(p.player_name||p.sheet?.char?.player||'Jogador não informado')} · ${effects.length} efeito(s)</small></summary>
        ${resources?`<p class="reminder-stats">${esc(resources)}</p>`:''}
        ${error?`<p>${esc(error)}</p>`:effects.map(e=>{
          const effectKey=JSON.stringify([p.id,e.id]);
          return `<details class="reminder-effect" data-reminder-key="${esc(effectKey)}" ${expanded.has(effectKey)?'open':''}><summary>${esc(e.title)}</summary><p>${esc(e.text)}</p>${e.context?`<small>${esc(e.context)}</small>`:''}</details>`;
        }).join('')||'<p>Sem efeitos ativos.</p>'}
        <label class="reminder-label" for="master-note-${i}">Lembrete privado</label>
        <textarea id="master-note-${i}" data-player-note="${i}" rows="3" maxlength="1500" placeholder="Ganchos, condições a lembrar, combinações de regras..."></textarea>
        <small class="reminder-save" data-note-status="${i}" aria-live="polite"></small>
      </details>`;
    });
    panel.innerHTML=`<summary>Consulta rápida e lembretes <span>${players.length} personagem(ns)</span></summary>
      <p>Só o mestre · Lembretes neste navegador, separados por personagem. Não sincronizam entre aparelhos.</p>
      ${cards.join('')||'<p>Nenhum personagem de jogador nesta campanha.</p>'}`;
    const anchor=container.querySelector('.turns');
    if(anchor)anchor.after(panel);
    else (container.querySelector('.panel-head')||container.firstElementChild)?.after(panel);
    players.forEach((p,i)=>{
      const field=panel.querySelector('[data-player-note="'+i+'"]'),status=panel.querySelector('[data-note-status="'+i+'"]');
      const key=storageKey(uid,campaign.id,p.id);
      const setStatus=(saved)=>{status.textContent=saved?'Salvo neste navegador.':'Armazenamento indisponível. O rascunho fica apenas nesta aba.'};
      try{field.value=unpersisted.has(key)?unpersisted.get(key):localStorage.getItem(key)||'';setStatus(!unpersisted.has(key))}
      catch{field.value=unpersisted.get(key)||'';setStatus(false)}
      field.oninput=()=>{
        try{
          if(field.value)localStorage.setItem(key,field.value);else localStorage.removeItem(key);
          unpersisted.delete(key);setStatus(true);
        }catch{unpersisted.set(key,field.value);setStatus(false)}
      };
    });
    // Preserve o foco no mesmo personagem quando a campanha atualiza em tempo real.
    if(view?.focus){
      const i=players.findIndex(p=>p.id===view.focus.id);
      if(i>=0){
        const field=panel.querySelector('[data-player-note="'+i+'"]');
        if(field&&panel.open){field.focus({preventScroll:true});field.setSelectionRange(view.focus.start,view.focus.end)}
      }
      view.focus=null;
    }
    // capture() é chamado antes de reconstruir o painel; índices podem mudar,
    // então a identidade do foco precisa ser o ID persistente do personagem.
    panel.querySelectorAll('textarea').forEach((field,i)=>field.dataset.characterId=players[i].id);
  }
  return {allowed,storageKey,capture,mount};
})();
if(typeof module!=='undefined')module.exports=NovoReminders;
