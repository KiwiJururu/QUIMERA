function openNovoSheet({character,campaign},client) {
  const rules = QuimeraSystems;
  const host = document.createElement('div');
  const root = host.attachShadow({mode:'open'});
  document.body.replaceChildren(host);
  document.title = character.name + ' · Novo Quimera';
  const $ = sel=>root.querySelector(sel);
  const esc = v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  let record = character;
  let sheet = structuredClone(record.sheet);
  let tab='Resumo', dirty=false, busy=false, conflict=false, timeout, revision=0, pending;
  let lastRoll = '';
  const labels={pv:'Vida',ps:'Sanidade',pd:'Desgaste'};
  const formula={pv:'6 + 2 × corpo + 2 × NP',ps:'6 + energia + INT + NP',pd:'6 + corpo + energia + NP'};
  const back = new URL('/',location.origin);
  back.searchParams.set('campaign',campaign.id);
  const query = new URLSearchParams(location.search);
  for(const key of ['Tab','Folder']){
    const value=query.get('return'+key);
    if(value) back.searchParams.set(key.toLowerCase(),value);
  }
  root.innerHTML=`<link rel="stylesheet" href="/novo/sheet.css">
    <div class="wrap">
      <header><a href="${esc(back)}">‹ ${esc(campaign.name)}</a>
        <button id="sync" aria-live="polite">Salvo</button></header>
      <section id="identity"></section><div id="message" role="status"></div>
      <nav aria-label="Ficha">${['Resumo','Atributos','Notas'].map(label=>
        `<button data-tab="${label}">${label}</button>`).join('')}</nav>
      <main></main>
      <footer>Novo Quimera · prévia de criação e recursos</footer>
    </div>`;
  const status=(msg,failed=false)=>{
    $('#sync').textContent=msg;
    $('#sync').classList.toggle('error',failed);
  };
  function error(message) {
    $('#message').textContent = message;
    status(conflict?'Conflito':'Tentar salvar',true);
  }
  async function save(){
    clearTimeout(timeout);
    if (busy || !dirty || conflict) return;
    const saving=revision;
    const snapshot=structuredClone(sheet);
    busy=true;
    status('Salvando…');
    try{
      rules.resolve(campaign,{...record,sheet:snapshot});
      const {data,error:err}=await withTimeout(client.from('characters')
        .update({sheet:snapshot,level:snapshot.char.level,name:snapshot.char.name})
        .eq('id',record.id).eq('campaign_id',campaign.id).eq('updated_at',record.updated_at)
        .select('*').maybeSingle(),10000,'Tempo esgotado. Confira sua conexão.');
      if(err) throw err;
      if(!data){
        conflict=true;
        throw Error('Outra edição foi detectada. Seu rascunho foi mantido nesta tela. Copie suas mudanças antes de recarregar.');
      }
      record=data;
      dirty=revision!==saving;
      status(dirty?'Pendente':'Salvo ✓');
      $('#message').textContent='';
    } catch(e){
      error(e.message || 'Não foi possível salvar. Tente novamente.');
    } finally {
      busy=false;
      if(pending){
        const next=pending;
        pending=null;
        receive(next);
      }
      if(saving!==revision && !conflict) timeout=setTimeout(save,400);
    }
  }
  function receive(next){
    if(!next || next.id!==record.id || next.updated_at===record.updated_at)return;
    // PostgREST and Realtime can format the same timestamp differently.
    if(Date.parse(next.updated_at)<Date.parse(record.updated_at))return;
    if(Date.parse(next.updated_at)===Date.parse(record.updated_at) &&
       JSON.stringify(next.sheet)===JSON.stringify(record.sheet))return;
    if(busy){pending=next;return}
    if(dirty || next.campaign_id!==campaign.id || next.sheet?.quimeraSystem!=='novo'){
      conflict=true;
      error('A ficha mudou em outro dispositivo. Edição pausada. Copie o rascunho antes de recarregar.');
      return;
    }
    record=next;
    sheet=structuredClone(next.sheet);
    render();
    status('Atualizado');
  }
  function changed(redraw=true){
    revision++;
    dirty=true;
    clearTimeout(timeout);
    if(!conflict){
      status('Pendente');
      timeout=setTimeout(save,500);
    }
    if(redraw) render();
  }
  $('#sync').onclick=save;
  window.addEventListener('beforeunload',e=>{
    if(dirty || busy){e.preventDefault();e.returnValue=true}
  });
  $('header a').onclick=async e=>{
    e.preventDefault();
    if(!dirty && !busy) return location.assign(back);
    await save();
    if(!dirty && !busy) location.assign(back);
  };
  function counter(key,value,min,max,title){
    return `<div class="counter"><button aria-label="Reduzir ${title}" data-key="${key}" data-delta="-1" ${value<=min?'disabled':''}>−</button>
      <b>${value}</b><button aria-label="Aumentar ${title}" data-key="${key}" data-delta="1" ${value>=max?'disabled':''}>+</button></div>`;
  }
  function overview(d){
    const c=sheet.char;
    return `<section><h2>Recursos</h2>${Object.keys(labels).map(k=>`
      <div class="row">
        <div class="grow"><strong>${labels[k]}</strong> <small>/ ${d.max[k]} ${k.toUpperCase()}</small>
        ${d.current[k]===null?'':`<progress class="${k}" max="${d.max[k]}" value="${d.current[k]}" aria-label="${labels[k]}"></progress>`}</div>
        ${d.current[k]===null?'A definir':counter(k,d.current[k],0,d.max[k],labels[k])}
      </div>`).join('')}
      <details><summary>Como foi calculado?</summary>
      <p>Corpo = ${d.a.CON??d.a.EXI} (${'CON' in d.a?'CON':'EXI'}) · Energia = ${d.a.ESP??d.a.LIN} (${'ESP' in d.a?'ESP':'LIN'})</p>
      ${Object.keys(labels).map(k=>`<p>${k.toUpperCase()} = ${formula[k]} = ${d.max[k]}</p>`).join('')}
      <p>Ajuste os valores atuais com − e +. Máximos iguais ou inferiores a zero aguardam definição do mestre.</p>
      </details></section>
      <section><h2>Movimento e porte</h2>
        <div class="stats"><span><b>${d.movement.toLocaleString('pt-BR')} m</b>Deslocamento</span><span><b>${d.capacity}</b>Carga</span><span><b>${d.armor}</b>RD de porte</span></div>
        <p>Imposição ${d.imposition} · Furtividade ${d.stealth}</p></section>
      <section><h2>${esc(c.origin)}</h2><p>${esc(rules.origins[c.origin])}</p>
      ${c.origin==='Experimento'?`<p>Base ${'LIN' in d.a?'extraterrestre':'terrestre'}</p>`:''}
      ${c.trait?`<p>${esc(c.trait)}</p>`:''}
      ${c.bonus?`<p>Vigor aplicado em ${esc(c.bonus)}.</p>`:''}
      ${sheet.creation.extra?`<p>+${sheet.creation.extra} PA de criação, separados dos PA de jogo.</p>`:''}</section>`;
  }
  function attributes(d){
    return `<section><h2>Distribuir pontos</h2>
      <p>${d.left} livres · Limite ${d.limit} · ${d.slots} espaços de vantagem</p>
      ${Object.entries(d.a).map(([k,n])=>{
        const [name,condition]=rules.attributes[k];
        return `<div class="row"><div class="grow"><strong>${name}</strong>
          <small>${k}${sheet.char.bonus===k?' · +1 racial':''}</small>
          ${n<0?`<small class="warning">${condition}</small>`:''}
          ${n>=4?`<small>Maestria ${rules.mastery(n)}</small>`:''}</div>
          ${counter(k,n,-5,d.left>0?d.limit:n,name)}</div>`;
      }).join('')}
      <details><summary>Distribuição de criação</summary><p>Você começa com dois pontos e recebe um por nível adicional. Reduzir um atributo libera um ponto e valores negativos ativam condições. A prévia mantém a edição de criação aberta.</p></details>
      </section>
      <section><h2>Teste puro</h2><p>Role 1d20 + atributo. Nenhum recurso será gasto.</p>
        <div class="dice">${Object.keys(d.a).map(k=>`<button data-roll="${k}">${k}</button>`).join('')}</div>
        <output>${esc(lastRoll)}</output></section>
      <section><h2>Aprendizado</h2><div class="row"><strong>PA de jogo / ${d.paLimit}</strong>
        ${counter('pa',sheet.char.pa,0,d.paLimit,'PA')}</div>
        <button class="primary" id="advance" ${sheet.char.pa<d.paLimit||d.level>=20?'disabled':''}>
        ${d.level>=20?'Nível máximo':`Subir para NP ${d.level+1} · ${d.paLimit} PA`}</button>
      </section>`;
  }
  function render(){
    const d=rules.stats(sheet),c=sheet.char;
    $('#identity').innerHTML=`<small>NOVO QUIMERA　 /　 NP ${d.level}</small>
      <h1>${esc(c.name)}</h1><div>${esc(c.origin)} · ${esc(c.size)}${c.player?' · '+esc(c.player):''}</div>`;
    root.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab));
    $('main').innerHTML=tab==='Resumo'?overview(d):tab==='Atributos'?attributes(d):
      `<section><label>Nome do personagem<input maxlength="160" id="name" value="${esc(c.name)}"></label>
        <label>Notas da campanha<textarea rows="10" id="notes">${esc(c.notes)}</textarea></label></section>`;
    if(tab==='Notas'){
      $('#notes').oninput=e=>{c.notes=e.target.value;changed(false)};
      $('#name').oninput=e=>{
        const name=e.target.value.trim();
        e.target.setCustomValidity(name?'':'Digite o nome.');
        if(name){c.name=name;$('#identity h1').textContent=name;changed(false)}
      };
      $('#name').onblur=e=>{e.target.value=c.name};
    }
  }
  root.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button || button.disabled)return;
    const {tab:next,key,delta,roll}=button.dataset;
    const d=rules.stats(sheet);
    if(next){tab=next;render();return}
    if(roll){
      const die=1+Math.floor(Math.random()*20);
      lastRoll=`d20 (${die}) + ${roll} (${d.a[roll]}) = ${die+d.a[roll]}`;
      $('output').textContent=lastRoll;
      return;
    }
    if(conflict) return;
    if(key){
      if(key==='pa') sheet.char.pa+=Number(delta);
      else if(key in d.a)sheet.attrs[key]+=Number(delta);
      else sheet.resources[key]=d.current[key]+Number(delta);
      changed();
      const target=root.querySelector(`[data-key="${key}"][data-delta="${delta}"]`);
      target?.focus({preventScroll:true});
    }else if(button.id==='advance' && confirm(`Gastar ${d.paLimit} PA e subir para NP ${d.level+1}?`)){
      sheet.char.pa-=d.paLimit;
      sheet.char.level++;
      changed();
    }
  });
  render();
  client.channel('novo-'+record.id).on('postgres_changes',
    {event:'UPDATE',schema:'public',table:'characters',filter:'id=eq.'+record.id},
    event=>receive(event.new)).subscribe();
}
