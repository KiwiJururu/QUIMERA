// Páginas 25–29. Cálculos puros para a prévia, pagamentos apenas na confirmação.
function powerRules(rules,tests){
  const bases={Menor:2,Padrão:3,Forte:5,Extremo:7,Devastador:10,Cataclísmico:12};
  const scales={Pessoal:1,Grupo:1.5,Amplo:2,Massivo:3,Colossal:4};
  const discounts={'Ativável':1,'Condição':2,'Recarga':2,'Custo pesado':2,'Restrição rígida':3};
  const band=s=>[4,7,12,17].filter(t=>s.char.level>=t).length;
  const list=s=>s.powers||[];
  const limit=s=>band(s)+2;
  const spiritual=s=>'ESP' in s.attrs;
  const potential=s=>s.advantages?.some(p=>p.id==='Anormal/Máximo Potencial');
  function count(n){
    if(!Number.isSafeInteger(n)||n<0||n>9999)throw Error('Use um inteiro de 0 a 9999.');
    return n;
  }
  function quote(s,p,index=-1){
    const old=list(s)[index];
    if(index!==-1&&!old)throw Error('Poder não encontrado.');
    const base=bases[p.tier],scale=scales[p.scale];
    if(!Number.isFinite(base)||!Number.isFinite(scale))throw Error('Escolha patamar e escala.');
    const extra=count(p.simple)+2*count(p.tactical);
    const discount=Object.entries(discounts).reduce((sum,[k,v])=>sum+(p.mods.includes(k)?v:0),0);
    const subtotal=Math.max(base/2,base+extra-discount);
    const raw=subtotal*scale;
    const total=Number.isInteger(raw)?raw:p.round==='up'?Math.ceil(raw):p.round==='down'?Math.floor(raw):null;
    const eligible=index===-1&&!list(s).length&&base<=5;
    const credit=old?.total??(eligible&&p.free?base:0);
    return {base,scale,extra,discount,subtotal,raw,total,eligible,credit,
      due:total==null?null:Math.max(0,total-credit)};
  }
  function pay(s,pool,due){
    if(!['creation','live'].includes(pool))throw Error('Escolha a reserva.');
    const obj=pool==='creation'?s.creation:s.char,key=pool==='creation'?'extra':'pa';
    if(!Number.isSafeInteger(due)||due<0||!(obj[key]>=due))throw Error('PA insuficiente na reserva escolhida.');
    obj[key]-=due;
  }
  function learn(s,p,index=-1){
    const q=quote(s,p,index),old=list(s)[index];
    if(!p.name.trim())throw Error('Informe o nome.');
    if(q.total==null)throw Error('Defina o arredondamento com o mestre.');
    if(old&&q.total<old.total)throw Error('Evolução não reduz o valor do poder.');
    count(p.pd);
    count(p.actions);
    if(!['pd','pv'].includes(p.resource))throw Error('Escolha PD ou PV.');
    if(index===-1&&list(s).length>=limit(s)&&!p.mark.trim())throw Error('Registre a marca de instabilidade do poder excedente.');
    const item={...p,name:p.name.trim(),total:q.total,free:old?.free??(q.eligible&&p.free),
      reversed:old?.reversed||false,history:[...(old?.history||[]),{pool:p.pool,paid:q.due,total:q.total}]};
    pay(s,p.pool,q.due);
    if(!s.powers)s.powers=[];
    if(old)s.powers[index]=item;
    else s.powers.push(item);
    delete s.powerDraft;
  }
  function reverse(s,index,pool){
    const p=list(s)[index];
    if(!spiritual(s)||!p||p.reversed)throw Error('Reversão indisponível.');
    pay(s,pool,6);
    p.reversed=true;
    p.history.push({pool,paid:6,reversal:true});
  }
  function spend(s,n,key='pd'){
    const current=rules.stats(s).current[key];
    if(!count(n))return;
    if(current==null||current<n)throw Error(key.toUpperCase()+' insuficientes.');
    rules.adjust(s,key,current-n);
  }
  function chi(s,n=s.chi||0){
    if(!spiritual(s))throw Error('Chi exige Espírito.');
    const d=rules.stats(s);
    const threshold=tests.level(s,'Liberação')+rules.mastery(d.a.ESP)+1+Number(s.char.origin==='Espectral');
    const bonus=2*(1+band(s)),over=n>threshold;
    const tier=n>=9?4:n>=6?3:n>=3?2:n>0?1:0;
    const effect=['Sem cargas','Baixa · +1 Progresso · 3 × 3 m',
      'Alta · maximize o maior dado, some ESP e '+bonus+' · 9 × 9 m',
      'Instável · maximize todos os dados, +'+bonus+', ignore metade da defesa e aplique Caído · 30 × 30 m',
      'Mortal · maximize todos os dados e mais 2 dados de Liberação, +'+bonus+', ignore a defesa · 90 × 90 m'][tier];
    const risk=tier===4?(over?'Disparo automático, PV e PD caem a zero.':'Transbordando 5 após disparar.'):
      !over||tier<2?'':tier===2?'Revés no acerto. Transbordando 3 após disparar.':'Revés e 1 Regresso no acerto. Transbordando 5 após disparar.';
    return {n,threshold,effect,risk,over,auto:tier===4&&over};
  }
  function charge(s,full=false){
    const pd=full?rules.stats(s).actions:1;
    if(full&&!potential(s))throw Error('Exige Máximo Potencial.');
    const next=chi(s,(s.chi||0)+pd*(full?2:1));
    spend(s,pd);
    if(next.auto){
      rules.adjust(s,'pv',0);
      rules.adjust(s,'pd',0);
    }
    s.chi=next.auto?0:next.n;
    return next;
  }
  function spiral(s,a,b,c){
    if(!spiritual(s))throw Error('Exige Espírito.');
    const cost=count(a)+count(b)+count(c);
    if(cost<1||cost>3)throw Error('Escolha de 1 a 3 acúmulos no total.');
    const text=[a&&`+${2*a} dano e ${2*a} penetração`,b&&`${3*b} m de raio ou cone, empurrão de ${1.5*b} m`,
      c&&`alcance +${3*c} m corpo a corpo ou +${9*c} m à distância`].filter(Boolean).join(' · ');
    return {cost,text};
  }
  return {bases,scales,discounts,list,limit,spiritual,potential,quote,learn,reverse,spend,chi,charge,spiral};
}
if(typeof module!=='undefined')module.exports=powerRules;
