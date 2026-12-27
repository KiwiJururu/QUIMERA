function combatPanel({root,get,esc,options,changed,locked,rules,C,attack}){
  const $=selector=>root.querySelector(selector);
  let open=false,feedback='';
  function html(d){
    const s=get(),c=C.info(s);
    const btn=(op,title,disabled=false)=>`<button data-act="${op}" ${disabled?'disabled':''}>${title}</button>`;
    return `<section><details id="combat" ${open?'open':''}>
      <summary>Combate · ${c.left}/${d.actions} ações · ${c.conditions.length} condições</summary>
      <div class="stats"><span><b>${c.attacks}</b>Ataques</span><span><b>${c.reactions}</b>Reações</span><span><b>${d.movement} m</b>Movimento</span></div>
      <div class="dice">${btn('action','Gastar ação',!c.left)}${btn('restore','Devolver ação',!c.spent)}
      ${btn('react',`Reagir · ${c.cost} PD`,!c.canReact)}${btn('aim',c.aim?'Mira preparada':'Mirar · 1 ação',c.aim||!c.left)}
      ${btn(c.guard?'open':'guard',c.guard?'Abrir guarda':'Erguer guarda · 1 ação',!c.guard&&!c.left)}
      ${btn('attack',`Atacar · ${c.attacks} Regresso(s)`,!c.left)}</div>
      ${c.guard?`<p class="effect">Guarda frontal · bloqueio do equipamento ${d.bag.block}. Primeiro bloqueio frontal sem reação nem PD.</p>`:''}
      ${c.aim?'<p>Trunfo no próximo ataque à distância deste turno.</p>':''}
      ${d.state.pd===1||d.state.pd===0?'<p>Revés nas reações.</p>':''}
      <div class="dice">${btn('turn','Novo turno')}${btn('round','Nova rodada')}</div>
      <p>Turno renova ações e ataques. Rodada renova reações e desconta uma rodada das condições temporárias.</p>
      <output aria-live="polite">${esc(feedback)}</output>
      <h3>Condições</h3>
      ${c.conditions.map((x,i)=>`<div class="skill"><b>${esc(x.name)}</b> · ${x.duration?x.duration+' rodada(s)':'até remover'}
        <p>${esc(x.note)}</p><p>${esc(C.effects[x.name])}</p>
        <button data-clear="${i}">Remover ${esc(x.name)}</button></div>`).join('')}
      <form id="addStatus"><label>Condição<select name="condition">${options(Object.keys(C.effects).sort((a,b)=>a.localeCompare(b,'pt-BR')).map(t=>[t,t]),'Caído')}</select></label>
        <p id="description"></p>
        <label>Rodadas restantes · 0 para remoção manual<input name="duration" type="number" min="0" max="999" required value="0"></label>
        <label>Fonte ou efeito específico<input name="note" maxlength="160"></label>
        <button class="primary">Aplicar ou atualizar condição</button>
      </form>
      <p>Dano contínuo, testes de remoção e efeitos situacionais são resolvidos pela mesa. Avançar o turno não desconta PV automaticamente.</p>
    </details></section>`;
  }
  function bind(){
    const el=$('#combat'),form=$('#addStatus');
    el.ontoggle=()=>{if(el.isConnected)open=el.open};
    const show=()=>$('#description').textContent=C.effects[form.elements.condition.value];
    form.elements.condition.onchange=show;show();
    const finish=msg=>{open=true;feedback=msg;changed()};
    form.onsubmit=e=>{
      e.preventDefault();
      if(locked())return;
      const f=new FormData(form);
      C.condition(get(),f.get('condition'),Number(f.get('duration')),f.get('note'));
      finish(f.get('condition')+' aplicada.');
    };
    el.onclick=e=>{
      const b=e.target.closest('[data-act],[data-clear]');
      if(!b||b.disabled||locked()||!b.isConnected)return;
      const s=get(),op=b.dataset.act;
      if(op==='attack'){open=true;attack();return}
      if(b.dataset.clear!=null){
        const name=C.read(s).conditions[b.dataset.clear].name;
        C.condition(s,name,0,'',true);
        finish(name+' removida.');return;
      }
      if(op==='round'&&!confirm('Renovar reações e avançar as durações desta ficha em uma rodada?'))return;
      if(op==='turn'&&!confirm('Renovar ações e ataques e encerrar mira e guarda?'))return;
      const cost=C.info(s).cost;
      if(op==='react'&&cost&&!confirm(`Gastar ${cost} PD na reação?`))return;
      try{
        C.act(s,op);
        const tick=op==='turn'?C.read(s).conditions.filter(x=>['Sangrando','Em Chamas','Envenenado','Possuído'].includes(x.name)):[];
        finish(tick.length?'Resolva no início do turno: '+tick.map(x=>x.name).join(', '):b.textContent+' · registrado');
      }catch(err){alert(err.message)}
    };
  }
  return {html,bind};
}
