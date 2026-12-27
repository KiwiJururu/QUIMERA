// Novo Quimera, pp. 36–39. Nunca consulta o marcador privado de iniciativa.
function combatRules(R){
  const effects={
    'Caído':'Meio deslocamento e Revés ao atacar. Contra você, Trunfo corpo a corpo e Revés à distância. Levantar custa 1 ação.',
    'Agarrado':'Sem deslocamento. Revés ao atacar outro alvo. Para escapar, 1 ação e disputa de FOR ou DES, +2 CD por falha na rodada.',
    'Imobilizado':'Sem movimento nem esquiva. Revés ao atacar. Ataques contra você têm Trunfo. Escape ou destrua o vínculo.',
    'Atordoado':'Sem ações, reações e movimento. Ataques contra você têm Trunfo. Um aliado pode ajudar.',
    'Paralisado':'Imóvel. Ataques adjacentes acertam e maximizam o dano. Teste CON ou ESP ao fim do turno.',
    'Cego':'Falha visual e Revés ao atacar. Antes de esquivar, teste Audição com Revés e +4 CD. Limpar os olhos custa 1 ação.',
    'Surdo':'Falha auditiva. Revés em iniciativa ou percepção no caos. Tratamento médico ou duração.',
    'Surpreso':'Sem ações e reações até o fim da primeira rodada.',
    'Exausto':'Sem PD para forçar testes ou habilidades extras. Revés em esforço prolongado. Requer descanso.',
    'Sangrando':'No início do turno, perca 2 PV ou o valor da fonte, sem RD. Estancar custa 1 ação e CON + Cuidados.',
    'Em Chamas':'2 de dano Ígneo no início do turno. Apague com água ou gaste 1 ação.',
    'Envenenado':'Revés físico e ao atacar. Aplique a toxina no início do turno. Antídoto, CON ou kit médico.',
    'Amedrontado':'Revés enquanto vir a fonte. Não se aproxime. Quebre a linha de visão ou teste ESP ao fim do turno.',
    'Confuso':'Sem reações. Use no máximo uma perícia. Teste INT ou ESP ao fim do turno.',
    'Desmoralizado':'Contra a fonte, Revés e 1 Regresso. Teste ESP no fim do turno, Sucesso Brilhante ou fim da luta.',
    'Furioso':'Contra outro alvo, Revés e 2 Regressos. Nocauteie o provocador ou teste ESP com Revés.',
    'Desestabilizado':'+2 de dano recebido. Revés em equilíbrio ou sustentação. Termina ao fim do próximo turno.',
    'Sem Gravidade':'Sem movimento normal. Use superfícies. Revés corpo a corpo. Ancorar exige 1 ação e FOR.',
    'Suprimido':'Sem Chi, poderes espirituais, Espiral ou Sintonização. Saia da área ou teste ESP ao fim do turno.',
    'Transe':'Sem ações próprias. Dano, ajuda de aliado ou teste de ESP ou PER encerram o transe.',
    'Amaldiçoado':'Registre o fardo da maldição. Remova com exorcismo, quebra da maldição ou disputa de ESP.',
    'Drenado':'Sem recuperação de PD ou PS na cena. Meio deslocamento e gasto de PD dobrado. Descanso decente ou transferência.',
    'Possuído':'A entidade controla o corpo. Gaste 1 PD para disputar um turno. Exorcismo, zerar PS da entidade ou fim do pacto.',
    'Ego Diluído':'Revés em INT. Encerre a Sintonização e medite em descanso decente.',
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
    if(!remove)c.conditions.push({name,duration,note:note.trim().slice(0,160)});
    s.combat=c;
  }
  function info(s){
    const c=read(s),d=R.stats(s);
    const blocked=has(s,'Atordoado')||has(s,'Surpreso');
    const cost=(Number(c.reactions>0)+Number(d.state.pd!=null&&d.state.pd<=2))*(has(s,'Drenado')?2:1);
    return {...c,left:Math.max(0,d.actions-c.spent),cost,canReact:!blocked&&!has(s,'Confuso')&&d.current.pd>=cost};
  }
  function act(s,op){
    const c=structuredClone(read(s)),d=info(s);
    if(op==='turn'){
      c.spent=0;c.attacks=0;c.guard=false;c.aim=false;
    }else if(op==='round'){
      c.reactions=0;
      c.conditions=c.conditions.filter(x=>x.name!=='Surpreso'&&(!x.duration||--x.duration>0));
    }else if(op==='react'){
      if(!d.canReact)throw Error('Sem reação disponível.');
      if(d.cost)R.adjust(s,'pd',R.stats(s).current.pd-d.cost);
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
  function award(s,amount){
    if(!Number.isSafeInteger(amount)||amount<=0)throw Error('Informe uma quantidade positiva de PA.');
    const before=s.char.pa,after=Math.min(before+amount,R.stats(s).paLimit);
    if(before>after)throw Error('Saldo acima do teto. Confira a ficha.');
    return {before,after,excess:amount-(after-before)};
  }
  return {effects,condition,info,act,award,has,read};
}
if(typeof module!=='undefined')module.exports=combatRules;
