// Only explicit changes to Novo sheets. The private turn tracker is independent.
function novoAdjust(id){
  const R=QuimeraSystems,C=combatRules(R),cid=currentCampaign?.id,uid=user?.id;
  const permitted=()=>uid&&uid===user?.id&&currentRole==='master'&&currentCampaign?.id===cid&&currentCampaign.system_version==='novo';
  if(!permitted())return;
  const rows=structuredClone(chars.filter(x=>id?x.id===id:x.kind==='player'));
  if(!rows.length||rows.some(x=>!x.updated_at||R.resolve(currentCampaign,x)!=='novo'))return;
  const opts=xs=>xs.map(x=>`<option>${esc(x)}</option>`).join('');
  const names=Object.keys(C.effects).sort((a,b)=>a.localeCompare(b,'pt-BR'));
  showModal(id?'Ajustar · '+rows[0].name:'Distribuir PA',`<form id="quickForm" style="display:grid;gap:12px">
    ${id?`<label>Operação <select id="operation">
      <option value="physical">Dano por aspecto</option><option value="mental">Dano mental</option>
      <option value="direct">Dano direto</option>${['pv','ps','pd'].map(k=>`<option value="${k}">Ajustar ${k.toUpperCase()} (+ ou −)</option>`).join('')}
      <option value="pa">Conceder PA</option><option value="add">Aplicar condição</option>
      <option value="remove">Remover condição</option></select></label>`:
      rows.map((x,i)=>`<label><input style="width:auto" type="checkbox" data-recipient="${i}" checked> ${esc(x.name)}</label>`).join('')}
    <label>Quantidade${id?'':' por jogador'} <input id="amount" type="number" value="1" step="1"></label>
    <label>Aspecto <select id="aspect">${opts(C.aspects)}</select></label>
    <label><input style="width:auto" id="bright" type="checkbox"> Sucesso Brilhante</label>
    <label><input style="width:auto" id="armor" type="checkbox"> Colete balístico ou blindagem</label>
    <label>Resistência <select id="resist">${opts(R.resistances)}</select></label>
    <label>Arredondamento do saldo <select id="rounding"><option value="">Solicitar escolha se necessário</option><option value="floor">Para baixo</option><option value="ceil">Para cima</option></select></label>
    <label>Condição <select id="effect">${opts(names)}</select></label>
    <label>Rodadas (0 para remoção manual) <input type="number" id="duration" min="0" max="999" value="0"></label>
    <div id="preview" aria-live="polite" style="white-space:pre-line"></div>
    <button class="btn primary" type="submit">Confirmar ajuste</button></form>`);
  const form=$('#quickForm'),q=k=>form.querySelector('#'+k),submit=form.querySelector('button');
  let busy=false;
  function preview(){
    const op=q('operation')?.value||'pa',status=['add','remove'].includes(op);
    const damage=['physical','mental','direct'].includes(op);
    for(const [field,visible] of Object.entries({amount:!status,aspect:op==="physical",bright:op==="physical",armor:op==="physical"&&q("aspect").value==="Balístico",resist:damage,rounding:damage,effect:status,duration:op==='add'})){
      const el=q(field);
      el.disabled=!visible;
      el.parentElement.style.display=visible?'':'none';
    }
    submit.disabled=true;
    try{
      const amount=q('amount').valueAsNumber;
      if(!status&&(!Number.isSafeInteger(amount)||!amount))throw Error('Informe um número inteiro diferente de zero.');
      const plans=rows.flatMap((row,i)=>{
        if(!id&&!form.querySelector(`[data-recipient="${i}"]`).checked)return [];
        const s=structuredClone(row.sheet),d=R.stats(s);
        let msg;
        if(status){
          const name=q('effect').value;
          if(op==='remove'&&!C.has(s,name))throw Error('Condição ausente. Ativas — '+(d.conditions.join(', ')||'nenhuma'));
          const previous=C.read(s).conditions.find(x=>x.name===name);
          C.condition(s,name,op==='remove'?0:q('duration').valueAsNumber,previous?.note,op==='remove');
          msg=(op==='remove'?'Remover ':previous?'Renovar ':'Aplicar ')+name+'\n'+C.effects[name];
        }else if(op==='pa'){
          const a=C.award(s,amount);
          s.char.pa=a.after;
          msg=`PA ${a.before} → ${a.after}${a.excess?' · Excedente sem crédito +'+a.excess:''}`;
        }else{
          const hit=damage?C.hit(s,op,amount,q('resist').value,q('aspect').value,q('bright').checked,q('armor').checked):null;
          const key=hit?.key||op,before=d.current[key];
          let next=hit?.after??(before+amount);
          if(!Number.isInteger(next)){
            const rounding=q('rounding').value;
            if(!hit||!['floor','ceil'].includes(rounding))throw Error('Saldo fracionário ('+next+'). Escolha o arredondamento.');
            next=Math[rounding](next);
          }
          if(hit)C.applyHit(s,hit,next);else if(before!==next)R.adjust(s,key,next);
          msg=`${key.toUpperCase()} ${before} → ${R.stats(s).current[key]}`;
          if(hit)msg+=' · Redução '+hit.reduction+(hit.note?' · '+hit.note:'');
        }
        return [{row,s,msg:row.name+' · '+msg,changed:JSON.stringify(s)!==JSON.stringify(row.sheet)}];
      });
      q('preview').textContent=plans.map(p=>p.msg).join('\n')||'Selecione pelo menos um jogador.';
      const changes=plans.filter(p=>p.changed);
      submit.disabled=busy||!changes.length;
      return changes;
    }catch(e){q('preview').textContent=e.message;return []}
  }
  form.oninput=preview;
  preview();
  form.onsubmit=async e=>{
    e.preventDefault();
    if(busy||!permitted())return;
    const plans=preview();
    if(!plans.length)return;
    busy=true;
    form.querySelectorAll('button,input,select').forEach(el=>el.disabled=true);
    const results=[];
    for(const {row,s} of plans){
      if(!permitted()||!form.isConnected)break;
      try{
        if(R.resolve(currentCampaign,row)!=='novo'||chars.find(x=>x.id===row.id)?.updated_at!==row.updated_at)
          throw Error('Ficha alterada. Nenhum ajuste aplicado.');
        const {data,error}=await sb.from('characters').update({sheet:s}).eq('id',row.id)
          .eq('campaign_id',cid).eq('updated_at',row.updated_at).eq('is_archived',false).select('id').maybeSingle();
        if(error)throw Error('Não foi possível confirmar. Confira a ficha.');
        if(data?.id!==row.id)throw Error('Ficha alterada ou indisponível. Reabra para revisar.');
        results.push(row.name+' · Salvo');
      }catch(err){results.push(row.name+' · '+err.message)}
    }
    if(permitted()){
      if(form.isConnected)form.textContent=results.join('\n');
      form.style.whiteSpace='pre-line';
      scheduleRefresh();
    }
  };
}
