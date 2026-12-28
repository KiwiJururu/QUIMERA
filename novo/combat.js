// Novo Quimera, pp. 36–39. Nunca consulta o marcador privado de iniciativa.
function combatRules(R){
  const effects={
    'Caído':'Meio deslocamento e Revés ao atacar. Contra você, Trunfo corpo a corpo e Revés à distância. Levantar custa 1 ação.',
    'Agarrado':'Sem deslocamento. Revés ao atacar outro alvo. Para escapar, 1 ação e disputa de FOR ou DES, +2 CD por falha na rodada.',
    'Imobilizado':'Deslocamento 0; não pode Esquivar; ataca com Revés e ataques contra você têm Trunfo. Remoção: escapar (teste contra CD) ou destruir o vínculo.',
    'Atordoado':'Perde ações e reações, não se move e ataques contra você têm Trunfo. Remoção: duração ou ajuda de aliado (1 ação; perde 1 ação depois).',
    'Paralisado':'Totalmente imóvel. Ataques adjacentes acertam automaticamente e maximizam o dado de dano. Remoção: duração ou teste de CON ou ESP no fim do turno.',
    'Cego':'Falha em testes visuais; ataca com Revés; antes de Esquivar, usa Audição com Revés (+4 CD). Remoção: duração, limpar os olhos (1 ação) ou cura.',
    'Surdo':'Falha auditiva. Revés em iniciativa ou percepção no caos. Tratamento médico ou duração.',
    'Surpreso':'Sem ações e reações até o fim da primeira rodada.',
    'Exausto':'Não gasta PD para forçar testes ou habilidades extras; sofre Revés em testes físicos prolongados. Remoção: Descanso Precário (Tomar um Ar) ou Decente.',
    'Sangrando':'No início de cada turno, perde 2 PV (ou o valor da fonte), ignorando RD. Remoção: 1 ação para estancar (CON + Cuidados) ou cura.',
    'Em Chamas':'2 de dano Ígneo no início do turno. Apague com água ou gaste 1 ação.',
    'Envenenado':'Revés físico e ao atacar. Aplique a toxina no início do turno. Antídoto, CON ou kit médico.',
    'Amedrontado':'Revés enquanto vir a fonte. Não se aproxime. Quebre a linha de visão ou teste ESP ao fim do turno.',
    'Confuso':'Sem reações e no máximo 1 Perícia Livre por teste. Remoção: duração ou teste de INT ou ESP no fim do turno.',
    'Desmoralizado':'Contra a fonte, Revés e 1 Regresso. Teste ESP no fim do turno, Sucesso Brilhante ou fim da luta.',
    'Furioso':'Só foca no provocador; agir contra outro alvo impõe Revés e 2 Regressos. Remoção: nocautear o provocador, duração ou teste de ESP com Revés.',
    'Desestabilizado':'+2 de dano recebido. Revés em equilíbrio ou sustentação. Termina ao fim do próximo turno.',
    'Sem Gravidade':'Deslocamento 0 (move-se empurrando superfícies) e ataca corpo a corpo com Revés. Remoção: fim do efeito ou ancorar-se (1 ação + teste de FOR).',
    'Suprimido':'Fluxo de Chi bloqueado (sem poderes, Espiral ou Sintonização). Remoção: duração, sair da área ou teste de ESP no fim do turno.',
    'Transe':'Hipnotizado por alvo ou objeto; não realiza ações próprias. Remoção: sofrer dano, ajuda de aliado (1 ação) ou teste de ESP ou PER.',
    'Amaldiçoado':'Energia parasitária impõe fardo contínuo (dreno de PS, Revés ou bloqueio de cura). Remoção: quebra da maldição, exorcismo ou teste oposto de ESP.',
    'Drenado':'Sem recuperação de PD ou PS na cena. Meio deslocamento e gasto de PD dobrado. Descanso decente ou transferência.',
    'Possuído':'Entidade controla seu corpo; gaste 1 PD no início do turno para disputar o controle por 1 rodada. Remoção: exorcismo, zerar PS da entidade ou fim do pacto.',
    'Ego Diluído':'Mente fundida ao espírito em Sintonização Plena: age por impulsos e sofre Revés em INT. Remoção: encerrar Sintonização e usar Meditar em Descanso Decente.',
    'Marcado':'Rastreável através de paredes. Ignora cobertura parcial. Inimigos têm Trunfo à distância. Purificação, destruir foco ou água corrente com sal.',
    'Transbordando':'+1 Progresso no próximo poder e depois 1d4 de dano direto em PV e PS. Dissipe com 1 ação sem atacar.'
  };
  const fresh=()=>({spent:0,attacks:0,reactions:0,guard:false,aim:false,conditions:[]});
  const read=s=>s.combat||fresh();
  const has=(s,name)=>read(s).conditions.some(x=>x.name===name);
  function condition(s,name,duration,note='',remove=false){
    if(!Object.hasOwn(effects,name)||!Number.isInteger(duration)||duration<0||duration>999)throw Error('Confira a condição e a duração.');
    const c=s.combat??fresh();
    c.conditions=c.conditions.filter(x=>x.name!==name);
    if(!remove){
      c.conditions.push({name,duration,note:note.trim().slice(0,160)});
      if(s.chi&&['Atordoado','Suprimido','Confuso','Paralisado','Caído'].includes(name))s.chiPending=true;
    }
    s.combat=c;
  }
  function info(s){
    const c=read(s),d=R.stats(s);
    const blocked=has(s,'Atordoado')||has(s,'Surpreso');
    const reflex=d.state.ps!=null&&d.state.ps<=2?s.reflex:0;
    const cost=(Number(c.reactions>0||reflex===4&&d.state.ps<=1)+Number(d.state.pd!=null&&d.state.pd<=2))*(has(s,'Drenado')?2:1);
    return {...c,left:d.actions?Math.max(0,d.actions+(c.extraActions||0)-c.spent):0,cost,canReact:!blocked&&!has(s,'Confuso')&&(d.current.pd>=cost||d.hot&&d.current.pv>=cost)};
  }
  function act(s,op,preferPV=false){
    const c=structuredClone(read(s)),d=info(s);
    if(op==='turn'){
      if(s.chi&&s.chiPending)throw Error('Resolva a quebra de concentração na aba Poderes antes de renovar o turno.');
      if(s.chi){
        if(c.chiFocused)c.chiHeld=true;
        else {s.chi=0;delete s.chiPending;c.chiHeld=false}
        c.chiFocused=false;
      }
      c.spent=0;c.attacks=0;c.guard=false;c.aim=false;c.extraActions=0;c.moveBoost=0;
    }else if(op==='round'){
      c.reactions=0;
      c.conditions=c.conditions.filter(x=>x.name!=='Surpreso'&&(!x.duration||--x.duration>0));
    }else if(op==='react'){
      if(!d.canReact)throw Error('Sem reação disponível.');
      if(d.cost)payPD(s,d.cost,true,preferPV);
      c.reactions++;
    }else if(op==='open')c.guard=false;
    else if(op==='restore')c.spent=Math.max(0,c.spent-1);
    else{
      if(!d.left)throw Error('Sem ações disponíveis.');
      if(!['action','aim','guard','melee','ranged'].includes(op))throw Error('Ação inválida.');
      c.spent++;
      if(op==='aim')c.aim=true;
      if(op==='guard')c.guard=true;
      if(op==='melee'||op==='ranged')c.attacks++;
      if(op==='ranged')c.aim=false;
    }
    s.combat=c;
  }
  function pdCost(s,n){
    return n*(has(s,'Drenado')?2:1);
  }
  function payPD(s,amount,alreadyAdjusted=false,preferPV=false){
    const cost=alreadyAdjusted?amount:pdCost(s,amount),d=R.stats(s);
    if(!Number.isSafeInteger(cost)||cost<0)throw Error('Custo inválido.');
    if(!cost)return {cost:0,key:'pd'};
    const key=preferPV&&d.hot?'pv':'pd';
    if(d.current[key]==null||d.current[key]<cost)
      throw Error(key.toUpperCase()+' insuficientes.');
    R.adjust(s,key,d.current[key]-cost);
    return {cost,key};
  }
  function extra(s,op,amount=1,preferPV=false){
    const d=R.stats(s),c=structuredClone(read(s));
    if(has(s,'Exausto')||!d.actions||['partial','enhance'].includes(op)&&d.state.pv!=null&&d.state.pv<=1)
      throw Error('Seu estado impede habilidades extras de PD.');
    const apathy=s.reflex===4&&d.state.ps!=null&&d.state.ps<=2;
    let price;
    if(op==='again'){
      if((c.extraActions||0)>=2||apathy||d.state.pd!=null&&d.state.pd<=2)
        throw Error('Mais uma Vez indisponível.');
      c.extraActions=(c.extraActions||0)+1;
      price=2;
    }else if(op==='move'){
      if((c.moveBoost||0)>=4||d.state.pd!=null&&d.state.pd<=1||!d.movement)
        throw Error('Movimentar no Limite indisponível.');
      c.moveBoost=(c.moveBoost||0)+1;
      price=c.moveBoost;
    }else if(op==='enhance'){
      if(![1,2,3].includes(amount)||d.state.pd!=null&&d.state.pd<=1)throw Error('Aprimoramento indisponível.');
      price=[0,1,3,6][amount];
    }else if(op==='deny')price=5;
    else if(op==='partial'){
      if(apathy||![1,2,3,4,5].includes(amount))throw Error('Forçar sucesso indisponível.');
      price=Math.max(1,amount-(s.char.origin==='Humano'?1:0));
    }else throw Error('Habilidade inválida.');
    const paid=payPD(s,price,false,preferPV);
    s.combat=c;
    return paid;
  }
  function award(s,amount){
    if(!Number.isSafeInteger(amount)||amount<=0)throw Error('Informe uma quantidade positiva de PA.');
    const before=s.char.pa,after=Math.min(before+amount,R.stats(s).paLimit);
    if(before>after)throw Error('Saldo acima do teto. Confira a ficha.');
    return {before,after,excess:amount-(after-before)};
  }
  const weaponMode=item=>item?.kind==='Corpo a corpo'?'melee':
    ['Arco ou arremesso','Arma de fogo'].includes(item?.kind)?'ranged':null;
  function attackPlan(s,mode,item,range='normal',support=false,moving=false){
    if(!['melee','ranged'].includes(mode)||!info(s).left)throw Error('Sem ação para atacar.');
    if(!item)return {edge:0,cost:0};
    if(!s.items?.includes(item)||!item.equipped||item.state==='Quebrado'||weaponMode(item)!==mode)
      throw Error('Confira a arma equipada.');
    const factor=item.state==='Avariado'?0.5:1;
    if(item.kind!=='Arma de fogo')return {edge:0,cost:0,factor};
    if(!Number.isSafeInteger(item.loaded)||item.loaded<1)throw Error('Sem munição. Recarregue no inventário.');
    const d=R.stats(s),gun=R.gunInfo(item,d.a,s.char.size);
    const aimRequired=item.barrel>1&&Math.max(d.a.DES,d.a.PER)<4*(item.barrel-1);
    if(aimRequired&&!read(s).aim)throw Error('Use Mirar antes de disparar com este cano.');
    const unstable=gun.heavy&&!support;
    const cost=unstable?(has(s,'Drenado')?2:1):0;
    if(cost&&(d.current.pd==null||cost>d.current.pd))throw Error('PD insuficiente para disparar sem apoio.');
    return {edge:-Number(range==='long')-Number(unstable)-Number(aimRequired&&moving),cost,factor,gun,adjacent:range==='near'};
  }
  function strike(s,mode,item,roll,range,support,moving){
    const p=attackPlan(s,mode,item,range,support,moving);
    let text='',amount=null;
    if(item&&!roll)text=' · '+item.name+' · acerto e dano resolvidos na mesa';
    if(item&&roll){
      const miss=roll.result==='Falha'||roll.result==='Desastre';
      const pending=roll.result==='Decisão do mestre';
      const extra=mode==='melee'?Math.max(0,...(roll.keptValues||roll.values)):roll.margin;
      const base=p.gun?p.gun.damage*(p.adjacent?2:1):item.damage;
      const raw=p.gun?base:extra==null?null:base+Math.max(0,extra);
      text=' · '+item.name+' · ';
      if(miss)text+='Falhou, sem dano';
      else if(pending)text+='Confirme o acerto com o mestre';
      else if(raw==null)text+='Dano se acertar = ('+base+' + margem sobre REF) × '+p.factor;
      else{
        amount=raw*p.factor;
        text+=(roll.margin==null?'Se acertar, dano bruto ':'Dano bruto ')+amount+
          ' ('+(p.gun?p.gun.damage+(p.adjacent?' × 2':''):base+' + '+Math.max(0,extra))+(p.factor===0.5?' pela metade':'')+')';
      }
    }
    act(s,mode);
    if(p.gun){
      item.loaded--;
      if(p.cost)R.adjust(s,'pd',R.stats(s).current.pd-p.cost);
      text+=' · Balístico · '+item.loaded+'/'+item.mag+' disparos'+(p.cost?' · −'+p.cost+' PD':'');
    }
    return {amount,text};
  }
  const aspects=['Comum','Contundente','Cortante','Perfurante','Balístico','Ígneo','Elétrico','Químico','Criogênico','Espiritual','Sacro','Profano'];
  function hit(s,type,amount,resistance,aspect='Comum',bright=false,protectedArmor=false){
    if(type!=='physical')aspect='Comum';
    const d=R.stats(s),magic=['Espiritual','Sacro','Profano'].includes(aspect);
    if(!aspects.includes(aspect)||!Number.isSafeInteger(amount)||amount<1)throw Error('Confira o aspecto e o dano.');
    const bonus=aspect==='Cortante'&&(bright||d.rd===0)?2:0;
    const ignore=aspect==='Perfurante'?(bright?2:1):aspect==='Balístico'&&!protectedArmor?1:0;
    const result=R.damage({...d,rd:magic?d.rdm:Math.max(0,d.rd-ignore)},type,amount+bonus,resistance);
    const active=!['Imune','Absorção'].includes(resistance);
    const burn=active&&bright&&aspect==='Ígneo'&&!has(s,'Em Chamas');
    const cleanse=active&&bright&&aspect==='Sacro'&&has(s,'Possuído');
    const hint={
      'Contundente':'Metade do limiar de armaduras e escudos neste impacto.',
      'Elétrico':'Confira metal, eletrônicos, implantes e bloqueio de reações.',
      'Químico':'Confira corrosão, veneno e teste de CON.',
      'Criogênico':result.loss>0?'Reduza 1,5 m até o fim do próximo turno.':'',
      'Profano':bright?'Revés no próximo teste do alvo.':'',
      'Espiritual':'Use Fraco para espírito desprotegido.',
      'Sacro':'Use Fraco contra maldições ou pactos profanos.'
    }[aspect];
    const note=[magic?'RDM em PV':'',bonus?'+2 cortante':'',burn?'Aplicar Em Chamas':'',cleanse?'Remover Possuído':'',active&&hint].filter(Boolean).join(' · ');
    return {...result,burn,cleanse,note};
  }
  function applyHit(s,h,value=h.after){
    if(h.before!==value)R.adjust(s,h.key,value);
    if(s.chi&&value<h.before)s.chiPending=true;
    if(h.burn)condition(s,'Em Chamas',0);
    if(h.cleanse)condition(s,'Possuído',0,'',true);
  }
  return {payPD,pdCost,extra,weaponMode,attackPlan,strike,aspects,hit,applyHit,effects,condition,info,act,award,has,read};
}
if(typeof module!=='undefined')module.exports=combatRules;
