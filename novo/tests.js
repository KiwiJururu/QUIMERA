// As tabelas detalhadas das páginas 16 e 17 prevalecem sobre o índice.
const NovoTests = (() => {
  const families = ['Físicas','Mentais','Combate'];
  const catalog = [
    ['Fortitude','CON','Resistência, fôlego, venenos e estabilização'],
    ['Movimento','DES','Corrida, escalada, natação e fuga'],
    ['Postura','CON','Equilíbrio e firmeza sob pressão'],
    ['Agilidade','DES','Acrobacia, furtividade e mudanças de direção'],
    ['Potência','FOR','Empurrar, erguer e quebrar'],
    ['Visão','PER','Foco e detalhes à distância'],
    ['Audição','PER','Distinguir sons e localizar no escuro'],
    ['Intimidação','CON','Coagir pelo porte físico'],
    ['Investigação','INT','Vestígios, perícia forense e dedução'],
    ['Ocultismo','INT','Rituais, entidades, selos e maldições'],
    ['Astúcia','INT','Improviso, mentira e disfarce'],
    ['Atração','CAR','Charme e primeira impressão'],
    ['Observação','PER','Comportamento, sinais sutis e emboscadas'],
    ['Ciências','INT','Conhecimento acadêmico e tecnologia'],
    ['Cuidados','INT','Socorro, estabilização e reparos'],
    ['Pilotar','DES','Veículos e máquinas'],
    ['Sobrevivência','INT','Rastreamento, abrigo e orientação'],
    ['Persuasão','CAR','Convencer e negociar'],
    ['Inspiração','CAR','Liderar e aliviar Pressão'],
    ['Presença','ESP','Energia espiritual e aura'],
    ['Compostura','ESP','Controle emocional e resistência à Insanidade'],
    ['Linguagens','INT','Idiomas, cifras e símbolos'],
    ['Técnica','DES','Armas brancas e artes marciais','INT'],
    ['Briga','FOR','Combate desarmado e agarrões','CON'],
    ['Contra-Guarda','FOR','Desviar golpes com armas ou objetos','DES'],
    ['Evasão','PER','Antecipar golpes e esquivar','DES'],
    ['Precisão','DES','Armas de fogo, arcos e arremessos','PER'],
    ['Liberação','ESP','Canalizar Chi e poderes','CON']
  ].map(([name,primary,hint,secondary],i)=>({name,primary,hint,secondary,family:families[i<8?0:i<22?1:2]}));
  const level=(s,name)=>s.skills?.[name]?.length||0;
  const cost=n=>[2,3,5,7,9][n];
  const balance=(s,pool)=>pool==='creation'?s.creation.extra:s.char.pa;
  function train(s,skill,pool,refund=false){
    const n=level(s,skill.name);
    const last=s.skills?.[skill.name]?.[n-1];
    if(refund)pool=last?.pool;
    if(!['creation','live'].includes(pool))throw Error('Sem compra registrada.');
    if(pool==='creation'&&s.creation.closed)throw Error('Reabra a criação para corrigir compras e reembolsos de criação.');
    const price=refund?last.amount:cost(n);
    if(price!==cost(refund?n-1:n)||!price)throw Error('Treinamento inválido.');
    const total=balance(s,pool)+(refund?price:-price);
    if(!Number.isSafeInteger(total)||total<0)throw Error('PA insuficiente ou saldo inválido nessa reserva.');
    if(refund&&pool==='live'&&total>6+2*s.char.level)throw Error('Use PA antes de receber o reembolso para não ultrapassar o teto.');
    if(!s.skills)s.skills={};
    if(!s.skills[skill.name])s.skills[skill.name]=[];
    if(refund)s.skills[skill.name].pop();
    else s.skills[skill.name].push({amount:price,pool});
    if(pool==='creation')s.creation.extra=total;
    else s.char.pa=total;
  }
  const faces=[0,4,6,8,10,12];
  function dice(n){
    const out=[];
    while(n>0){out.push(faces[Math.min(n,5)]);n-=5}
    return out;
  }
  function plan(s,d,config){
    const selected=config.selected;
    if(selected.length>2||new Set(selected.map(x=>x.name)).size!==selected.length)
      throw Error('Escolha até duas perícias diferentes.');
    const conditions=d.conditions||[];
    if(conditions.includes('Confuso')&&selected.length>1)throw Error('Confuso permite só uma perícia.');
    const attacking=['melee','ranged'].includes(config.attack);
    const penalty=attacking?(s.combat?.attacks||0):0;
    const bonus=[];
    let regress=0,enhancement=0;
    for(const pick of selected){
      const skill=catalog.find(x=>x.name===pick.name);
      const trained=level(s,pick.name);
      if(!skill||!trained)throw Error('Escolha uma perícia treinada.');
      const key=pick.secondary?skill.secondary:skill.primary;
      const mastery=Math.floor(Math.max(0,d.a[key]||0)/4);
      const physical=skill.family==='Físicas'&&d.state.pv!=null&&d.state.pv<=2;
      let effective=trained+Math.max(0,Math.min(4,mastery)-(pick.secondary?1:0))+pick.shift-Number(physical)-(pick===selected[config.target||0]?penalty:0);
      if(pick===selected[0]&&[1,2,3].includes(config.enhance)){
        enhancement=Math.min(config.enhance,Math.max(0,5-effective));
        effective+=enhancement;
      }
      bonus.push(...dice(effective));
      regress+=Math.max(0,-effective);
    }
    if(!selected.length){
      regress=Math.max(0,penalty-config.shift);
      bonus.push(...dice(config.shift-penalty));
    }
    const main=[20,12,10,8,6,4][Math.min(5,regress)];
    const loadPenalty=selected.some(x=>d.bag?.load===2
      ?catalog.find(skill=>skill.name===x.name)?.family==='Físicas'
      :d.bag?.load===1&&['Agilidade','Movimento'].includes(x.name));
    const aim=config.attack==='ranged'&&s.combat?.aim;
    const physicalTest=selected.some(p=>catalog.find(x=>x.name===p.name)?.family==='Físicas');
    const setbacks=Number(loadPenalty)+Number(config.attr==='INT'&&conditions.includes('Ego Diluído'))
      +Number((attacking||physicalTest)&&conditions.includes('Envenenado'))
      +Number(config.attack==='melee'&&conditions.includes('Sem Gravidade'))
      +(attacking?conditions.filter(x=>['Caído','Imobilizado','Cego'].includes(x)).length:0);
    const edge=Math.max(-2,Math.min(2,config.edge+(attacking?config.weaponEdge||0:0)+Number(!!aim)-setbacks));
    const pressure=[0,4,6,8][Math.max(0,Math.min(3,Math.trunc(s.pressure||0)))];
    return {main,edge,loadPenalty,bonus,pressure,enhancement,attribute:d.a[config.attr]??0};

  }
  // Um único resolvedor para resultados físicos e digitais. A primeira
  // sequência contém os dados principais, depois bônus e por fim Pressão.
  function diceSpec(plan){
    return [
      ...Array.from({length:1+Math.abs(plan.edge)},(_,i)=>({faces:plan.main,label:'Principal '+(i+1)})),
      ...plan.bonus.map((faces,i)=>({faces,label:'Bônus '+(i+1)})),
      ...(plan.pressure?[{faces:plan.pressure,label:'Pressão'}]:[])
    ];
  }
  function formula(plan,attr='Atributo'){
    const edge=plan.edge<0?' (menor)':plan.edge>0?' (maior)':'';
    return (1+Math.abs(plan.edge))+'d'+plan.main+edge+' + '+attr+' ('+plan.attribute+')'+plan.bonus.map(n=>' + d'+n).join('')+
      (plan.pressure?' · Pressão d'+plan.pressure:'');
  }
  function physicalFields(plan){
    return diceSpec(plan).map(x=>`<label>${x.label} · d${x.faces}<input data-physical-die type="number" min="1" max="${x.faces}" step="1" inputmode="numeric" placeholder="1–${x.faces}"></label>`).join('');
  }
  function resolve(plan,cd,alucinado,results){
    const spec=diceSpec(plan);
    if(!Array.isArray(results)||results.length!==spec.length||
      results.some((n,i)=>!Number.isSafeInteger(n)||n<1||n>spec[i].faces))
      throw Error('Informe todos os resultados físicos dentro do intervalo de cada dado.');
    const count=1+Math.abs(plan.edge);
    const all=results.slice(0,count);
    const chosen=plan.edge<0?Math.min(...all):Math.max(...all);
    const values=results.slice(count,count+plan.bonus.length);
    const pressure=plan.pressure?results[results.length-1]:0;
    const keptMain=chosen>=pressure?chosen:0,keptValues=values.filter(n=>n>=pressure);
    const total=keptMain+plan.attribute+keptValues.reduce((a,b)=>a+b,0)+(plan.support||0);
    const margin=cd==null?null:total-cd;
    const critical=chosen===20||margin>=10;
    const disaster=(plan.main===20&&chosen<=(alucinado?3:1))||margin<=-10;
    const result=critical&&disaster?'Decisão do mestre':disaster?'Desastre':critical?'Sucesso Brilhante':
      margin==null?'':margin>=0?'Sucesso':'Falha';
    return {all,chosen,values,total,result,margin,pressure,keptMain,keptValues};
  }
  function roll(plan,cd,alucinado,random=Math.random){
    return resolve(plan,cd,alucinado,diceSpec(plan).map(x=>1+Math.floor(random()*x.faces)));
  }
  function teamwork(helpers,paranoid=false){
    if(!Array.isArray(helpers)||helpers.length>20)throw Error('Máximo de 20 ajudantes por teste.');
    let help=0,hate=0;
    for(const h of helpers){
      if(!Number.isInteger(h.die)||h.die<1||h.die>20||!Number.isSafeInteger(h.bond)||h.bond<0||h.bond>999||!Number.isSafeInteger(h.hate)||h.hate<0||h.hate>999)
        throw Error('Informe d20 de 1 a 20 e valores inteiros de Laço.');
      if(!paranoid&&h.die>=11)help+=1+h.bond;
      hate+=h.hate;
    }
    return {help,hate,net:help-hate};
  }
  function opposed(total,other,defending){
    if(!Number.isSafeInteger(total)||!Number.isSafeInteger(other))throw Error('Informe totais inteiros.');
    return total>other||total===other&&defending?'Venceu':'Adversário venceu';
  }
  const pressureText=r=>r.pressure?' · Pressão '+r.pressure+' · dados válidos ['+[r.keptMain,...r.keptValues].filter(Boolean).join(', ')+']':'';
  return {diceSpec,formula,physicalFields,resolve,teamwork,opposed,pressureText,catalog,level,cost,balance,train,dice,plan,roll};
})();
if(typeof module!=='undefined')module.exports=NovoTests;

