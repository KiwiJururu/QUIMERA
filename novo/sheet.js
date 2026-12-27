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
  const reflexes=[
    ['Paranoia','Sem bônus de ajuda, Laços ou testes conjuntos.','1 Regresso por criatura adjacente, até 3.'],
    ['Obsessão','Escolha um alvo. 1 Regresso ao atacar outro.','Ataques e reações só contra o alvo escolhido.'],
    ['Fuga','+1 Pressão se encerrar o turno ao lado de um inimigo.','Primeira ação para fugir da maior ameaça.'],
    ['Apatia','Sem PD para forçar sucesso ou Mais uma Vez.','Sem primeira reação gratuita.'],
    ['Impulso','Sem Mirar ou preparar defesas.','Use uma ação para avançar ou atacar uma ameaça.'],
    ['Pânico','+1 Pressão extra se sofrer dano em PV ou PS.','Ao sofrer dano ou falhar, perca uma ação no próximo turno.']
  ];
  function conditionPanel(d){
    const spirit='EXI' in d.a;
    const scars=sheet.scars||0, round=sheet.round||1, pressure=sheet.pressure||0;
    const turns=(d.a[spirit?'EXI':'CON']<0?3:4)-scars;
    const reflex=reflexes[sheet.reflex-1];
    const config=Object.keys(labels).filter(k=>d.max[k]>0&&d.max[k]%3===2);
    return `<section><h2>Estado atual</h2>
      ${d.effects.map(effect=>`<p class="effect">${effect}</p>`).join('')}
      ${d.hot?`<button id="rest" ${d.current.pd>0?'':'disabled'}>Confirmar descanso curto</button>
        <p>Primeiro ajuste os PD recuperados.</p>`:''}
      ${d.current.pv===0?`<h3>${d.names.pv}</h3>
        ${turns<=0?`<p>${spirit?'Dissipação permanente':'Morte'} ao zerar PV.</p>`:
        `<div class="row">Estágio de ${turns}${counter('round',round,1,turns,'estágio')}</div>
        <p>1d20 + ${spirit?'Compostura':'Fortitude'} contra CD ${10+round}.</p>
        <button id="recover">Sobreviver · 1 PV e +1 ${spirit?'Fissura':'Ferimento'}</button>`}`:''}
      ${d.state.ps!=null&&d.state.ps<=2?`<h3>Reflexo mental</h3>
        ${reflex?`<strong>${reflex[0]}</strong><p>${reflex[d.state.ps<=1?2:1]}</p>`:
        '<button id="reflex">Sortear reflexo · 1d6</button>'}`:''}
      ${d.current.ps===0?`<h3>Insanidade</h3><p>Primeira ação para rolar 1d6. O mestre escolhe o próximo a agir.</p>
        <p>No fim do turno, 1d20 + Compostura contra CD ${12+2*pressure}. Quatro falhas geram Trauma Permanente e exigem ajuda.</p>`:''}
      <div class="row">Pressão ${counter('pressure',pressure,0,Infinity,'pressão')}</div>
      <div class="row">${spirit?'Fissuras':'Ferimentos'} ${counter('scars',scars,0,4,'marcas')}</div>
      ${config.length?`<details ${config.some(k=>d.state[k]==null)?'open':''}><summary>Distribuição dos marcos</summary>
      <p>O total deixa resto 2. Confirme com o mestre onde colocar o segundo ponto, do vazio ao cheio.</p>
      ${config.map(k=>{
        const n=Math.floor(d.max[k]/3);
        return `<label>${labels[k]}<select data-extra="${k}">
          <option value="">A definir</option>
          <option value="middle" ${sheet.extra?.[k]==='middle'?'selected':''}>${n+1} / ${n+1} / ${n}</option>
          <option value="last" ${sheet.extra?.[k]==='last'?'selected':''}>${n+1} / ${n} / ${n+1}</option>
        </select></label>`;
      }).join('')}</details>`:''}
    </section>`;
  }
  function defenses(d){
    return `<section><h2>Defesas</h2><div class="stats">
      <span><b>${d.ref??'—'}</b>REF</span><span><b>${d.rd}</b>RD</span><span><b>${d.rdm}</b>RDM</span></div>
      <details><summary>Ajustar defesas e equipamentos</summary>
      <p>Confirme a base de REF do porte com o mestre. Somamos DES e PER. As reduções preservam frações.</p>
      <form id="defense">${Object.entries({base:'REF base do porte',ref:'REF de equipamentos',rd:'RD de armadura',rdm:'RDM adicional'}).map(([k,label])=>
        `<label>${label}<input name="${k}" type="number" step="1" value="${esc(sheet.defense?.[k]??(k==='base'?'':0))}"></label>`).join('')}
        <button class="primary">Salvar defesas</button></form></details>
      <details><summary>Aplicar dano</summary>
        <label>Tipo<select id="type"><option value="physical">Físico · RD</option>
          <option value="mental">Mental · RDM</option><option value="direct">Direto em PV · sem redução</option></select></label>
        <label>Resistência<select id="factor">${rules.resistances.map(v=>`<option>${v}</option>`).join('')}</select></label>
        <label>Dano bruto<input id="amount" type="number" min="1" inputmode="numeric"></label>
        <output id="preview" aria-live="polite"></output>
        <div id="apply" class="dice"></div>
      </details></section>`;
  }
  function bindOverview(){
    $('#defense').onsubmit=e=>{
      e.preventDefault();
      if(conflict)return;
      const f=new FormData(e.target);
      sheet.defense={};
      for(const [key,v] of f)if(v!=='')sheet.defense[key]=Number(v);
      changed();
    };
    function preview(){
      $('#apply').textContent='';
      if(!$('#amount').value){$('#preview').textContent='';return}
      try{
        const result=rules.damage(rules.stats(sheet),$('#type').value,Number($('#amount').value),$('#factor').value);
        const {after,before,key,reduction,loss}=result;
        $('#preview').textContent=`Redução ${reduction} · ${loss<0?'Cura':'Dano'} ${Math.abs(loss)} · ${key.toUpperCase()} ${before} → ${after}`;
        if(before===after)return;
        const choices=Number.isInteger(after)?[after]:[Math.floor(after),Math.ceil(after)];
        for(const value of choices){
          const b=document.createElement('button');
          b.textContent=`Aplicar · ficar com ${value} ${key.toUpperCase()}`;
          b.onclick=()=>{
            if(conflict || !b.isConnected)return;
            rules.adjust(sheet,key,value);
            changed();
          };
          $('#apply').append(b);
        }
      }catch(err){$('#preview').textContent=err.message}
    }
    $('#amount').oninput=$('#type').onchange=$('#factor').onchange=preview;
    root.querySelectorAll('[data-extra]').forEach(el=>el.onchange=()=>{
      if(conflict)return;
      sheet.extra={...sheet.extra,[el.dataset.extra]:el.value};
      changed();
    });
  }
  function overview(d){
    const c=sheet.char;
    return `<section><h2>Recursos</h2>${Object.keys(labels).map(k=>`
      <div class="row">
        <div class="grow"><strong>${labels[k]}</strong> <small>/ ${d.max[k]} ${k.toUpperCase()}</small>
        ${d.current[k]===null?'':`<progress class="${k}" max="${d.max[k]}" value="${d.current[k]}" aria-label="${labels[k]}"></progress><small>${d.names[k]}</small>`}</div>
        ${d.current[k]===null?'A definir':counter(k,d.current[k],0,d.max[k],labels[k])}
      </div>`).join('')}
      <details><summary>Como foi calculado?</summary>
      <p>Corpo = ${d.a.CON??d.a.EXI} (${'CON' in d.a?'CON':'EXI'}) · Energia = ${d.a.ESP??d.a.LIN} (${'ESP' in d.a?'ESP':'LIN'})</p>
      ${Object.keys(labels).map(k=>`<p>${k.toUpperCase()} = ${formula[k]} = ${d.max[k]}</p>`).join('')}
      <p>Ajuste os valores atuais com − e +. Máximos iguais ou inferiores a zero aguardam definição do mestre.</p>
      </details></section>
      ${defenses(d)}${conditionPanel(d)}<section><h2>Movimento e porte</h2><p>${d.actions} ações por turno antes de outros efeitos.</p>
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
    if(tab==='Resumo')bindOverview();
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
    if(button.id==='rest'){sheet.overheated=false;changed();return}
    if(button.id==='reflex'){sheet.reflex=1+Math.floor(Math.random()*6);changed();return}
    if(button.id==='recover'){
      if(!confirm('Confirmar sobrevivência e registrar a consequência permanente desta queda?'))return;
      sheet.scars=(sheet.scars||0)+1;
      rules.adjust(sheet,'pv',1);
      changed();return;
    }
    if(key){
      if(key==='pa') sheet.char.pa+=Number(delta);
      else if(key in d.a)sheet.attrs[key]+=Number(delta);
      else if(key in labels)rules.adjust(sheet,key,d.current[key]+Number(delta));
      else if(['round','scars','pressure'].includes(key))sheet[key]=(sheet[key]??(key==='round'?1:0))+Number(delta);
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
