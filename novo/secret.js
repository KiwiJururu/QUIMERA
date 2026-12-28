// Rolagens privadas. O histórico permanece neste navegador por mestre e campanha.
const NovoSecret=(()=>{
  const key=(uid,cid)=>'quimera:secret:v1:'+uid+':'+cid;
  const allowed=(campaign,role)=>campaign?.system_version==='novo'&&role==='master';
  function append(history,entry){return [entry,...history].slice(0,20)}
  function message(r,attr,mod){
    return 'Total '+r.total+' · '+(r.result||'Sem CD')+' · '+attr+' ('+mod+') · dados ['+r.all.join(', ')+'] → '+r.chosen+
      (r.values.length?' + '+r.values.join(' + '):'')+(r.margin==null?'':' · Margem '+r.margin);
  }
  function open(id){
    const R=QuimeraSystems,T=NovoTests,cid=currentCampaign?.id,uid=user?.id;
    const permitted=()=>uid&&user?.id===uid&&currentCampaign?.id===cid&&allowed(currentCampaign,currentRole);
    if(!permitted())return;
    const rows=structuredClone(chars.filter(x=>R.resolve(currentCampaign,x)==='novo'));
    if(!rows.length)return toast('Nenhuma ficha disponível.');
    const storage=key(uid,cid);
    let history=[];
    try{const data=JSON.parse(localStorage.getItem(storage));if(Array.isArray(data))history=data.filter(e=>typeof e==='string').slice(0,20)}catch{}
    const opt=(v,label)=>`<option value="${esc(v)}">${esc(label)}</option>`;
    showModal('Consulta de teste privado do mestre',`<form id="secretRoll" style="display:grid;gap:10px">
      <label>Personagem<select id="roller">${rows.map((r,i)=>opt(i,r.name)).join('')}</select></label>
      <label>Atributo<select id="stat"></select></label>
      <label>Perícia 1<select id="skill1"></select></label>
      <label>Perícia 2<select id="skill2"></select></label>
      <label>CD opcional<input id="secretCD" type="number" step="1"></label>
      <label>Trunfo / Revés<select id="secretEdge">${[-2,-1,0,1,2].map(n=>opt(n,n===0?'Normal':n<0?'Revés '+(-n):'Trunfo '+n)).join('')}</select></label>
      <label>Progresso / Regresso (primeira perícia ou puro)<select id="secretShift">${Array.from({length:11},(_,i)=>opt(i-5,i-5)).join('')}</select></label>
      <output id="secretFormula"></output>
      <label><input id="secretDigital" type="checkbox"> Usar rolagem digital (opcional)</label>
      <div id="secretPhysical"><p class="muted">Role dados físicos e, se quiser registrar no histórico, informe cada resultado.</p><div id="secretDice"></div></div>
      <button type="submit" class="btn primary">Calcular resultado físico</button>
      <strong id="secretResult" aria-live="polite"></strong>
      <p class="muted">Só neste navegador. Nenhuma ficha ou recurso será alterado.</p>
      <details><summary>Histórico privado · últimos 20</summary><div id="secretLog"></div>
      <button id="secretClear" type="button" class="btn small">Limpar histórico</button></details></form>`);
    const form=$('#secretRoll'),q=k=>form.querySelector('#'+k),button=form.querySelector('[type=submit]');
    q('secretEdge').value='0';q('secretShift').value='0';
    if(id){const index=rows.findIndex(x=>x.id===id);if(index>=0)q('roller').value=index}
    let s,d,row;
    function update(){
      row=rows[+q('roller').value];s=row.sheet;d=R.stats(s);
      q('secretDice').dataset.spec='';
      q('stat').innerHTML=Object.keys(d.a).map(k=>opt(k,k+' ('+d.a[k]+')')).join('');
      const skills=opt('','Sem perícia')+T.catalog.filter(x=>T.level(s,x.name)>0).map(x=>opt(x.name,x.name)).join('');
      q('skill1').innerHTML=q('skill2').innerHTML=skills;
      q('skill2').disabled=d.conditions.includes('Confuso');
      preview();
    }
    function preview(rebuild=true){
      if(rebuild)q('secretResult').textContent='';
      try{
        const shift=+q('secretShift').value,selected=[q('skill1').value,q('skill2').disabled?'':q('skill2').value].filter(Boolean).map((name,i)=>({name,shift:i===0?shift:0,secondary:false}));
        const p=T.plan(s,d,{selected,attr:q('stat').value,edge:+q('secretEdge').value,shift});
        q('secretFormula').textContent=T.formula(p,q('stat').value);
        q('secretPhysical').hidden=q('secretDigital').checked;
        const signature=JSON.stringify(T.diceSpec(p));
        if(rebuild&&q('secretDice').dataset.spec!==signature){
          q('secretDice').innerHTML=T.physicalFields(p);
          q('secretDice').dataset.spec=signature;
        }
        button.textContent=q('secretDigital').checked?'Rolar em segredo':'Calcular resultado físico';
        button.disabled=false;return p;
      }catch(e){q('secretFormula').textContent=e.message;button.disabled=true;return null}
    }
    function drawLog(){
      q('secretLog').replaceChildren(...history.map(entry=>{const p=document.createElement('p');p.textContent=entry;return p}));
      q('secretClear').disabled=!history.length;
    }
    function persist(){try{localStorage.setItem(storage,JSON.stringify(history))}catch{toast('Histórico disponível só enquanto esta janela estiver aberta.')}}
    q('secretClear').onclick=()=>{if(permitted()&&confirm('Limpar o histórico privado desta campanha?')){history=[];persist();drawLog()}};
    form.oninput=e=>{if(e.target===q('roller'))update();else if(!e.target.hasAttribute('data-physical-die'))preview();else q('secretResult').textContent=''};
    form.onsubmit=e=>{
      e.preventDefault();
      if(!permitted()||!form.isConnected)return;
      if(chars.find(x=>x.id===row.id)?.updated_at!==row.updated_at)return toast('Ficha atualizada. Reabra a rolagem.');
      const p=preview(false);if(!p)return;
      const cd=q('secretCD').value===''?null:q('secretCD').valueAsNumber;
      if(cd!==null&&!Number.isSafeInteger(cd))return toast('CD inválida.');
      let r;
      try{
        const severe=d.state.ps!=null&&d.state.ps<=1;
        r=q('secretDigital').checked?T.roll(p,cd,severe):T.resolve(p,cd,severe,[...form.querySelectorAll('[data-physical-die]')].map(el=>el.valueAsNumber));
      }catch(e){return toast(e.message)}
      const msg=message(r,q('stat').value,p.attribute)+T.pressureText(r);
      q('secretResult').textContent=msg;
      history=append(history,row.name+' · '+msg);persist();drawLog();
    };
    update();drawLog();
  }
  return {open,allowed,key,append,message};
})();
if(typeof module!=='undefined')module.exports=NovoSecret;
