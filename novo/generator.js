// Gera exclusivamente rascunhos de personagens novos; não lê nem altera fichas existentes.
function novoGenerator(R,T){
  const profiles={
    'Combatente':{attrs:['FOR','CON','DES','PER','ESP'],skills:['Briga','Técnica','Contra-Guarda','Fortitude']},
    'Ágil':{attrs:['DES','PER','FOR','CON','INT'],skills:['Agilidade','Movimento','Evasão','Precisão']},
    'Investigador':{attrs:['INT','PER','DES','CAR','CON'],skills:['Investigação','Observação','Ciências','Astúcia']},
    'Social':{attrs:['CAR','INT','PER','ESP','CON'],skills:['Persuasão','Inspiração','Atração','Compostura']},
    'Místico':{attrs:['ESP','INT','PER','CON','DES'],skills:['Ocultismo','Presença','Liberação','Compostura']},
    'Resistente':{attrs:['CON','FOR','ESP','PER','DES'],skills:['Fortitude','Postura','Briga','Contra-Guarda']}
  };
  function generate(base,profile,np,points,random=Math.random){
    if(base.quimeraSystem!=='novo'||base.char.level!==1||Object.values(base.attrs).some(Boolean)||Object.keys(base.skills||{}).length)
      throw Error('O gerador exige um rascunho de criação vazio.');
    if(!Number.isInteger(np)||np<1||np>20)throw Error('NP deve ir de 1 a 20.');
    if(!Number.isInteger(points)||points<0||points>6+2*np)throw Error('PA de treinamento fora do limite.');
    if(profile==='Aleatório')profile=Object.keys(profiles)[Math.floor(random()*Object.keys(profiles).length)];
    if(profile!=='Em branco'&&!Object.hasOwn(profiles,profile))throw Error('Escolha um perfil válido.');
    const s=structuredClone(base);
    s.char.level=np;
    s.money=R.startingMoney(np);
    s.char.pa=points;
    if(profile==='Em branco')return s;
    const m=profiles[profile],keys=m.attrs.map(k=>k==='CON'&&'EXI' in s.attrs?'EXI':k==='ESP'&&'LIN' in s.attrs?'LIN':k);
    let d=R.stats(s);
    // Prioridade fixa, com distribuição por patamares e respeito ao limite inclusive racial.
    const order=[keys[0],keys[0],keys[1],keys[0],keys[2],keys[1],keys[3],keys[0],keys[4]];
    let step=0;
    while(d.left>0){
      const key=order[step++%order.length];
      if(d.a[key]>=d.limit)continue;
      s.attrs[key]++;
      d=R.stats(s);
    }
    for(let round=0;round<5;round++){
      for(const name of m.skills){
        const skill=T.catalog.find(x=>x.name===name),price=T.cost(T.level(s,name));
        const pool=price&&s.creation.extra>=price?'creation':'live';
        if(price&&T.balance(s,pool)>=price)T.train(s,skill,pool);
      }
    }
    return s;
  }
  return {profiles,generate};
}
if(typeof module!=='undefined')module.exports=novoGenerator;
