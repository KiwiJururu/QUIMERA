function openNovoSheet({character,campaign,session},client) {
  const rules = QuimeraSystems;
  const host = document.createElement('div');
  const root = host.attachShadow({mode:'open'});
  document.body.replaceChildren(host);
  document.title = character.name + ' · Novo Quimera';
  const $ = sel=>root.querySelector(sel);
  const esc = v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  let record = character;
  let sheet = structuredClone(record.sheet);
  let tab='Resumo', dirty=false, busy=false, conflict=false, timeout, revision=0, pending, checking=false, live=false;
  let lastRoll = '';
  // Preferência local, nunca gravada na ficha. Dados físicos por padrão.
  const diceKey=session?.user?.id?'quimera:dice:v1:'+session.user.id:null;
  let digital=false;
  try{digital=!!diceKey&&localStorage.getItem(diceKey)==='digital'}catch{}

  const labels={pv:'Vida',ps:'Sanidade',pd:'Desgaste'};
  let openStatus=false;
  let openEffects=new Set();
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
      <div class="connection"><small id="connection" role="status">Conectando sincronização…</small><button id="refresh" type="button">Verificar agora</button></div>
      <section id="identity"></section><div id="message" role="status"></div>
      <div id="recovery" hidden><button id="draft" type="button">Baixar rascunho</button><button id="reload" type="button">Reabrir ficha salva</button></div>
      <nav aria-label="Ficha">${['Resumo','Testes','Atributos','Vantagens','Poderes','Inventário','Laços','Notas'].map(label=>
        `<button data-tab="${label}">${label}</button>`).join('')}</nav>
      <div class="dice-mode"><label><input type="checkbox" id="digitalRolls" ${digital?'checked':''}> Usar rolagens digitais (opcional)</label><small id="diceModeHint"></small></div>
      <main></main>
      <footer>Novo Quimera</footer>
    </div>`;
  $('#digitalRolls').onchange=e=>{
    digital=e.target.checked;
    try{if(diceKey)localStorage.setItem(diceKey,digital?'digital':'physical')}catch{}
    lastRoll='';result='';lastTest=null;render();
  };
  const status=(msg,failed=false)=>{
    $('#sync').textContent=msg;
    $('#sync').classList.toggle('error',failed);
  };
  function error(message) {
    $('#message').textContent = message;
    $('#recovery').hidden=false;
    $('#draft').hidden=!dirty;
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
        .eq('id',record.id).eq('campaign_id',campaign.id).eq('updated_at',record.updated_at).eq('is_archived',false)
        .select('*').maybeSingle(),10000,'Tempo esgotado. Confira sua conexão.');
      if(err) throw err;
      if(!data){
        conflict=true;
        throw Error('Outra edição foi detectada, ou o acesso à ficha mudou. Seu rascunho está nesta tela. Baixe-o antes de reabrir a versão salva.');
      }
      record=data;
      dirty=revision!==saving;
      status(dirty?'Pendente':'Salvo ✓');
      $('#message').textContent='';
      $('#recovery').hidden=true;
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
  // PostgreSQL preserves microseconds; Date.parse alone drops the final three digits.
  function version(value){
    const text=String(value||'').replace(' ','T').replace(/([+-]\d{2})$/,'$1:00');
    const match=text.match(/\.(\d+)(?:Z|[+-]\d\d(?::?\d\d)?)$/i);
    const time=Date.parse(text);
    if(!Number.isFinite(time))return null;
    return time*1000+Number((match?.[1]||'').padEnd(6,'0').slice(3,6));
  }
  function compare(a,b){
    if(a===b)return 0;
    const x=version(a),y=version(b);
    return x===null||y===null?1:Math.sign(x-y);
  }
  function receive(next){
    if(!next || next.id!==record.id || compare(next.updated_at,record.updated_at)<=0)return;
    if(busy){
      if(!pending||compare(next.updated_at,pending.updated_at)>0)pending=next;
      return;
    }
    if(conflict)return;
    if(next.is_archived){
      conflict=true;
      error('Esta ficha foi arquivada. O salvamento está pausado.');
      return;
    }
    if(dirty || next.campaign_id!==campaign.id || next.sheet?.quimeraSystem!=='novo'){
      conflict=true;
      error('A ficha mudou em outro dispositivo. O salvamento foi pausado. Baixe o rascunho antes de reabrir a ficha salva.');
      return;
    }
    record=next;
    sheet=structuredClone(next.sheet);
    render();
    status('Atualizado');
  }
  const connection=msg=>{$('#connection').textContent=msg};
  async function refresh(){
    if(checking||busy||conflict)return;
    checking=true;
    $('#refresh').disabled=true;
    try{
      const {data,error:err}=await withTimeout(client.from('characters').select('*')
        .eq('id',record.id).eq('campaign_id',campaign.id).maybeSingle(),8000,'Tempo de consulta esgotado.');
      if(err)throw err;
      if(!data||data.is_archived){
        conflict=true;
        error('Esta ficha não está mais disponível. Seus dados nesta tela não serão enviados.');
        return;
      }
      receive(data);
      connection(live?'Sincronização em tempo real':'Consulta atualizada · modo de consulta');
    }catch{
      connection('Sem conexão com a ficha · tente verificar novamente');
    }finally{
      checking=false;
      $('#refresh').disabled=false;
    }
  }
  $('#refresh').onclick=refresh;
  $('#draft').onclick=()=>{
    if(!dirty)return;
    const file=new Blob([JSON.stringify({format:'quimera-novo-rascunho',campaign_id:campaign.id,character_id:record.id,
      base_updated_at:record.updated_at,sheet},null,2)],{type:'application/json'});
    const a=document.createElement('a'),url=URL.createObjectURL(file);
    a.href=url;a.download='quimera-rascunho-'+record.id+'.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  $('#reload').onclick=()=>{
    if(busy)return;
    if(dirty&&!confirm('Reabrir a ficha salva e descartar as alterações desta tela? Baixe o rascunho primeiro se precisar.'))return;
    dirty=false;
    clearTimeout(timeout);
    location.reload();
  };
  window.addEventListener('online',()=>{refresh()});
  window.addEventListener('offline',()=>{live=false;connection('Sem conexão · alterações ficam nesta tela')});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
  window.addEventListener('focus',refresh);
  // The periodic read covers missed Realtime events, including after a reconnect.
  setInterval(()=>{if(!document.hidden)refresh()},45000);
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
  const reflexes=rules.reflexes;
  const insanity=[
    'Efeito manada · quem vê ou ouve recebe Pressão igual ao Laço.',
    'Estorvo · aliados adjacentes têm Revés na primeira ação.',
    'Guarda aberta · metade da RD e REF. Sem Aparar ou Esquivar.',
    'Travamento · perca 1 ação. Não gaste PD.',
    'Desorientado · Revés em todos os testes.',
    'Crise · perca as ações e ataque à sua volta. Um alvo a até 9 m sofre Revés e 1 Regresso até o fim da rodada ou até ser contido.'
  ];
  function emergencyRoll(d,key){
    if(key==='insanity'){
      const index=Math.floor(Math.random()*6);
      return `1d6 → ${index+1}. ${insanity[index]}`;
    }
    const name=key==='ps'||'EXI' in d.a?'Compostura':'Fortitude';
    const target=key==='ps'?12+2*Math.min(3,sheet.pressure||0):10+(sheet.round||1);
    const selected=T.level(sheet,name)?[{name,shift:0}]:[];
    const p=T.plan(sheet,d,{attr:'DES',selected,edge:0,shift:0});
    p.attribute=0;
    const r=T.roll(p,target,d.state.ps!=null&&d.state.ps<=1);
    return `${name} · d20 (${r.chosen})${r.values.map(n=>' + '+n).join('')} = ${r.total} contra CD ${target} · ${r.result}${T.pressureText(r)}. Confirme as consequências com o mestre.`;
  }
  function conditionPanel(d){
    const spirit='EXI' in d.a;
    const scars=sheet.scars||0, round=sheet.round||1, pressure=sheet.pressure||0;
    const turns=(d.a[spirit?'EXI':'CON']<0?3:4)-scars;
    const reflex=reflexes[sheet.reflex-1];
    const config=Object.keys(labels).filter(k=>d.max[k]>0&&d.max[k]%3===2);
    return `<section><h2>Estado atual</h2>
      ${rules.effectDetails(sheet,d,C.effects).map(effect=>`<details class="effect active-effect" data-effect="${esc(effect.id)}" ${openEffects.has(effect.id)?'open':''}><summary>${esc(effect.title)}</summary><p>${esc(effect.text)}</p>${effect.context?`<small>${esc(effect.context)}</small>`:''}</details>`).join('')||'<p>Sem efeitos ativos.</p>'}
      ${d.hot?`<button id="rest" ${d.current.pd>0?'':'disabled'}>Confirmar descanso curto</button>
        <p>Primeiro ajuste os PD recuperados.</p>`:''}
      ${d.current.pv===0?`<h3>${d.names.pv}</h3>
        ${turns<=0?`<p>${spirit?'Dissipação permanente':'Morte'} ao zerar PV.</p>`:
        `<div class="row">Estágio de ${turns}${counter('round',round,1,turns,'estágio')}</div>
        <p>1d20 + ${spirit?'Compostura':'Fortitude'} contra CD ${10+round}.</p>
        ${digital?'<button data-emergency="pv">Rolar estabilização</button>':''} <button id="recover">Sobreviver · 1 PV e +1 ${spirit?'Fissura':'Ferimento'}</button>`}`:''}
      ${d.state.ps!=null&&d.state.ps<=2?`<h3>Reflexo mental</h3>
        ${reflex?`<strong>${reflex[0]}</strong><p>${reflex[d.state.ps<=1?2:1]}</p>`:
        `<label>Resultado físico do reflexo<select id="physicalReflex"><option value="">Escolha o resultado do d6</option>${reflexes.map((x,i)=>`<option value="${i+1}">${i+1} · ${x[0]}</option>`).join('')}</select></label>
        <button id="registerReflex">Registrar reflexo</button>${digital?'<button id="reflex">Sortear reflexo · 1d6</button>':''}`}`:''}
      ${d.current.ps===0?`<h3>Insanidade</h3><p>Primeira ação para rolar 1d6. O mestre escolhe o próximo a agir.</p>
        <p>No fim do turno, 1d20 + Compostura contra CD ${12+2*pressure}. Quatro falhas geram Trauma Permanente e exigem ajuda.</p>
        <details><summary>Consultar resultados do d6 de Insanidade</summary>${insanity.map((text,i)=>`<p>${i+1} · ${esc(text)}</p>`).join('')}</details>
        ${digital?'<div class="dice"><button data-emergency="insanity">Insanidade · 1d6</button><button data-emergency="ps">Testar Compostura</button></div>':''}`:''}
      <output id="emergency" aria-live="polite"></output>
      <div class="row">Pressão ${counter('pressure',pressure,0,3,'pressão')}</div>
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
      <p>Inventário já incluído · REF +${d.bag.ref}, RD +${d.bag.rd}, RDM +${d.bag.rdm}. Não repita esses bônus nos ajustes. Confirme a base de REF do porte com o mestre. Somamos DES e PER. As reduções preservam frações.</p>
      <form id="defense">${Object.entries({base:'REF base do porte',ref:'REF adicional',rd:'RD adicional',rdm:'RDM adicional'}).map(([k,label])=>
        `<label>${label}<input name="${k}" type="number" step="1" value="${esc(sheet.defense?.[k]??(k==='base'?'':0))}"></label>`).join('')}
        <button class="primary">Salvar defesas</button></form></details>
      <details><summary>Aplicar dano</summary>
        <label>Tipo<select id="type"><option value="physical">Físico · RD</option>
          <option value="mental">Mental · RDM</option><option value="direct">Direto em PV · sem redução</option></select></label>
        <div id="aspectFields"><label>Aspecto<select id="aspect">${options(C.aspects.map(a=>[a,a]),'Comum')}</select></label>
        <label><input type="checkbox" id="bright"> Sucesso Brilhante</label>
        <label id="armorField"><input type="checkbox" id="protectedArmor"> Colete balístico ou blindagem</label></div>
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
      $('#aspectFields').style.display=$('#type').value==='physical'?'':'none';
      $('#armorField').style.display=$('#aspect').value==='Balístico'?'':'none';
      $('#apply').textContent='';
      if(!$('#amount').value){$('#preview').textContent='';return}
      try{
        const result=C.hit(sheet,$('#type').value,Number($('#amount').value),$('#factor').value,$('#aspect').value,$('#bright').checked,$('#protectedArmor').checked);
        const {after,before,key,reduction,loss}=result;
        $('#preview').textContent=`Redução ${reduction} · ${loss<0?'Cura':'Dano'} ${Math.abs(loss)} · ${key.toUpperCase()} ${before} → ${after}`;
        if(result.note)$('#preview').textContent+=' · '+result.note;
        if(before===after&&!result.burn&&!result.cleanse)return;
        const choices=Number.isInteger(after)?[after]:[Math.floor(after),Math.ceil(after)];
        for(const value of choices){
          const b=document.createElement('button');
          b.textContent=`Aplicar · ficar com ${value} ${key.toUpperCase()}`;
          b.onclick=()=>{
            if(conflict || !b.isConnected)return;
            C.applyHit(sheet,result,value);
            changed();
          };
          $('#apply').append(b);
        }
      }catch(err){$('#preview').textContent=err.message}
    }
    $('#amount').oninput=$('#type').onchange=$('#factor').onchange=$('#aspect').onchange=$('#bright').onchange=$('#protectedArmor').onchange=preview;preview();
    root.querySelectorAll('[data-extra]').forEach(el=>el.onchange=()=>{
      if(conflict)return;
      sheet.extra={...sheet.extra,[el.dataset.extra]:el.value};
      changed();
    });
  }
  function detailStatus(d,k){
    const info=rules.resourceDetails(sheet,d,k);
    return `<div class="status-content" data-status-section="${k}">
        <h3>${labels[k]} (${k.toUpperCase()})</h3>
        <div class="status-calculation"><strong>Máximo: ${d.max[k]}</strong><p>${info.formula} = ${info.math} = ${d.max[k]}</p></div>
        <p><strong>Marco atual:</strong> ${d.state[k]==null?'A definir':d.state[k]+' · '+d.names[k]}</p>
        ${info.stages.map(m=>`<div class="status-stage ${m.current?'current-stage':m.active?'active-stage':''}">
          <div><strong>${m.n} · ${m.name}</strong><small>${m.range==='—'?'Sem faixa inteira':m.range+' '+k.toUpperCase()} ${m.current?' · Atual':m.active?' · Em efeito':''}</small></div>
          <p>${m.text}</p></div>`).join('')}
        ${info.pending?`<p class="effect">Marco em ${info.pending} ${k.toUpperCase()} a definir. Ajuste em Estado atual → Distribuição dos marcos.</p>`:''}
        ${d.current[k]===null?'<p class="effect">Máximo não positivo; confirme com o mestre.</p>':''}
        ${k==='pd'&&d.hot&&d.state.pd!==0?'<p class="effect">Superaquecimento ainda ativo até confirmar descanso curto.</p>':''}
      </div>`;
  }
  function npcLevelPanel(d){
    if(!rules.isNpcKind(record.kind))return '';
    const q=rules.npcLevelQuote(sheet,record.kind,d.level);
    return `<section id="npcLevelEditor"><h2>Nível de Poder (NP)</h2>
      <div class="row"><div class="grow"><strong>NP definido pelo mestre</strong><small class="block-label">NPC ou monstro · sem custo de PA</small></div>
      ${counter('npcLevel',d.level,1,20,'NP')}</div>
      ${q.warnings.map(w=>`<p class="effect">${esc(w)}</p>`).join('')}
      <small>Alterar o NP recalcula os status máximos, sem remover atributos, poderes ou PA.</small></section>`;
  }
  function learningSummary(d){
    const account=rules.creationAccounting(sheet);
    return `<section class="learning-summary"><h2>Aprendizado (PA)</h2>
      <div class="pa-grid"><div><small>Criação · restante</small><b>${sheet.creation.extra}</b><small>${sheet.creation.closed?'Criação encerrada':'Criação aberta'}</small><small>${account.spent} PA gastos registrados · ${account.total} total contabilizado</small></div>
      <div><small>Jogo</small><b>${sheet.char.pa} <small>/ ${d.paLimit}</small></b><small>${rules.isNpcKind(record.kind)?'Para habilidades':'Para evoluir NP e habilidades'}</small></div></div>
      <button id="goLearning" data-tab="Atributos">Gerenciar PA e atributos</button></section>`;
  }
  function overview(d){
    const c=sheet.char;
    return `${npcLevelPanel(d)}<section><h2>Resumo dos status</h2>${Object.keys(labels).map(k=>`
      <div class="resource-card"><div class="row">
        <div class="grow"><strong>${labels[k]}</strong> <small>/ ${d.max[k]} ${k.toUpperCase()}</small>
        ${d.current[k]===null?'':`<progress class="${k}" max="${d.max[k]}" value="${d.current[k]}" aria-label="${labels[k]}"></progress><small>${d.names[k]}</small>`}</div>
        ${d.current[k]===null?'A definir':counter(k,d.current[k],0,d.max[k],labels[k])}
      </div></div>`).join('')}
      <details class="status-detail" id="statusDetails" ${openStatus?'open':''}>
        <summary><span class="status-bubble" aria-hidden="true">ⓘ</span> Detalhes dos status</summary>
        <p>Os efeitos de perda de marcos são cumulativos.</p>
        <div class="status-details-body">${Object.keys(labels).map(k=>detailStatus(d,k)).join('')}</div>
      </details>
      </section>${learningSummary(d)}
      ${combat.html(d)}${defenses(d)}${conditionPanel(d)}<section><h2>Movimento e porte</h2><p>${d.actions} ações por turno antes de outros efeitos.</p>
        <div class="stats"><span><b>${d.movement.toLocaleString('pt-BR')} m</b>Deslocamento</span><span><b>${d.capacity}</b>Carga</span><span><b>${d.armor}</b>RD de porte</span></div>
        <p>Imposição ${d.imposition} · Furtividade ${d.stealth}</p></section>
      <section><h2>${esc(c.origin)}</h2><p>${esc(rules.origins[c.origin])}</p>
      ${c.origin==='Experimento'?`<p>Base ${'LIN' in d.a?'extraterrestre':'terrestre'}</p>`:''}
      ${c.trait?`<p>${esc(c.trait)}</p>`:''}
      ${c.bonus?`<p>Vigor aplicado em ${esc(c.bonus)}.</p>`:''}
      </section>`;
  }
  function attributes(d){
    return `${npcLevelPanel(d)}<section><h2>Distribuir pontos</h2>
      <p>${d.left} livres · Limite ${d.limit} · ${d.slots} espaços de vantagem</p>
      <div id="negativeBudget" class="negative-budget ${d.negativeUsed>d.negativeLimit?'negative-over':''}" role="status">
        <div class="negative-title"><strong>Pontos negativos</strong><b>${d.negativeUsed}/${d.negativeLimit}</b></div>
        <progress max="${d.negativeLimit}" value="${Math.min(d.negativeUsed,d.negativeLimit)}" aria-label="Pontos negativos utilizados"></progress>
        <small>${d.negativeUsed>d.negativeLimit?`Excedente de ${d.negativeUsed-d.negativeLimit} ponto(s) nesta ficha. Corrija manualmente; os valores salvos foram preservados.`:d.negativeLeft===0?'Limite total atingido. Aumente um atributo negativo para liberar pontos.':`${d.negativeLeft} ponto(s) negativo(s) ainda disponíveis entre todos os atributos.`}</small>
      </div>
      <p>${sheet.creation.closed?'Criação encerrada · aumente atributos com os pontos recebidos ao evoluir.':'Criação aberta · revise atributos e a habilidade inicial.'}</p>
      ${sheet.creation.closed?'<button id="reopenCreation">Reabrir para correção</button>':`<button id="finishCreation" ${d.left!==0||d.negativeUsed>d.negativeLimit?'disabled':''}>Encerrar criação</button>`}
      ${Object.entries(d.a).map(([k,n])=>{
        const [name,condition]=rules.attributes[k],raw=sheet.attrs[k];
        // Com o orçamento esgotado, ainda se pode devolver um ponto positivo
        // (até a base zero), mas não se pode criar ou aprofundar negativos.
        const min=sheet.creation.closed||raw<=0&&d.negativeLeft===0?n:
          Math.max(-5,Math.min(0,raw)-d.negativeLeft)+Number(sheet.char.bonus===k);
        return `<div class="row"><div class="grow"><strong>${name}</strong>
          <small>${k}${sheet.char.bonus===k?' · +1 racial':''}</small>
          ${n<0?`<small class="warning">${condition}</small>`:''}
          ${n>=4?`<small>Maestria ${rules.mastery(n)}</small>`:''}</div>
          ${counter(k,n,min,d.left>0?d.limit:n,name)}</div>`;
      }).join('')}
      <details><summary>Distribuição de criação</summary><p>Você começa com dois pontos e recebe um por nível adicional. Reduzir um atributo libera um ponto. O total de pontos negativos da distribuição base (antes de bônus raciais) não pode passar de 5, mesmo distribuído em vários atributos. Valores negativos ativam condições.</p></details>
      </section>
      <section><h2>Teste puro</h2><p>Role 1d20 + atributo. Nenhum recurso será gasto.</p>
        ${digital?`<div class="dice">${Object.keys(d.a).map(k=>`<button data-roll="${k}">${k}</button>`).join('')}</div>`:`<p>${Object.entries(d.a).map(([k,n])=>k+' '+(n>=0?'+':'')+n).join(' · ')}</p>${sheet.pressure?`<p>Dado de Pressão d${[0,4,6,8][Math.min(3,sheet.pressure)]} · descarte resultados menores.</p>`:''}`}
        <output>${esc(lastRoll)}</output></section>
      <section id="learning"><h2>Aprendizado (PA)</h2>
        <div class="row"><div class="grow"><strong>PA de criação</strong><small class="block-label">Saldo restante · ${sheet.creation.closed?'criação encerrada':'criação aberta'} · ${rules.creationAccounting(sheet).spent} PA gastos registrados</small></div><b class="pa-value">${sheet.creation.extra}</b></div>
        ${sheet.creation.closed?'<p>Reabra a criação acima apenas se precisar corrigir o saldo.</p>':`<form id="creationBalance">
          <label for="creationRemaining">Corrigir saldo de criação conforme a mesa</label>
          <div class="pa-edit"><input id="creationRemaining" type="number" min="0" step="1" inputmode="numeric" required value="${sheet.creation.extra}"><button type="submit">Salvar saldo</button></div>
          <p>Informe os PA restantes, sem somar outra vez o bônus de Humano ou os PA já gastos. As compras e reembolsos existentes são mantidos. Enquanto a criação estiver aberta, perícias, vantagens e poderes usam esta reserva automaticamente.</p></form>`}
        <div class="row"><strong>PA de jogo / ${d.paLimit}</strong>
        ${counter('pa',sheet.char.pa,0,d.paLimit,'PA')}</div>
        ${rules.isNpcKind(record.kind)?'<p>O NP deste NPC ou monstro é ajustado diretamente no painel acima, sem gastar PA.</p>':`<button class="primary" id="advance" ${sheet.char.pa<d.paLimit||d.level>=20?'disabled':''}>
        ${d.level>=20?'Nível máximo':`Subir para NP ${d.level+1} · ${d.paLimit} PA`}</button>
        ${d.level>1?(()=>{const q=rules.rollbackQuote(sheet);return `<button id="rollbackNP" ${q.blocked?'disabled':''}>↶ Voltar para NP ${q.target} · ${q.recorded?'devolve '+q.refund+' PA':'sem reembolso automático'}</button>
          ${q.blocked?`<p class="effect">${esc(q.blocked)}</p>`:!q.recorded?'<p>Avanço anterior sem recibo. Confira o saldo com o mestre antes de corrigi-lo manualmente.</p>':''}`;})():''}`}
      </section>`;
  }
  const T=NovoTests;
  let weapon=null,range='normal',support=false,moving=false;
  let testKind='single',defending=false,helpers=[],enhance=0,lastTest=null,usePV=false;
  function groupPanel(d){
    const paranoia=sheet.reflex===1&&d.state.ps!=null&&d.state.ps<=2;
    return `<label>Tipo de teste<select id="testKind">${options([['single','Individual'],['opposed','Oposto'],['group','Conjunto']],testKind)}</select></label>
      ${testKind==='opposed'?`<label><input type="checkbox" id="defending" ${defending?'checked':''}> Sou o defensor (vence o empate)</label>`:''}
      ${testKind==='group'?`<p>Cada ajudante rola 1d20. Informe o resultado, Amizade com o líder e soma de Ódio contra envolvidos.</p>
      ${paranoia?'<p class="effect">Paranoia · sem bônus de ajuda.</p>':''}
      ${helpers.map((h,i)=>`<div class="skill"><div class="row"><strong>Ajudante ${i+1}</strong><button data-help-remove="${i}">Retirar</button></div>
        <div class="pair"><label>d20<input type="number" min="1" max="20" data-help="die" data-n="${i}" value="${h.die}"></label>
        ${digital?`<button data-help-roll="${i}">Rolar d20</button>`:''}
        <label>Amizade<input type="number" min="0" max="999" data-help="bond" data-n="${i}" value="${h.bond}"></label>
        <label>Ódio<input type="number" min="0" max="999" data-help="hate" data-n="${i}" value="${h.hate}"></label></div></div>`).join('')}
      <button id="addHelper" ${helpers.length>=20?'disabled':''}>Adicionar ajudante</button>
      <output id="teamTotal">${teamText(d)}</output>`:''}`;
  }
  function teamText(d){
    try{const t=T.teamwork(helpers,sheet.reflex===1&&d.state.ps!=null&&d.state.ps<=2);return 'Ajuda +'+t.help+' · Ódio −'+t.hate+' · Total '+t.net}
    catch(e){return e.message}
  }
  function partialCosts(r){
    if(!r||!['Falha','Desastre'].includes(r.result))return [];
    if(r.result==='Desastre')return [5];
    return r.margin<=-5?[2,3,4]:[1,2];
  }
  function selectWeapon(item=null){
    weapon=item;range='normal';support=false;moving=false;
  }
  const config={selected:[],attr:'DES',shift:0,edge:0};
  let search='', owned=false, cd='', result='';
  const activePool=()=>rules.paymentPool(sheet);
  const normalized=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const options=(pairs,value)=>pairs.map(([k,v])=>`<option value="${k}" ${k===value?'selected':''}>${v}</option>`).join('');
  const steps=Array.from({length:11},(_,i)=>[i-5,i===5?'Sem ajuste':i<5?`${5-i} Regresso(s)`:`+${i-5} Progresso(s)`]);
  function testPanel(d){
    config.selected=config.selected.filter(x=>T.level(sheet,x.name)>0);
    if(C.has(sheet,'Confuso'))config.selected=config.selected.slice(0,1);
    if(!config.selected[config.target])config.target=0;
    const choices=(sheet.items||[]).map((w,i)=>[i,w]).filter(([,w])=>w.equipped&&w.state!=='Quebrado'&&C.weaponMode(w)===config.attack);
    if(weapon&&!choices.some(([,w])=>w===weapon))selectWeapon();
    let problem='',shot={edge:0,cost:0};
    if(config.attack)try{shot=C.attackPlan(sheet,config.attack,weapon,range,support,moving)}catch(e){problem=e.message}
    config.weaponEdge=shot.edge;
    config.enhance=config.selected.length?enhance:0;
    const p=T.plan(sheet,d,config);
    const turn=C.info(sheet);
    const secret=d.state.ps!=null&&d.state.ps<=2&&(config.attr==='PER'||config.selected.some(x=>['Investigação','Observação'].includes(x.name)));
    return `<section><h2>Montar teste</h2>
      <label>Modalidade<select id="attackMode">${options([['','Teste livre'],['melee','Ataque corpo a corpo'],['ranged','Ataque à distância']],config.attack||'')}</select></label>
      ${config.attack?`<p>${turn.left} ações disponíveis · ${turn.attacks} Regresso(s) pelo ataque consecutivo. Registrar o ataque usa 1 ação.</p>
        <label>Arma equipada<select id="weapon">${options([[-1,'Sem arma vinculada'],...choices.map(([i,w])=>[i,esc(w.name)+(w.kind==='Arma de fogo'?' · '+w.loaded+'/'+w.mag:'')])],weapon?sheet.items.indexOf(weapon):-1)}</select></label>
        ${weapon?.kind==='Arma de fogo'?`<label>Distância<select id="range">${options([['near','Adjacente · dano dobrado'],['normal','Até '+rules.gunInfo(weapon).range+' m'],['long','Até '+2*rules.gunInfo(weapon).range+' m · Revés']],range)}</select></label>
        ${rules.gunInfo(weapon,d.a,sheet.char.size).heavy?`<label><input id="support" type="checkbox" ${support?'checked':''}> Com apoio ou já firmei a arma</label>`:''}
        <label><input id="moving" type="checkbox" ${moving?'checked':''}> Alvo em movimento</label>
        <p>Consome 1 disparo mesmo se errar. ${shot.cost?'Custa '+shot.cost+' PD. ':''}${rules.gunInfo(weapon,d.a,sheet.char.size).penalty.join(' ')}</p>`:''}
        ${weapon?.kind==='Arco ou arremesso'?'<p>Informe o REF para calcular a margem. Desconte flechas e arremessos manualmente.</p>':''}
        ${problem?`<p class="effect">${esc(problem)}</p>`:''}
        ${turn.attacks&&config.selected.length>1?`<label>Aplicar Regressos em<select id="attackTarget">${options(config.selected.map((x,i)=>[i,x.name]),config.target)}</select></label>`:''}`:''}
      ${!config.attack?groupPanel(d):''}
      ${C.has(sheet,'Confuso')?'<p>Confuso · máximo de uma perícia.</p>':''}
      <div class="pair"><label>Atributo<select id="attribute">${options(Object.entries(d.a).map(([k,n])=>[k,k+' ('+n+')']),config.attr)}</select></label>
      <label>${config.attack?"REF do alvo (opcional)":testKind==="opposed"?"Total do adversário":"CD opcional"}<input type="number" id="cd" placeholder="Sem CD" value="${esc(cd)}"></label></div>
      ${p.loadPenalty?'<p class="effect">Revés por sobrecarga incluído na rolagem.</p>':''}
      <label>Vantagem após anulações<select id="edge">${options([[-2,'Revés extremo'],[-1,'Revés'],[0,'Normal'],[1,'Trunfo'],[2,'Trunfo extremo']],config.edge)}</select></label>
      ${config.selected.map((pick,i)=>{
        const skill=T.catalog.find(s=>s.name===pick.name);
        const code=pick.secondary?skill.secondary:skill.primary;
        return `<div class="row"><strong>${skill.name}</strong><button data-remove="${i}">Retirar</button></div>
          ${skill.secondary?`<label>Status Chave<select data-secondary="${i}">${options([[0,skill.primary+' · principal'],[1,skill.secondary+' · secundário']],+pick.secondary)}</select></label>`:''}
          ${code in d.a?'':'<p>Sem correspondência definida para '+code+'. Aplique a maestria manualmente.</p>'}
          ${skill.family==='Físicas'&&d.state.pv!=null&&d.state.pv<=2?'<p>Ferido · 1 Regresso aplicado.</p>':''}
          <select aria-label="Ajuste de ${skill.name}" data-shift="${i}">${options(steps,pick.shift)}</select>`;
      }).join('')||`<label>Teste puro<select id="pure">${options(steps,config.shift)}</select></label>`}
      ${config.selected.length?`<label>Aprimoramento da primeira perícia<select id="enhance">${options([[0,'Nenhum'],[1,'+1 Progresso · '+C.pdCost(sheet,1)+' PD'],[2,'+2 Progressos · '+C.pdCost(sheet,3)+' PD'],[3,'+3 Progressos · '+C.pdCost(sheet,6)+' PD']],enhance)}</select></label>
        <p>O aprimoramento não gera dado extra.</p>`:''}
      ${d.hot?`<label><input type="checkbox" id="usePV" ${usePV?'checked':''}> Usar PV para o gasto extra de PD (superaquecimento)</label>`:''}
      ${p.pressure?`<p class="effect">Dado de Pressão d${p.pressure} · descarta dados menores.</p>`:''}
      <p id="testFormula">${esc(T.formula(p,config.attr))}</p>
      ${secret?'<p class="effect">Teste secreto. Peça ao mestre para rolar em particular.</p>':`${digital?`<button id="rollTest" class="primary" ${config.attack&&(!turn.left||conflict||problem)?'disabled':''}>${config.attack?'Atacar com dados digitais · 1 ação':'Rolar teste digital'}</button>`:''}
      <details class="physical-dice"><summary>Calcular os dados físicos (opcional)</summary>
        <p>Role na mesa e informe o resultado de cada dado abaixo. Nenhuma rolagem digital será feita.</p>
        <div class="pair">${T.physicalFields(p)}</div>
        <button id="physicalTest" class="primary" ${config.attack&&(!turn.left||conflict||problem)?'disabled':''}>${config.attack?'Calcular e registrar ataque':'Calcular resultado'}</button>
      </details>`}
      ${config.attack||config.enhance?`<button id="registerTableTest" ${conflict||config.attack&&(!turn.left||problem)?'disabled':''}>${config.attack?'Registrar ataque da mesa · 1 ação':'Registrar aprimoramento da mesa'}</button><p>Registra somente os gastos, sem calcular acerto, dano ou resultado.</p>`:''}
      <output id="result" aria-live="polite">${secret?'':esc(result)}</output>
      ${!secret&&!config.attack&&testKind==='single'&&partialCosts(lastTest).length?`<div class="dice">${partialCosts(lastTest).map(n=>`<button data-partial="${n}">Forçar parcial · ${C.pdCost(sheet,Math.max(1,n-(sheet.char.origin==='Humano'?1:0)))} PD</button>`).join('')}</div>`:''}
      <p>Escolha até duas perícias treinadas abaixo. Resultados de testes não são salvos na ficha.</p>
    </section>
    <section><h2>Perícias</h2>
      <label>Pagamento automático pela fase<select id="pool" disabled>${options(rules.paymentOptions(sheet),activePool())}</select></label>
      <input type="search" id="search" aria-label="Buscar perícias" placeholder="Buscar nome ou aplicação" value="${esc(search)}">
      <label><input type="checkbox" id="owned" ${owned?'checked':''}> Apenas treinadas</label>
      <p id="feedback" role="status"></p><div id="catalog"></div></section>`;
  }
  function drawCatalog(){
    $('#catalog').innerHTML=T.catalog.map((skill,i)=>{
      const n=T.level(sheet,skill.name),cost=T.cost(n),picked=config.selected.some(x=>x.name===skill.name);
      if((owned&&!n)||!normalized([skill.name,skill.family,skill.hint,skill.primary,skill.secondary].join(' ')).includes(normalized(search)))return '';
      return `<div class="skill"><strong>${skill.name} · ${n?'d'+T.dice(n)[0]:'Sem treino'}</strong>
        <small>${skill.family} · ${skill.primary}${skill.secondary?' / '+skill.secondary:''}</small>
        <p>${skill.hint}</p><div class="dice">
        ${n?`<button data-pick="${i}" aria-pressed="${picked}">${picked?'Retirar':'Usar'}</button>`:''}
        ${cost?`<button data-buy="${i}" ${cost>T.balance(sheet,activePool())?'disabled':''}>d${T.dice(n+1)[0]} · ${cost} PA</button>`:''}
        ${n?`<button data-refund="${i}">Reembolsar</button>`:''}</div></div>`;
    }).join('')||'<p>Nenhuma perícia encontrada. Confira os filtros.</p>';
  }
  function bindTests(d){
    drawCatalog();
    $('#search').oninput=e=>{search=e.target.value;drawCatalog()};
    $('#owned').onchange=e=>{owned=e.target.checked;drawCatalog()};
    $('#cd').oninput=e=>{cd=e.target.value;lastTest=null;$('#result').textContent=result='';root.querySelectorAll('[data-partial]').forEach(b=>b.remove())};
    function refresh(){lastTest=null;result='';render()}
    $('#attackMode').onchange=e=>{config.attack=e.target.value;selectWeapon();refresh()};
    if($('#testKind'))$('#testKind').onchange=e=>{testKind=e.target.value;refresh()};
    if($('#defending'))$('#defending').onchange=e=>{defending=e.target.checked;refresh()};
    if($('#enhance'))$('#enhance').onchange=e=>{enhance=+e.target.value;refresh()};
    if($('#usePV'))$('#usePV').onchange=e=>{usePV=e.target.checked};
    root.querySelectorAll('[data-help]').forEach(el=>el.oninput=()=>{
      helpers[el.dataset.n][el.dataset.help]=el.valueAsNumber;
      $('#teamTotal').textContent=teamText(d);
      lastTest=null;$('#result').textContent=result='';
    });
    if($('#weapon'))$('#weapon').onchange=e=>{selectWeapon(sheet.items?.[+e.target.value]);refresh()};
    if($('#range'))$('#range').onchange=e=>{range=e.target.value;refresh()};
    if($('#support'))$('#support').onchange=e=>{support=e.target.checked;refresh()};
    if($('#moving'))$('#moving').onchange=e=>{moving=e.target.checked;refresh()};
    if($('#attackTarget'))$('#attackTarget').onchange=e=>{config.target=+e.target.value;refresh()};
    $('#attribute').onchange=e=>{config.attr=e.target.value;refresh()};
    $('#edge').onchange=e=>{config.edge=+e.target.value;refresh()};
    if($('#pure'))$('#pure').onchange=e=>{config.shift=+e.target.value;refresh()};
    root.querySelectorAll('[data-secondary]').forEach(el=>el.onchange=()=>{
      config.selected[el.dataset.secondary].secondary=!!+el.value;refresh();
    });
    root.querySelectorAll('[data-shift]').forEach(el=>el.onchange=()=>{
      config.selected[el.dataset.shift].shift=+el.value;refresh();
    });
    $('main').onclick=e=>{
      if(tab!=='Testes')return;
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      const {buy,refund,pick,remove}=b.dataset;
      if(b.id==='addHelper'){helpers.push({die:1,bond:0,hate:0});refresh();return}
      if(b.dataset.helpRemove!=null){helpers.splice(+b.dataset.helpRemove,1);refresh();return}
      if(b.dataset.helpRoll!=null){helpers[b.dataset.helpRoll].die=1+Math.floor(Math.random()*20);refresh();return}
      if(b.dataset.partial!=null){
        if(conflict||!partialCosts(lastTest).includes(+b.dataset.partial)||!confirm('Gastar recurso para converter a falha em sucesso parcial?'))return;
        try{const paid=C.extra(sheet,'partial',+b.dataset.partial,usePV);
          result+=' · Sucesso Parcial (−'+paid.cost+' '+paid.key.toUpperCase()+')';lastTest=null;changed();
        }catch(e){alert(e.message)}
        return;
      }
      if(['rollTest','physicalTest','registerTableTest'].includes(b.id)){
        if(b.id==='rollTest'&&!digital)return;
        const registerOnly=b.id==='registerTableTest';
        try{
          const p=T.plan(sheet,d,config),target=registerOnly||cd===''?null:Number(cd),type=config.attack?'single':testKind;
          if(target!=null&&!Number.isSafeInteger(target))throw Error('Informe um total inteiro.');
          if(!registerOnly&&type==='opposed'&&target==null)throw Error('Informe o total do adversário.');
          if(!registerOnly&&type==='group')p.support=T.teamwork(helpers,sheet.reflex===1&&d.state.ps!=null&&d.state.ps<=2).net;
          const r=registerOnly?null:b.id==='physicalTest'?
            T.resolve(p,target,d.state.ps!=null&&d.state.ps<=1,[...root.querySelectorAll('[data-physical-die]')].map(el=>el.valueAsNumber)):
            null;
          if(registerOnly&&!confirm(config.attack?'Registrar o ataque já resolvido na mesa, consumindo 1 ação e os recursos aplicáveis?':'Registrar o aprimoramento usado na mesa?'))return;
          const modifies=!!config.attack||!!config.enhance;
          if(conflict&&modifies)return;
          const copy=modifies?structuredClone(sheet):sheet;
          const index=weapon?sheet.items.indexOf(weapon):-1;
          let paid=null;
          if(config.enhance){
            if(!p.enhancement)throw Error('A perícia já está no teto. Selecione Nenhum.');
            const cost=C.pdCost(sheet,[0,1,3,6][p.enhancement]);
            if(!confirm('Aprimorar por '+cost+' '+(usePV&&d.hot?'PV':'PD')+'?'))return;
            paid=C.extra(copy,'enhance',p.enhancement,usePV);
          }
          const resolved=registerOnly?null:r||T.roll(p,target,d.state.ps!=null&&d.state.ps<=1);
          if(registerOnly){result='Teste físico registrado sem cálculo.';}else{
          const r=resolved;
          const outcome=type==='opposed'?T.opposed(r.total,target,defending):r.result;
          result=`${r.total} ${outcome} · Dados [${r.all.join(', ')}] → ${r.chosen} + (${d.a[config.attr]})${r.values.map(n=>' + '+n).join('')}${T.pressureText(r)}${p.support?' · Ajuda/Ódio '+p.support:''}${r.margin==null?'':' · Margem '+r.margin}`;
          }
          if(paid)result+=' · Aprimoramento −'+paid.cost+' '+paid.key.toUpperCase();
          if(config.attack){
            result='Último ataque · '+result+C.strike(copy,config.attack,index>=0?copy.items[index]:null,resolved,range,support,moving).text;
            support=false;
          }
          lastTest=type==='single'&&!config.attack?resolved:null;
          enhance=0;
          if(modifies){sheet=copy;weapon=index>=0?sheet.items[index]:null;changed();}
          else render();
        }catch(err){result='';lastTest=null;alert(err.message)}
      }else if(remove!=null){config.selected.splice(+remove,1);refresh()}
      else if(pick!=null){
        const {name}=T.catalog[pick], idx=config.selected.findIndex(x=>x.name===name);
        if(idx>=0)config.selected.splice(idx,1);
        else if(C.has(sheet,'Confuso')&&config.selected.length)return alert('Confuso limita o teste a uma perícia.');
        else if(config.selected.length<2)config.selected.push({name,shift:0,secondary:false});
        else return alert('Retire uma das duas perícias antes de escolher outra.');
        refresh();
        $('nav').scrollIntoView();
      }else if(!conflict && (buy!=null||refund!=null)){
        const skill=T.catalog[buy??refund],n=T.level(sheet,skill.name);
        const msg=buy!=null?`Gastar ${T.cost(n)} PA de ${activePool()==='live'?'jogo':'criação'}?`:'Devolver a última compra à reserva original?';
        if(!confirm(skill.name+' · '+msg))return;
        try{T.train(sheet,skill,activePool(),refund!=null);result='';changed()}
        catch(err){alert(err.message)}
      }
    };
  }
  const V=advantageRules(NovoCatalog,rules);
  let tree='ALL', filter='', onlyMine=false, luckSource='';
  const openPerkAttrs=new Set(),openPerkGroups=new Set();
  function perks(d){
    const keys=Object.keys(d.a);
    const available=keys.filter(k=>V.free(sheet,k)>0);
    if(!available.includes(luckSource))luckSource=available[0]||'';
    const hasNumber=V.owned(sheet).some(x=>x.id==='Mão de Vaca/Deixo pra Próxima');
    return `<section><h2>Maestrias</h2>
      <p>${V.owned(sheet).length} de ${d.slots} espaços ocupados. Toque no atributo para consultar os marcos.</p>
      ${keys.map(k=>`<details><summary>${rules.attributes[k][0]} · ${d.a[k]}　${V.free(sheet,k)} livres</summary>
        ${NovoCatalog.masteries[k].map(m=>`<p class="${d.a[k]>=m.level?'unlocked':''}">
          <b>${d.a[k]>=m.level?'✓':'Nível'} ${m.level} · ${esc(m.name)}</b><br>${esc(m.text)}</p>`).join('')}
        </details>`).join('')}
    </section>
    <section><h2>Vantagens</h2>
      <p>A primeira de cada grupo usa um espaço. Cada outra no mesmo grupo também custa 4 PA. Sorte aceita qualquer espaço livre.</p>
      <label>Filtrar atributo<select id="tree">${options([['ALL','Todos'],...keys.map(k=>[k,rules.attributes[k][0]]),['SORTE','Sorte']],tree)}</select></label>
      <div class="pair"><label>Reserva automática pela fase<select id="fund" disabled>${options(rules.paymentOptions(sheet),activePool())}</select></label>
      <label>Espaço de Sorte<select id="source">${options(available.length?available.map(k=>[k,k+' · '+V.free(sheet,k)]):[['','Sem espaço']],luckSource)}</select></label></div>
      ${hasNumber?`<label>Número da Sorte<select id="lucky">${options([['','Não guardado'],...Array.from({length:18},(_,i)=>[i+2,i+2])],sheet.luckyNumber??'')}</select></label>`:''}
      <input type="search" id="perkSearch" aria-label="Buscar vantagens" placeholder="Nome, grupo, tipo ou efeito" value="${esc(filter)}">
      <label><input type="checkbox" id="mine" ${onlyMine?'checked':''}> Apenas adquiridas</label>
      <p>Marque manualmente os usos por cena. A mesa aplica os efeitos descritos.</p>
      ${V.owned(sheet).some(x=>x.used)?'<button id="sceneReset">Renovar usos por cena</button>':''}
      <div id="perks"></div></section>`;
  }
  function rememberPerks(){
    root.querySelectorAll('#perks details[data-perk-attr],#perks details[data-group]').forEach(el=>{
      if(el.dataset.forced==='true')return;
      const attr=el.dataset.perkAttr,key=attr??el.dataset.group,set=attr!=null?openPerkAttrs:openPerkGroups;
      if(el.open)set.add(key);else set.delete(key);
    });
  }
  function drawPerks(){
    rememberPerks();
    $('#diceModeHint').textContent=digital?'Rolagens digitais disponíveis; a mesa ainda pode usar dados físicos.':'Dados físicos · consulte fórmulas e registre apenas o que quiser.';
    const d=rules.stats(sheet),keys=[...Object.keys(d.a),'SORTE'];
    let count=0;
    const searching=!!filter.trim()||onlyMine;
    const html=keys.filter(key=>tree==='ALL'||tree===key).map(key=>{
      const name=key==='SORTE'?'Sorte':rules.attributes[key][0];
      const groups=NovoCatalog.catalog.filter(g=>g.key===key);
      let matches=0;
      const content=groups.map(g=>{
        const cards=V.entries.map((item,i)=>{
          if(item.group!==g.name)return '';
          const receipt=V.owned(sheet).find(p=>p.id===item.id);
          if(onlyMine&&!receipt)return '';
          if(!normalized([name,key,item.group,item.name,item.text,item.type].join(' ')).includes(normalized(filter.trim())))return '';
          count++;matches++;
          const source=g.key==='SORTE'?luckSource:g.key;
          const cost=V.price(sheet,item);
          const blocked=!source||V.free(sheet,source)<1?'Sem espaço':T.balance(sheet,activePool())<cost?'PA insuficiente':'';
          return `<div class="skill perk-card"><strong>${esc(item.name)}</strong> <small>${esc(item.type||'Tipo não informado')}</small>
            <p>${esc(item.text)}</p>
            ${receipt&&/vez por cena/i.test(item.text)?`<button data-scene-use="${i}" aria-pressed="${!!receipt.used}">${receipt.used?'Usada nesta cena':'Marcar uso'}</button>`:''}
            ${receipt?`<button data-undo="${i}">Desfazer · ${receipt.source} · ${receipt.cost} PA</button>`:
            `<button data-perk="${i}" ${blocked?'disabled':''}>${blocked||'Adquirir'} · ${cost} PA</button>`}</div>`;
        }).join('');
        if(!cards)return '';
        const n=V.owned(sheet).filter(p=>p.group===g.name).length;
        return `<details class="perk-group" data-group="${esc(g.name)}" data-forced="${searching}" ${searching||openPerkGroups.has(g.name)?'open':''}>
          <summary><span>${esc(g.name)}</span><small>${n}/${g.items.length} adquiridas</small></summary>${cards}</details>`;
      }).join('');
      if(!matches&&(searching||groups.length))return '';
      const total=groups.reduce((n,g)=>n+g.items.length,0);
      const acquired=V.owned(sheet).filter(p=>groups.some(g=>p.group===g.name)).length;
      const forced=searching||tree!=='ALL';
      const slots=key==='SORTE'?'Usa espaço livre de outro atributo':`${d.a[key]} · ${V.free(sheet,key)} espaço(s) livre(s)`;
      return `<details class="perk-attribute" data-perk-attr="${key}" data-forced="${forced}" ${forced||openPerkAttrs.has(key)?'open':''}>
        <summary><span><strong>${esc(name)}</strong><small>${esc(slots)}</small></span><small>${acquired}/${total} adquiridas</small></summary>
        ${content||'<p>O PDF ainda não apresenta grupos próprios para este atributo.</p>'}</details>`;
    }).join('');
    $('#perks').innerHTML=`<p aria-live="polite">${count} vantagem(ns) encontrada(s)</p>`+(html||'<p>Nenhuma vantagem corresponde aos filtros.</p>');
  }
  function bindPerks(){
    drawPerks();
    $('#perkSearch').oninput=e=>{filter=e.target.value;drawPerks()};
    $('#mine').onchange=e=>{onlyMine=e.target.checked;drawPerks()};
    $('#tree').onchange=e=>{tree=e.target.value;drawPerks()};
    $('#source').onchange=e=>{luckSource=e.target.value;drawPerks()};
    if($('#lucky'))$('#lucky').onchange=e=>{
      if(conflict)return;
      sheet.luckyNumber=Number(e.target.value)||null;changed(false);
    };
    if($('#sceneReset'))$('#sceneReset').onclick=()=>{
      if(conflict||!confirm('Renovar os usos de vantagens desta ficha?'))return;
      V.owned(sheet).forEach(x=>delete x.used);
      changed();
    };
    $('#perks').onclick=e=>{
      if(conflict)return;
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      const {perk,undo,sceneUse}=b.dataset;
      if(sceneUse!=null){
        const receipt=V.owned(sheet).find(x=>x.id===V.entries[sceneUse].id);
        receipt.used=!receipt.used;
        b.setAttribute('aria-pressed',receipt.used);
        b.textContent=receipt.used?'Usada nesta cena':'Marcar uso';
        changed();return;
      }
      const item=V.entries[perk??undo],source=item.key==='SORTE'?luckSource:item.key;
      if(!confirm(undo!=null?`Desfazer ${item.name} e devolver a compra à origem?`:
        `Adquirir ${item.name} com 1 espaço de ${source} e ${V.price(sheet,item)} PA de ${activePool()==='creation'?'criação':'jogo'}?`))return;
      try{
        if(undo!=null)V.undo(sheet,item.id);
        else V.purchase(sheet,item.id,source,activePool());
      }catch(err){alert(err.message);return}
      changed();
      const group=Array.from(root.querySelectorAll('[data-group]')).find(el=>el.dataset.group===item.group);
      if(group){group.open=true;group.closest('[data-perk-attr]').open=true;}
    };
  }
  function bondsPanel(){
    return `<section><h2>Laços</h2><p>Registre os valores combinados com o mestre. Em testes conjuntos, cada ajudante que tirar 11 ou mais soma 1 + Laço com o líder. Confira a regra de Ódio antes de somar.</p>
      ${(sheet.bonds||[]).map((bond,i)=>`<div class="skill" data-bond="${i}">
        <label>Personagem<input data-field="name" value="${esc(bond.name)}"></label>
        <div class="pair"><label>Laço<select data-field="type">${options([['Amizade','Amizade'],['Ódio','Ódio']],bond.type)}</select></label>
        <label>Valor definido pela mesa<input data-field="value" min="0" max="999" step="1" type="number" value="${esc(bond.value)}"></label></div>
        <label>História do vínculo<textarea data-field="notes" rows="2">${esc(bond.notes)}</textarea></label>
        <div class="dice">${digital?`<button data-bond-test="${i}">Rolar ajuda · d20</button>`:''}<button data-drop="${i}">Excluir laço</button></div>
        <output id="bondResult${i}" aria-live="polite"></output></div>`).join('')}
      <button id="newBond" class="primary">Adicionar laço</button></section>`;
  }
  function bindBonds(){
    $('#newBond').onclick=()=>{
      if(conflict)return;
      sheet.bonds=[...(sheet.bonds||[]),{name:'',type:'Amizade',value:'',notes:''}];
      changed();
      root.querySelector('[data-bond="'+(sheet.bonds.length-1)+'"] input').focus();
    };
    root.querySelectorAll('[data-field]').forEach(el=>el.oninput=()=>{
      if(conflict)return;
      const bond=sheet.bonds[el.closest('[data-bond]').dataset.bond];
      if(el.type==='number'&&el.value!==''&&!el.validity.valid)return;
      bond[el.dataset.field]=el.type==='number'&&el.value!==''?Number(el.value):el.value;
      changed(false);
    });
    root.querySelectorAll('[data-bond-test]').forEach(b=>b.onclick=()=>{
      const i=+b.dataset.bondTest,h=sheet.bonds[i],value=Number(h.value);
      if(h.value===''||!Number.isSafeInteger(value)||value<0||value>999)return alert('Confirme um valor inteiro do Laço.');
      const die=1+Math.floor(Math.random()*20);
      const t=T.teamwork([{die,bond:h.type==='Amizade'?value:0,hate:h.type==='Ódio'?value:0}]);
      $('#bondResult'+i).textContent='d20 '+die+' · Informe ao líder: ajuda +'+t.help+' · ódio −'+t.hate;
    });
    root.querySelectorAll('[data-drop]').forEach(b=>b.onclick=()=>{
      if(!conflict&&confirm('Excluir este laço da ficha?')){
        sheet.bonds.splice(Number(b.dataset.drop),1);changed();
      }
    });
  }
  const C=combatRules(rules);
  const combat=combatPanel({root,get:()=>sheet,esc,options,changed,locked:()=>conflict,rules,C,
    attack:()=>{selectWeapon();tab='Testes';config.attack='melee';result='';render();$('nav').scrollIntoView()}});
  const powers=powerPanel({C,root,esc,options,rules,tests:T,get:()=>sheet,changed,locked:()=>conflict,digital:()=>digital});
  const bag=bagPanel({C,attack:item=>{
    selectWeapon(item);tab='Testes';config.attack=C.weaponMode(item);result='';render();$('nav').scrollIntoView();
  },root,esc,options,rules,get:()=>sheet,changed,locked:()=>conflict});
  function render(){
    if($('#statusDetails'))openStatus=$('#statusDetails').open;
    if(root.querySelector('.active-effect'))openEffects=new Set([...root.querySelectorAll('.active-effect[open]')].map(x=>x.dataset.effect));
    rememberPerks();
    const d=rules.stats(sheet),c=sheet.char;
    $('#identity').innerHTML=`<small>NOVO QUIMERA　 /　 NP ${d.level}</small>
      <h1>${esc(c.name)}</h1><div>${esc(c.origin)} · ${esc(c.size)}${c.player?' · '+esc(c.player):''}</div>`;
    root.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab));
    $('main').innerHTML=tab==='Inventário'?bag.html(d):tab==='Poderes'?powers.html(d):tab==='Laços'?bondsPanel():tab==='Vantagens'?perks(d):tab==='Resumo'?overview(d):tab==='Testes'?testPanel(d):tab==='Atributos'?attributes(d):
      `<section><label>Nome do personagem<input maxlength="160" id="name" value="${esc(c.name)}"></label>
        <label>Notas da campanha<textarea rows="10" id="notes">${esc(c.notes)}</textarea></label></section>`;
    $('main').onclick=null;
    if(tab==='Testes')bindTests(d);
    if(tab==='Vantagens')bindPerks();
    if(tab==='Inventário')bag.bind();
    if(tab==='Poderes')powers.bind();
    if(tab==='Laços')bindBonds();
    if(tab==='Resumo'){bindOverview();combat.bind()}
    if(tab==='Atributos'&&$('#creationBalance'))$('#creationBalance').onsubmit=e=>{
      e.preventDefault();
      if(conflict)return;
      const value=$('#creationRemaining').valueAsNumber;
      if(value===sheet.creation.extra)return;
      if(!confirm('Corrigir o saldo restante de PA de criação para '+value+'? As compras não serão alteradas.'))return;
      try{rules.adjustCreationPA(sheet,value);changed()}catch(e){alert(e.message)}
    };
    if(tab==='Notas'){
      $('#notes').readOnly=conflict;
      $('#name').readOnly=conflict;
      $('#notes').oninput=e=>{if(conflict)return;c.notes=e.target.value;changed(false)};
      $('#name').oninput=e=>{
        if(conflict)return;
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
    if(next){config.attack='';tab=next;result='';lastTest=null;lastRoll='';render();if(button.id==='goLearning')$('#learning')?.scrollIntoView({block:'start'});return}
    if(roll){
      if(!digital)return;
      if(roll==='PER'&&d.state.ps!=null&&d.state.ps<=2){$('output').textContent='Teste secreto. Peça ao mestre para rolar.';return}
      const r=T.roll({main:20,edge:0,bonus:[],attribute:d.a[roll],pressure:[0,4,6,8][Math.min(3,sheet.pressure||0)]},null,d.state.ps!=null&&d.state.ps<=1);
      lastRoll=`d20 (${r.chosen}) + ${roll} (${d.a[roll]}) = ${r.total}${T.pressureText(r)}`;
      $('output').textContent=lastRoll;
      return;
    }
    if(button.dataset.emergency){
      if(!digital)return;
      $('#emergency').textContent=emergencyRoll(d,button.dataset.emergency);
      return;
    }
    if(conflict) return;
    if(button.id==='finishCreation'){
      if(confirm('Encerrar a criação? A redução de atributos e o benefício do primeiro poder gratuito ficam indisponíveis. PA de criação restantes são preservados, mas ficam indisponíveis até reabrir a criação para correção.')){
        try{rules.finalize(sheet);changed()}catch(e){alert(e.message)}
      }return;
    }
    if(button.id==='reopenCreation'){
      if(confirm('Reabrir somente para corrigir a criação, conforme combinado com o mestre?')){sheet.creation.closed=false;changed()}return;
    }
    if(button.id==='rest'){sheet.overheated=false;changed();return}
    if(button.id==='reflex'&&digital){sheet.reflex=1+Math.floor(Math.random()*6);changed();return}
    if(button.id==='registerReflex'){
      const n=Number($('#physicalReflex').value);
      if(!Number.isInteger(n)||n<1||n>6)return alert('Informe o resultado físico do d6.');
      sheet.reflex=n;changed();return;
    }
    if(button.id==='recover'){
      if(!confirm('Confirmar sobrevivência e registrar a consequência permanente desta queda?'))return;
      sheet.scars=(sheet.scars||0)+1;
      rules.adjust(sheet,'pv',1);
      changed();return;
    }
    if(key){
      if(key==='npcLevel'){
        try{
          if(![-1,1].includes(Number(delta)))throw Error('Ajuste de NP inválido.');
          const q=rules.npcLevelQuote(sheet,record.kind,d.level+Number(delta));
          const maxima=Object.keys(q.maxAfter).map(k=>k.toUpperCase()+' '+q.maxBefore[k]+' → '+q.maxAfter[k]).join(' · ');
          const warning=q.warnings.length?'\n\n'+q.warnings.join('\n'):'';
          if(!confirm(`Alterar NP ${q.before} para ${q.target}? Nenhum PA será gasto ou devolvido. Os valores salvos não serão removidos.\n${maxima}${warning}`))return;
          rules.setNpcLevel(sheet,record.kind,q.target);changed();
        }catch(e){alert(e.message)}
        return;
      }
      if(key==='pa') sheet.char.pa+=Number(delta);
      else if(key in d.a){
        try{rules.changeAttribute(sheet,key,Number(delta),V.spent(sheet,key));}catch(e){alert(e.message);return}
      }
      else if(key in labels)rules.adjust(sheet,key,d.current[key]+Number(delta));
      else if(['round','scars','pressure'].includes(key)){
        const next=(sheet[key]??(key==='round'?1:0))+Number(delta);
        sheet[key]=key==='pressure'?Math.min(3,Math.max(0,next)):next;
      }
      changed();
      const target=root.querySelector(`[data-key="${key}"][data-delta="${delta}"]`);
      target?.focus({preventScroll:true});
    }else if(button.id==='advance' && !rules.isNpcKind(record.kind) && confirm(`Gastar ${d.paLimit} PA e subir para NP ${d.level+1}?`)){
      try{rules.advance(sheet);changed()}catch(e){alert(e.message)}
    }else if(button.id==='rollbackNP'&&!rules.isNpcKind(record.kind)){
      try{
        const q=rules.rollbackQuote(sheet);
        if(q.blocked)throw Error(q.blocked);
        const changes=q.resources.map(r=>r.key.toUpperCase()+': '+r.before+' → '+r.after).join(' · ');
        const reason=q.recorded?`Devolver ${q.refund} PA de jogo (novo saldo ${q.balance}/${q.cap}).`:
          'Sem recibo de avanço: nenhum PA será devolvido automaticamente. Confira o saldo com o mestre.';
        if(!confirm(`Voltar para NP ${q.target}? ${reason}${changes?' Recursos limitados ao novo máximo: '+changes+'.':''}`))return;
        rules.rollback(sheet,!q.recorded);changed();
      }catch(e){alert(e.message)}
    }
  });
  render();
  client.channel('novo-'+record.id).on('postgres_changes',
    {event:'UPDATE',schema:'public',table:'characters',filter:'id=eq.'+record.id},
    event=>receive(event.new)).subscribe(state=>{
      live=state==='SUBSCRIBED';
      connection(live?'Sincronização em tempo real':'Conexão em recuperação · consulta periódica');
      if(live)refresh();
    });
}

