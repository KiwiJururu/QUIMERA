function bagPanel({C,attack,root,esc,options,rules,get,changed,locked}){
  const I=inventoryRules(rules),$=x=>root.querySelector(x);
  const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  let query='',category='',only=false,notice='';
  const gun='Arma de fogo';
  const weapons=[gun,'Corpo a corpo','Arco ou arremesso'];
  function totals(s,d){
    const b=d.bag;
    return `<section><h2>Inventário</h2><div class="stats">
      <span><b>${b.weight}/${d.capacity}</b>Peso</span>
      <span><b>${b.spaces}/${b.slots}</b>Espaços</span>
      <span><b>${b.block}</b>Bloqueio</span></div>
      <p>Com equipamentos · REF ${d.ref??'—'} · RD ${d.rd} · RDM ${d.rdm}</p>
      ${b.warnings.map(t=>`<p class="effect">${esc(t)}</p>`).join('')}
      <details><summary>Carteira · ${s.money==null?'Definir saldo':money(s.money)}</summary>
      ${s.money==null?'<p>Confirme o saldo atual com o mestre. A sugestão usa o NP atual.</p>':''}
      <form id="cash"><label>Valor em R$<input name="amount" required type="number" min="0" step="0.01" value="${s.money==null?rules.startingMoney(s.char.level)/100:''}"></label>
      ${s.money==null?'':'<select name="action" aria-label="Operação"><option>Receber</option><option>Gastar</option></select>'}
      <button>${s.money==null?'Definir saldo':'Confirmar valor'}</button></form></details>
      <output id="bagNotice" aria-live="polite">${esc(notice)}</output></section>`;
  }
  function editor(s){
    const {item:p,index}=s.itemDraft;
    const input=(key,label,step=1)=>`<label>${label}<input required type="number" step="${step}" min="0" name="${key}" value="${key==='price'?p.price/100:p[key]}"></label>`;
    const select=(key,label,list)=>`<label>${label}<select name="${key}">${options(list.map(k=>[k,k]),p[key])}</select></label>`;
    const firearm=p.kind===gun;
    return `<section id="itemEditor"><h2>${index<0?'Novo item':'Editar item'}</h2>
      <form id="itemForm">
        <label>Nome<input name="name" required maxlength="100" value="${esc(p.name)}"></label>
        ${select('kind','Categoria',I.kinds)}
        <div class="pair">${input('qty','Quantidade')}${input('price','Preço unitário (R$)','0.01')}
        ${input('weight','Peso unitário','0.01')}${input('spaces','Espaços por unidade','0.01')}</div>
        <p>Confirme com o mestre os valores não indicados no livro. Zero é permitido.</p>
        ${p.kind==='Kit'?input('charges','Cargas restantes'):''}
        ${p.kind==='Munição'?input('caliber','Calibre'):''}
        ${weapons.includes(p.kind)?select('grade','Classe de porte',['','Leve','Média','Pesada']):''}
        ${firearm?`<div class="pair">${input('barrel','Cano (1–3)')}${input('bulk','Tamanho (1–3)')}
          ${input('power','Potência (1–3)')}${input('caliber','Calibre (1–9)')}
          ${input('mag','Capacidade')}${input('loaded','Carregada')}</div><p id="gunHint"></p>`:
          weapons.includes(p.kind)?input('damage','Dano fixo'):''}
        <details><summary>Bônus ao equipar e integridade</summary><div class="pair">
          ${input('rd','RD passiva')}${input('ref','REF')}${input('rdm','RDM')}${input('block','Bloqueio')}
          ${input('slots','Espaços extras')}${input('threshold','Limiar de quebra')}</div>
          ${select('state','Integridade',['Intacto','Avariado','Quebrado'])}
          ${input('escape','Regressos na fuga')}</details>
        <label>Aspectos, modificações e efeitos<textarea rows="3" name="notes">${esc(p.notes)}</textarea></label>
        ${index<0?'<label><input name="buy" type="checkbox" '+(p.buy?'checked':'')+'> Comprar e descontar da carteira</label>':'<p>Editar não altera o dinheiro. Confira os bônus e equipe de novo.</p>'}
        <output id="itemCost"></output><button class="primary">Salvar item</button>
        <button type="button" data-bag="cancel">Descartar rascunho</button>
      </form></section>`;
  }
  function html(d){
    const s=get();
    return totals(s,d)+(s.itemDraft?editor(s):`<section>
      <label>Modelo<select id="template">${options(I.presets.map((p,i)=>[i,p.name]),0)}</select></label>
      <button class="primary" data-bag="new">Adicionar item</button></section>`)+`
      <section><h2>Itens carregados</h2>
        <input type="search" aria-label="Buscar itens" id="bagSearch" placeholder="Nome, aspecto ou efeito" value="${esc(query)}">
        <select aria-label="Filtrar itens" id="category">${options([['','Todas as categorias'],...I.kinds.map(k=>[k,k])],category)}</select>
        <label><input type="checkbox" id="equippedOnly" ${only?'checked':''}> Apenas equipados</label>
        <div id="items"></div></section>`;
  }
  const normalize=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  function draw(){
    const s=get(),items=s.items||[];
    $('#items').innerHTML=items.map((p,i)=>{
      if((category&&category!==p.kind)||(only&&!p.equipped)||!normalize(p.name+' '+p.notes).includes(normalize(query)))return '';
      const broken=p.state==='Quebrado',factor=broken?0:p.state==='Avariado'?0.5:1;
      const button=(op,label,disabled=false)=>`<button type="button" data-bag="${op}" data-index="${i}" ${disabled||s.itemDraft?'disabled':''}>${label}</button>`;
      const info=rules.gunInfo(p);
      const damaged=items.map((a,j)=>[j,esc(a.name)+' · '+a.state]).filter(([j])=>i!==j&&['Avariado','Quebrado'].includes(items[j].state));
      const ammo=items.map((a,j)=>[j,a]).filter(([,a])=>a.kind==='Munição'&&a.caliber===p.caliber);
      const modifiers=[['rd','RD'],['rdm','RDM'],['ref','REF'],['block','Bloqueio'],['slots','Espaços']].filter(([k])=>p[k]).map(([k,name])=>name+' +'+p[k]);
      return `<div class="skill"><strong>${esc(p.name)} × ${p.qty}</strong> ${p.equipped?'<small class="unlocked">Equipado</small>':''}
        <p>${esc(p.kind)} · ${esc(p.state)} · ${money(p.price)}/un.</p>
        <p>Peso ${p.weight} · Espaços ${p.spaces} por unidade${p.kind==='Armadura'&&p.equipped?' (vestida, sem ocupar espaço)':''}</p>
        ${modifiers.length?`<p>Base · ${modifiers.join(' · ')}</p>`:''}
        ${p.threshold?`<p>Limiar de quebra ${p.threshold}</p>`:''}
        ${p.kind==='Kit'?`<p>${p.charges} cargas</p>`:''}
        ${p.kind==='Munição'?`<p>Calibre ${p.caliber}</p>`:''}
        ${p.kind===gun?`<p>Categoria ${info.category} · Calibre ${p.caliber} · ${p.loaded}/${p.mag} disparos</p>
          <p>Dano ${info.damage*factor} · Adjacente ${2*info.damage*factor} · ${info.range} m ou ${info.range*2} m com Revés</p>
          ${ammo.length?`<select aria-label="Munição para recarga" id="ammo${i}">${options(ammo.map(([j,a])=>[j,esc(a.name)+' × '+a.qty]),ammo[0][0])}</select>`:'<p>Sem munição de reserva compatível.</p>'}
          ${button('reload','Recarregar · 1 ação',broken||!ammo.length||p.loaded===p.mag)}
          ${button('use','Só descontar munição',broken||!p.equipped||!p.loaded)}`:''}
        ${weapons.includes(p.kind)&&p.kind!==gun?`<p>Dano · (${p.damage} + ${p.kind==='Corpo a corpo'?'maior dado de perícia':'margem de acerto'}) × ${factor}</p>`:''}
        ${weapons.includes(p.kind)&&p.equipped?button('attack','Atacar com esta arma',broken):''}
        ${I.kitType(p)==='medical'?button('heal','Recuperar 6 + 1d4 PV',broken)+(C.has(s,'Envenenado')?button('antidote','Tratar veneno',broken):''):''}
        ${I.kitType(p)==='repair'&&damaged.length?`<label>Reparar<select id="repair${i}">${options(damaged,damaged[0][0])}</select></label>${button('repair','Restaurar integridade',broken)}`:''}
        <p>${esc(p.notes)}</p>
        <div class="dice">
          ${['Kit','Consumível'].includes(p.kind)?button('use',p.kind==='Kit'?'Só descontar carga':'Usar 1',broken):p.kind==='Munição'?'':button('equip',p.equipped?'Guardar':'Equipar',broken&&!p.equipped)}
          ${p.threshold&&!broken?button('impact','Registrar impacto'):''}
          ${button('edit','Editar',!!s.itemDraft)}
          ${button('remove','Remover',!!s.itemDraft)}
        </div></div>`;
    }).join('')||'<p>Nenhum item encontrado.</p>';
  }
  function bind(){
    const s=get(),form=$('#itemForm');
    draw();
    $('#bagSearch').oninput=e=>{query=e.target.value;draw()};
    $('#category').onchange=e=>{category=e.target.value;draw()};
    $('#equippedOnly').onchange=e=>{only=e.target.checked;draw()};
    function finish(msg){
      notice=msg;
      changed();
    }
    $('#cash').onsubmit=e=>{
      e.preventDefault();
      if(locked())return;
      const f=new FormData(e.target),value=Math.round(Number(f.get('amount'))*100);
      if(!Number.isSafeInteger(value)||value<0)return;
      if(!confirm(`${f.get('action')||'Definir saldo'} · ${money(value)}?`))return;
      try{
        if(s.money==null)s.money=value;
        else I.money(s,f.get('action')==='Gastar'?-value:value);
        finish('Saldo atualizado · '+money(s.money));
      }catch(err){alert(err.message)}
    };
    if(form){
      const {item,index}=s.itemDraft;
      function hint(){
        $('#itemCost').textContent='Total · '+money(item.qty*item.price);
        if($('#gunHint')){
          const g=rules.gunInfo(item);
          $('#gunHint').textContent=`Categoria ${g.category} · Capacidades ${g.magazines.join(', ')} · Dano ${g.damage}`;
        }
      }
      hint();
      form.oninput=e=>{
        if(locked())return;
        const el=e.target,k=el.name;
        if(!k)return;
        if(k==='kind'){
          Object.assign(item,{grade:'',damage:0,charges:0,loaded:0,rd:0,rdm:0,ref:0,slots:0,block:0,escape:0,kind:el.value});
          changed();return;
        }
        item[k]=k==='buy'?el.checked:k==='price'?Math.round(Number(el.value)*100):el.type==='number'?Number(el.value):el.value;
        changed(false);hint();
      };
      form.onsubmit=e=>{
        e.preventDefault();
        if(locked()||!s.itemDraft)return;
        const buy=index<0&&item.buy;
        if(buy&&!confirm('Descontar '+money(item.qty*item.price)+' da carteira?'))return;
        try{
          I.put(s,item,index,buy);
          delete s.itemDraft;
          query=category='';only=false;
          finish(item.name+' · salvo');
        }catch(err){alert(err.message)}
      };
    }

    $('main').onclick=e=>{
      const b=e.target.closest('[data-bag]');
      if(!b||b.disabled||locked()||!b.isConnected)return;
      const op=b.dataset.bag,i=Number(b.dataset.index),p=s.items?.[i];
      try{
        if(op==='new'||op==='edit'){
          const choice=op==='new'?I.presets[+$('#template').value]:p;
          s.itemDraft={index:p?i:-1,item:{...I.defaults,...choice,name:!p&&$('#template').value==='0'?'':choice.name,buy:false}};
          changed();$('#itemEditor').scrollIntoView({block:'start'});return;
        }
        if(op==='cancel'&&confirm('Descartar alterações deste item?')){
          delete s.itemDraft;finish('Rascunho descartado.');
        }
        if(op==='equip'){
          const copy=structuredClone(s);
          I.equip(copy,i);
          const a=rules.stats(s),d=rules.stats(copy);
          const msg=`${p.equipped?'Guardar':'Equipar'} ${p.name}?\nRD ${a.rd} → ${d.rd} · RDM ${a.rdm} → ${d.rdm}\nREF ${a.ref??'—'} → ${d.ref??'—'} · Espaços ${d.bag.spaces}/${d.bag.slots}\n${d.bag.warnings.join('\n')}`;
          if(confirm(msg)){s.items=copy.items;finish('Equipamentos atualizados.')}
        }
        if(op==='impact'){
          const value=prompt('Dano bruto recebido por '+p.name+' · limiar '+p.threshold);
          if(value==null)return;
          const next=I.impact(p,Number(value.replace(',','.')));
          if(next===p.state)return alert('A integridade não mudou.');
          if(confirm(p.name+' · '+p.state+' → '+next+'?')){
            p.state=next;
            finish(p.name+' · '+next);
          }
        }
        if(op==='attack')return attack(p);
        if(['heal','antidote','repair'].includes(op)){
          if(!confirm(b.textContent+' e gastar 1 carga de '+p.name+'?'))return;
          finish(I.treat(s,i,op,Number($('#repair'+i)?.value)));
        }
        if(op==='reload'){
          if(!C.info(s).left)throw Error('Sem ação para recarregar neste turno.');

          const count=I.reload(s,i,+$('#ammo'+i).value);
          C.act(s,'action');finish('Recarga de '+count+' disparos · 1 ação gasta.');
        }
        if(op==='use'&&confirm(p.kind===gun?'Descontar um disparo?':'Consumir uma unidade ou carga?')){
          I.use(s,i);finish('Uso registrado · '+p.name);
        }
        if(op==='remove'&&confirm(`Retirar ${p.name} × ${p.qty} sem reembolso?`)){
          s.items.splice(i,1);finish('Item removido.');
        }
      }catch(err){alert(err.message)}
    };
  }
  return {html,bind};
}
