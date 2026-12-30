// Páginas 25–29. Cálculos puros para a prévia, pagamentos apenas na confirmação.
function powerRules(rules,tests,C){
  const bases={Menor:2,Padrão:3,Forte:5,Extremo:7,Devastador:10,Cataclísmico:12};
  const scales={Pessoal:1,Grupo:1.5,Amplo:2,Massivo:3,Colossal:4};
  // Os IDs persistidos são independentes dos nomes exibidos. O campo antigo
  // tactical continua representando a quantidade total de extras complexos.
  const extras={
    damage:{kind:'simple',name:'+2 de dano fixo'},
    range:{kind:'simple',name:'+3 m de alcance'},
    push:{kind:'simple',name:'Empurrar 1,5 m'},
    light:{kind:'simple',name:'Iluminar a área'},
    reaction:{kind:'tactical',name:'Uso como reação'},
    condition:{kind:'tactical',name:'Aplicar condição no acerto'},
    penetration:{kind:'tactical',name:'Ignorar 2 pontos de RD/RDM'}
  };
  function extraDetails(p){
    const selected=p.extras??{};
    if(typeof selected!=='object'||Array.isArray(selected)||Object.keys(selected).some(k=>!Object.hasOwn(extras,k)))
      throw Error('Confira as opções de extras.');
    const totals={simple:count(p.simple),tactical:count(p.tactical)};
    const listed={simple:0,tactical:0};
    const entries=[];
    for(const [key,option] of Object.entries(extras)){
      const qty=count(selected[key]??0);
      listed[option.kind]+=qty;
      if(qty)entries.push({key,...option,qty});
    }
    const remaining={simple:totals.simple-listed.simple,tactical:totals.tactical-listed.tactical};
    if(remaining.simple<0||remaining.tactical<0)throw Error('A soma dos extras detalhados não pode exceder o total.');
    if(remaining.simple)entries.push({key:'other-simple',kind:'simple',name:'Outro efeito simples / não detalhado',qty:remaining.simple});
    if(remaining.tactical)entries.push({key:'other-complex',kind:'tactical',name:'Outro efeito complexo / não detalhado',qty:remaining.tactical});
    return {entries,remaining,totals,cost:totals.simple+2*totals.tactical};
  }
  function setExtras(p,selected,otherSimple,otherComplex){
    const next={};
    const totals={simple:count(otherSimple),tactical:count(otherComplex)};
    for(const key of Object.keys(selected)){
      if(!Object.hasOwn(extras,key))throw Error('Extra desconhecido.');
      const n=count(selected[key]);
      if(n){next[key]=n;totals[extras[key].kind]+=n;}
    }
    count(totals.simple);count(totals.tactical);
    Object.assign(p,{extras:next,...totals});
  }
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
    const extra=extraDetails(p).cost;
    const discount=Object.entries(discounts).reduce((sum,[k,v])=>sum+(p.mods.includes(k)?v:0),0);
    const subtotal=Math.max(base/2,base+extra-discount);
    const raw=subtotal*scale;
    const total=Number.isInteger(raw)?raw:p.round==='up'?Math.ceil(raw):p.round==='down'?Math.floor(raw):null;
    const eligible=index===-1&&!s.creation.closed&&!list(s).length&&base<=5;
    const credit=old?.total??(eligible&&p.free?base:0);
    return {base,scale,extra,discount,subtotal,raw,total,eligible,credit,
      due:total==null?null:Math.max(0,total-credit)};
  }
  function pay(s,pool,due){
    if(!['creation','live'].includes(pool))throw Error('Escolha a reserva.');
    if(pool==='creation'&&s.creation.closed)throw Error('Reabra a criação para corrigir compras de criação.');
    const obj=pool==='creation'?s.creation:s.char,key=pool==='creation'?'extra':'pa';
    if(!Number.isSafeInteger(due)||due<0||!Number.isSafeInteger(obj[key])||!(obj[key]>=due))throw Error('PA insuficiente na reserva escolhida.');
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
  function ensure(s,actions){
    if(spiritual(s)&&C.has(s,'Suprimido'))throw Error('O Chi e os poderes espirituais estão suprimidos.');
    if(actions>C.info(s).left)throw Error('Ações insuficientes.');
  }
  function consume(s,actions){
    for(let i=0;i<actions;i++)C.act(s,'action');
  }
  function transaction(s,fn){
    const copy=structuredClone(s),result=fn(copy);
    for(const key of Object.keys(s))if(!Object.hasOwn(copy,key))delete s[key];
    Object.assign(s,copy);return result;
  }
  function overflow(s,random){
    if(!C.has(s,'Transbordando'))return 0;
    const die=1+Math.floor(random()*4),d=rules.stats(s);
    if(d.current.pv==null||d.current.ps==null)throw Error('Defina PV e PS para resolver Transbordando.');
    rules.adjust(s,'pv',d.current.pv-die);
    rules.adjust(s,'ps',d.current.ps-die);
    C.condition(s,'Transbordando',0,'',true);
    return die;
  }
  function use(s,index,preferPV=false,random=Math.random){
    return transaction(s,draft=>activate(draft,index,preferPV,random));
  }
  function activate(s,index,preferPV,random){
    const p=list(s)[index];
    if(!p)throw Error('Habilidade ausente.');
    ensure(s,p.actions);
    consume(s,p.actions);
    const cost=p.resource==='pd'?C.payPD(s,p.pd,false,preferPV):(spend(s,p.pd,'pv'),{cost:p.pd,key:'pv'});
    return {...cost,overflow:spiritual(s)?overflow(s,random):0};
  }
  function charge(s,full=false,preferPV=false){
    return transaction(s,draft=>accumulate(draft,full,preferPV));
  }
  function accumulate(s,full,preferPV){
    if(s.chiPending)throw Error('Resolva a quebra de concentração primeiro.');
    const c=C.info(s),pd=full?c.left:1;
    ensure(s,pd);
    if(full&&(c.spent||!pd))throw Error('Máximo Potencial exige o turno inteiro.');
    if(full&&!potential(s))throw Error('Exige Máximo Potencial.');
    const next=chi(s,(s.chi||0)+pd*(full?2:1));
    consume(s,pd);
    const cost=C.payPD(s,pd,false,preferPV);
    s.combat.chiFocused=true;
    if(next.auto){
      rules.adjust(s,'pv',0);
      rules.adjust(s,'pd',0);
      s.combat.chiFocused=false;s.combat.chiHeld=false;delete s.chiPending;
    }
    s.chi=next.auto?0:next.n;
    return {...next,cost};
  }
  function sustain(s){
    if(!s.chi)throw Error('Sem cargas.');
    if(s.chiPending)throw Error('Resolva a quebra de concentração primeiro.');
    ensure(s,1);consume(s,1);s.combat.chiFocused=true;
  }
  function clear(s){
    s.chi=0;delete s.chiPending;
    if(s.combat){s.combat.chiFocused=false;s.combat.chiHeld=false;}
  }
  function fire(s,random=Math.random){return transaction(s,draft=>discharge(draft,random))}
  function discharge(s,random){
    if(!s.chi)throw Error('Sem cargas.');
    if(s.chiPending)throw Error('Resolva a quebra de concentração primeiro.');
    const c=chi(s);
    ensure(s,1);consume(s,1);clear(s);
    const released=overflow(s,random);
    if(c.risk.includes('Transbordando')){
      C.condition(s,'Transbordando',0,c.risk);
    }
    return {...c,overflow:released};
  }
  function breakFocus(s,success,raw=0){
    if(!s.chi)throw Error('Sem cargas.');
    if(success&&rules.stats(s).actions>0){delete s.chiPending;return 'Concentração mantida.'}
    const c=chi(s);
    if(c.over){
      if(!Number.isSafeInteger(raw)||raw<1)throw Error('Informe o dano base da autoexplosão.');
      const hit=C.hit(s,'direct',raw,'Neutro');
      C.applyHit(s,hit,hit.after);
      C.condition(s,'Caído',0);
    }
    clear(s);
    return c.over?'Autoexplosão · cargas dissipadas e Caído aplicado.':'Cargas dissipadas.';
  }
  function spiral(s,a,b,c){
    if(!spiritual(s)||C.has(s,'Suprimido'))throw Error('Espiral indisponível.');
    const cost=count(a)+count(b)+count(c);
    if(cost<1||cost>3)throw Error('Escolha de 1 a 3 acúmulos no total.');
    const text=[a&&`+${2*a} dano e ${2*a} penetração`,b&&`${3*b} m de raio ou cone, empurrão de ${1.5*b} m`,
      c&&`alcance +${3*c} m corpo a corpo ou +${9*c} m à distância`].filter(Boolean).join(' · ');
    return {cost,text};
  }
  return {use,sustain,clear,fire,breakFocus,bases,scales,discounts,extras,extraDetails,setExtras,list,limit,spiritual,potential,quote,learn,reverse,spend,chi,charge,spiral};
}
if(typeof module!=='undefined')module.exports=powerRules;

