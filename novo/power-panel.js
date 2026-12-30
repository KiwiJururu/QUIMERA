function powerPanel({C,root,esc,options,rules,tests,get,changed,locked,digital=()=>false}){
  const P=powerRules(rules,tests,C),$=selector=>root.querySelector(selector);
  let notice='';
  const pools=rules.paymentOptions;
  const poolLabel=s=>rules.paymentPool(s)==='creation'?'criação':'jogo';
  const choices=(obj,suffix)=>Object.entries(obj).map(([name,n])=>[name,name+' · '+n+suffix]);
  const field=(name,label,value)=>`<label>${label}<input name="${name}" type="number" min="0" max="9999" step="1" value="${esc(value)}"></label>`;
  const area=(name,label,value)=>`<label>${label}<textarea rows="2" name="${name}">${esc(value)}</textarea></label>`;
  function editor(s){
    const {index,p}=s.powerDraft,first=!P.list(s).length;
    const extraInfo=P.extraDetails(p);
    return `<section id="workshop"><h2>${index<0?'Nova habilidade':'Evoluir habilidade'}</h2>
      <p>O rascunho é salvo sem gastar PA.</p>
      <form id="powerEdit">
        <label>Nome<input required maxlength="100" name="name" value="${esc(p.name)}"></label>
        <label>Natureza<input name="nature" value="${esc(p.nature)}" placeholder="Fogo, gravidade, mutação…"></label>
        ${area('description','Efeito, execução e limites',p.description)}
        <div class="pair"><label>Patamar<select name="tier">${options(choices(P.bases,' PA'),p.tier)}</select></label>
          <label>Escala<select name="scale">${options(choices(P.scales,'×'),p.scale)}</select></label></div>
        <div class="power-extras"><h3>Extras</h3>
          <p>Escolha quantidades; os custos entram automaticamente no orçamento. Combine a aplicação dos efeitos com o mestre.</p>
          ${[['simple','Extras simples · +1 PA cada'],['tactical','Extras complexos · +2 PA cada']].map(([kind,label])=>`<details class="extra-group" ${Object.entries(P.extras).some(([k,v])=>v.kind===kind&&p.extras?.[k])||extraInfo.remaining[kind]?'open':''}><summary>${label} <span data-extra-total="${kind}">${extraInfo.totals[kind]}</span></summary>
          ${Object.entries(P.extras).filter(([,option])=>option.kind===kind).map(([key,option])=>`<label class="extra-line"><span>${esc(option.name)}</span><input aria-label="${esc(option.name)}" type="number" min="0" max="9999" step="1" inputmode="numeric" name="extra-${key}" value="${p.extras?.[key]||0}"></label>`).join('')}
          <label class="extra-line"><span>Outros / sem detalhamento</span><input aria-label="${kind==='simple'?'Outros extras simples':'Outros extras complexos'}" name="other-${kind}" type="number" min="0" max="9999" step="1" inputmode="numeric" value="${extraInfo.remaining[kind]}"></label></details>`).join('')}
          ${area('extraNotes','Detalhes dos extras (condições, efeito personalizado, limites)',p.extraNotes||'')}
        </div>
        <details><summary>Consultar escalas</summary><p>Pessoal · corpo a corpo ou 3 a 9 m. Grupo · 3 × 3 m ou 2 a 3 alvos. Amplo · 9 × 9 m ou alcance longo. Massivo · 30 × 30 m. Colossal · 90 × 90 m.</p></details>
        <div class="discounts">${Object.entries(P.discounts).map(([k,v])=>`<label><input type="checkbox" name="mods" value="${k}" ${p.mods.includes(k)?'checked':''}> ${k} (−${v})</label>`).join('')}</div>
        ${area('pact','Condições, pacto e consequências',p.pact)}
        ${area('mark','Marca de instabilidade',p.mark)}
        ${P.spiritual(s)?area('inverse','Efeito da reversão',p.inverse):''}
        <div class="pair">${field('actions','Ações por uso',p.actions)}${field('pd','Custo por uso',p.pd)}</div>
        <label>Recurso de ativação<select name="resource">${options([['pd','Desgaste (PD)'],['pv','Vida (PV)']],p.resource)}</select></label>
        ${first?`<label id="gift"><input type="checkbox" name="free" ${p.free?'checked':''}> Primeiro poder na criação · base gratuita até Forte</label>`:''}
        <label>Reserva automática pela fase<select name="pool" disabled>${options(pools(s),rules.paymentPool(s))}</select></label>
        <div id="math" aria-live="polite"></div>
        <label id="rounding">Arredondamento combinado<select name="round">${options([['','Decidir com o mestre'],['down','Para baixo'],['up','Para cima']],p.round)}</select></label>
        <button class="primary" id="learn">Confirmar</button>
        <button type="button" data-op="cancel">Descartar rascunho</button>
      </form></section>`;
  }
  function preview(){
    const s=get(),{p,index}=s.powerDraft;
    const q=P.quote(s,p,index);
    if($('#gift'))$('#gift').hidden=!q.eligible;
    $('#rounding').hidden=Number.isInteger(q.raw);
    $('#math').textContent=`Base ${q.base} + ${q.extra} − ${q.discount}. Mínimo ${q.base/2}. ${q.subtotal} × ${q.scale} = ${q.raw} PA.${q.credit?' Crédito de '+q.credit+' PA.':''}`;
    const balance=tests.balance(s,rules.paymentPool(s));
    $('#learn').disabled=q.total==null||q.due>balance;
    if(q.total!=null)$('#math').textContent+=' · '+balance+' PA de '+poolLabel(s)+' disponíveis. '+(q.due>balance?'PA insuficiente.':'Restarão '+(balance-q.due)+' PA.');
    $('#learn').textContent=q.total==null?'Defina o arredondamento':`${index<0?'Aprender':'Evoluir'} · ${q.due} PA`;
  }
  function chiPanel(s,d){
    const c=P.chi(s);
    return `<section><h2>Chi · ${c.n} cargas</h2>
      <p>Limiar ${c.threshold} · ${d.current.pd??'—'} PD restantes · ${C.info(s).left} ações livres</p>
      ${s.chiPending?'<p class="effect">Quebra de concentração pendente. Resolva antes de disparar.</p>':''}
      <p>${c.effect}</p>${c.risk?`<p class="effect">${c.risk}</p>`:''}
      ${c.n>=3?'<p class="effect">Aura exposta. Sem furtividade.</p>':''}
      <div class="dice"><button data-op="charge">+1 carga · 1 PD</button>
        ${P.potential(s)?`<button data-op="full">Máximo Potencial · ${C.pdCost(s,C.info(s).left)} PD</button>`:''}
        ${c.n?'<button data-op="fire">Disparar · 1 ação</button><button data-op="sustain">Sustentar · 1 ação</button><button data-op="clear">Dissipar</button>':''}</div>
      ${c.n?`<p>Quebra de concentração · Compostura ou Postura CD ${10+c.n}. ${c.over?'Falha acima do limiar causa autoexplosão pelo dano base, ignorando RD, e Caído. Resolva com o mestre.':'Se falhar, dissipe as cargas.'}</p>
      ${digital()?'<div class="dice"><button data-op="posture">Testar Postura</button><button data-op="composure">Testar Compostura</button></div>':''}
      <div class="dice"><button data-op="focusOK">Manter concentração</button><button data-op="focusFail">Registrar quebra</button></div>
      <p>Sustente com 1 ação por turno ou dissipe as cargas. Ao encerrar carregando, reações com rolagem sofrem Revés e Bloquear vale metade.</p>`:''}
      <details><summary>Espiralar golpe</summary>
        <p>Até três acúmulos. Cada um custa 1 PD.</p>
        <form id="spiral">${['Perfurante','Dispersão','Trajetória'].map((name,i)=>`<label>${name}<select name="s${i}">${options([0,1,2,3].map(n=>[n,n]),0)}</select></label>`).join('')}
        <output id="spiralInfo"></output><button class="primary" disabled id="imbue">Imbuir golpe</button></form>
      </details></section>`;
  }
  function html(d){
    const s=get(),powers=P.list(s),limit=P.limit(s);
    return `<section><h2>${P.spiritual(s)?'Poderes':'Linhagem'} · ${powers.length}/${limit}</h2>
      <p>${P.spiritual(s)?'Técnicas espirituais':'Modificações corporais'} · NP ${s.char.level} · ${C.info(s).left} ações disponíveis</p>
      ${d.hot?'<label><input type="checkbox" id="powerPV"> Usar PV no lugar de PD (superaquecimento)</label>':''}
      ${d.conditions.includes('Suprimido')&&P.spiritual(s)?'<p class="effect">Poderes espirituais suprimidos.</p>':''}
      ${powers.length>limit?`<p class="effect">${powers.length-limit} acima do limite natural. Confira as marcas de instabilidade.</p>`:''}
      ${!s.powerDraft?'<button data-op="new" class="primary">Criar habilidade</button>':''}
      <output id="powerNotice" aria-live="polite">${esc(notice)}</output></section>
      ${s.powerDraft?editor(s):''}
      ${powers.map((p,i)=>`<section><h2>${esc(p.name)}</h2>
        <p>${esc(p.tier)} · ${esc(p.scale)} · ${p.total} PA · ${p.actions} ações</p>
        <p>${esc(p.nature)} · ${esc(p.description)}</p>
        <p>${esc(p.mods.join(' · '))}</p>
        ${P.extraDetails(p).entries.length?`<details class="power-extra-summary"><summary>Extras · ${p.simple} simples, ${p.tactical} complexos</summary>
          ${P.extraDetails(p).entries.map(e=>`<p>${e.qty}× ${esc(e.name)} · +${e.qty*(e.kind==='simple'?1:2)} PA antes da escala</p>`).join('')}
          ${p.extraNotes?`<p>${esc(p.extraNotes)}</p>`:''}</details>`:''}
        ${p.pact?`<p>Pacto e limites · ${esc(p.pact)}</p>`:''}
        ${p.mark?`<p class="${i>=limit?'effect':''}">Marca ${i>=limit?'ativa':'registrada'} · ${esc(p.mark)}</p>`:''}
        <div class="dice"><button data-op="use" data-i="${i}">Usar · ${p.pd} ${esc(p.resource.toUpperCase())}</button>
        ${!s.powerDraft?`<button data-op="edit" data-i="${i}">Editar ou evoluir</button>`:''}</div>
        ${P.spiritual(s)?`<details><summary>Reversão de Espiral ${p.reversed?'· dominada':''}</summary>
          <p>${esc(p.inverse||'Combine as propriedades invertidas com o mestre.')}</p>
          ${!p.reversed?`<select aria-label="Pagamento da reversão" disabled id="reverse${i}">${options(pools(s),rules.paymentPool(s))}</select>
          <button data-op="reverse" data-i="${i}" ${tests.balance(s,rules.paymentPool(s))<6?'disabled':''}>Dominar · 6 PA</button>`:''}</details>`:''}
        <details><summary>Histórico de PA</summary>${p.history.map(h=>`<p>${h.reversal?'Reversão':'Habilidade'} · ${h.paid} PA de ${h.pool==='live'?'jogo':'criação'}</p>`).join('')}</details>
      </section>`).join('')}
      ${P.spiritual(s)?chiPanel(s,d):''}
      <section><h2>Habilidade suprema</h2><p>Uma por personagem. Ativação custa 1 Ponto de Roteiro. Combine alterações com o mestre.</p>
      ${area('supreme','Nome, efeito e condições',s.supreme||'')}
      <div class="row">Pontos de Roteiro
        <div class="counter"><button data-op="less" aria-label="Retirar ponto" ${!s.story?'disabled':''}>−</button>
        <b>${s.story||0}</b><button data-op="more" aria-label="Adicionar ponto">+</button></div></div>
      <button data-op="supreme" class="primary" ${!s.story||!s.supreme?.trim()?'disabled':''}>Ativar suprema · 1 ponto</button></section>`;
  }
  function bind(){
    const s=get();
    const form=$('#powerEdit');
    function feedback(msg){
      notice=msg;
      $('#powerNotice').textContent=msg;
    }
    function overflowRoll(){
      if(digital()||!P.spiritual(s)||!C.has(s,'Transbordando'))return Math.random;
      const value=prompt('Transbordando: role 1d4 físico e informe o resultado (1–4).');
      if(value===null)return null;
      const n=Number(value);
      if(!Number.isInteger(n)||n<1||n>4)throw Error('Informe um resultado de 1 a 4.');
      return ()=>(n-1)/4;
    }
    function finish(msg){
      notice=msg;
      changed();
      $('#powerNotice').scrollIntoView({block:'center'});
    }
    if(form){
      preview();
      form.oninput=()=>{
        if(locked())return;
        const f=new FormData(form),p=s.powerDraft.p;
        // Validar todos os extras antes de tocar no rascunho salvo.
        const draft={...p};
        try{
          P.setExtras(draft,Object.fromEntries(Object.keys(P.extras).map(k=>[k,Number(f.get('extra-'+k))])),Number(f.get('other-simple')),Number(f.get('other-tactical')));
          for(const key of ['name','nature','description','tier','scale','pact','mark','inverse','resource','round','extraNotes'])
            draft[key]=f.get(key)??'';
          for(const key of ['pd','actions'])draft[key]=Number(f.get(key));
          draft.mods=f.getAll('mods');
          draft.free=f.has('free');
          P.quote(s,draft,s.powerDraft.index);
          Object.assign(p,draft);
          root.querySelectorAll('[data-extra-total]').forEach(el=>el.textContent=p[el.dataset.extraTotal]);
          changed(false);
          preview();
        }catch(err){$('#math').textContent=err.message;$('#learn').disabled=true}
      };
      form.onsubmit=e=>{
        e.preventDefault();
        if(locked()||!s.powerDraft)return;
        const {p,index}=s.powerDraft;
        try{
          const q=P.quote(s,p,index);
          if(!confirm(`Confirmar ${p.name} por ${q.due} PA de ${poolLabel(s)}?${q.eligible&&p.free?' O benefício inicial será consumido.':''}`))return;
          P.learn(s,{...p,pool:rules.paymentPool(s)},index);
          finish(`${p.name} · ${q.due} PA gastos.`);
        }catch(err){alert(err.message)}
      };
    }
    const spiral=$('#spiral');
    if(spiral){
      const calculate=()=>P.spiral(s,...[0,1,2].map(i=>Number(spiral.elements['s'+i].value)));
      spiral.onchange=()=>{
        try{
          const {text,cost}=calculate();
          $('#spiralInfo').textContent=text;
          $('#imbue').textContent=`Imbuir · ${cost} PD`;
          $('#imbue').disabled=false;
        }catch(err){$('#imbue').disabled=true;$('#spiralInfo').textContent=err.message}
      };
      spiral.onsubmit=e=>{
        e.preventDefault();
        if(locked())return;
        try{
          const {cost,text}=calculate();
          if(!confirm(`Gastar ${cost} PD para este golpe?`))return;
          C.payPD(s,cost,false,!!$('#powerPV')?.checked);
          finish('Espiral · '+text);
        }catch(err){alert(err.message)}
      };
    }
    $('[name="supreme"]').oninput=e=>{
      if(!locked()){
        s.supreme=e.target.value;
        $('[data-op=supreme]').disabled=!s.story||!s.supreme.trim();
        changed(false);
      }
    };
    $('main').onclick=e=>{
      const button=e.target.closest('[data-op]');
      if(!button||locked()||!button.isConnected)return;
      const {op,i}=button.dataset,index=Number(i),item=P.list(s)[index];
      try{
        if(op==='more'||op==='less'){
          s.story=Math.max(0,(s.story||0)+(op==='more'?1:-1));
          changed();
          $('[data-op=more]').focus({preventScroll:true});
          return;
        }
        if(op==='supreme'&&s.story>0&&s.supreme?.trim()&&confirm('Gastar 1 Ponto de Roteiro para ativar a suprema?')){
          s.story--;
          finish('Suprema ativada. Resolva os efeitos com o mestre.');
          return;
        }
        if(op==='new'||op==='edit'){
          if(s.powerDraft)return;
          s.powerDraft={index:item?index:-1,p:item?structuredClone(item):{
            name:'',nature:'',description:'',simple:0,tactical:0,tier:'Padrão',scale:'Pessoal',
            mods:[],actions:1,pd:1,resource:'pd',round:'',pool:rules.paymentPool(s),mark:'',free:false
          }};
          feedback('');changed();$('#workshop').scrollIntoView({block:'start'});return;
        }
        if(op==='cancel'&&confirm('Descartar este rascunho sem alterar habilidades ou PA?')){
          delete s.powerDraft;finish('Rascunho descartado.');
        }
        if(op==='reverse'&&confirm('Dominar a reversão por 6 PA de '+poolLabel(s)+'?')){
          P.reverse(s,index,rules.paymentPool(s));
          finish('Reversão dominada · '+item.name);
        }
        if(op==='use'){
          const price=item.resource==='pd'?C.pdCost(s,item.pd):item.pd,resource=item.resource==='pd'&&$('#powerPV')?.checked?'PV':item.resource.toUpperCase();
          if(!confirm(`Usar ${item.name} por ${item.actions} ações e ${price} ${resource}?${C.has(s,'Transbordando')&&P.spiritual(s)?' Aplique +1 Progresso e resolva 1d4 de dano em PV e PS.':''}`))return;
          const random=overflowRoll();if(!random)return;
          const paid=P.use(s,index,!!$('#powerPV')?.checked,random);
          finish(`${item.name} · ${item.actions} ações e ${paid.cost} ${paid.key.toUpperCase()} gastos. ${paid.overflow?'Transbordando · '+paid.overflow+' de PV e PS. ':''}Aplique os efeitos na mesa.`);
        }
        if(op==='charge'||op==='full'){
          const full=op==='full',amount=full?C.info(s).left:1;
          const next=P.chi(s,(s.chi||0)+amount*(full?2:1));
          if(!confirm(`Gastar ${C.pdCost(s,amount)} ${$('#powerPV')?.checked?'PV':'PD'} e ${amount} ação(ões)? ${next.effect}. ${next.risk}`))return;
          P.charge(s,full,!!$('#powerPV')?.checked);
          finish(next.auto?next.effect+' · '+next.risk:`${next.n} cargas acumuladas.`);
        }
        if(op==='sustain'){P.sustain(s);finish('Concentração sustentada neste turno.');return}
        if((op==='posture'||op==='composure')&&digital()){
          const d=rules.stats(s),name=op==='posture'?'Postura':'Compostura',attr=op==='posture'?('CON' in d.a?'CON':'EXI'):'ESP';
          if(!d.actions){feedback('Sem ações por condição. Registre a quebra automaticamente.');return}
          const p=tests.plan(s,d,{attr,selected:tests.level(s,name)?[{name,shift:0}]:[],edge:0,shift:0});
          const r=tests.roll(p,10+s.chi,d.state.ps!=null&&d.state.ps<=1);
          feedback(name+' · '+r.total+' contra CD '+(10+s.chi)+' · '+r.result+tests.pressureText(r)+'. Registre o desfecho.');return;
        }
        if(op==='focusOK'||op==='focusFail'){
          const success=op==='focusOK'&&rules.stats(s).actions>0;
          if(!confirm('Registrar '+(success?'concentração mantida':'quebra de concentração')+'?'))return;
          let raw=0;
          if(!success&&P.chi(s).over){
            const value=prompt('Informe o dano base da autoexplosão, sem RD.');if(value===null)return;raw=Number(value);
          }
          finish(P.breakFocus(s,success,raw));return;
        }
        if(op==='fire'||op==='clear'){
          const c=P.chi(s);
          if(!confirm(`${op==='fire'?'Disparar':'Dissipar'} ${c.n} cargas?`))return;
          const random=op==='fire'?overflowRoll():Math.random;if(!random)return;
          const fired=op==='fire'?P.fire(s,random):null;
          if(!fired)P.clear(s);
          finish(fired?fired.effect+' '+fired.risk+(fired.overflow?' · Transbordando anterior: '+fired.overflow+' de PV e PS.':''):'Cargas dissipadas.');
        }
      }catch(err){alert(err.message)}
    };
  }
  return {html,bind};
}

