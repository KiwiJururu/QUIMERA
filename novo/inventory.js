function inventoryRules(rules){
  const kinds=['Outro','Armadura','Escudo','Mochila','Corpo a corpo','Arco ou arremesso','Arma de fogo','Munição','Consumível','Kit','Amuleto'];
  const defaults={kind:'Outro',name:'',qty:1,weight:0,spaces:0,price:0,state:'Intacto',notes:'',equipped:false,
    rd:0,ref:0,rdm:0,slots:0,block:0,escape:0,threshold:0,charges:0,damage:0,grade:'',
    barrel:1,bulk:1,power:1,caliber:1,mag:6,loaded:0};
  const presets=[{name:'Item personalizado'}];
  for(const [i,label] of ['Leve','Média','Pesada','Maciça'].entries())
    presets.push({name:'Armadura '+label,kind:'Armadura',rd:2*(i+1),weight:i+1,escape:Math.max(0,i-1)});
  for(const [i,label] of ['Leve','Médio','Pesado','Robusto'].entries())
    presets.push({name:'Escudo '+label,kind:'Escudo',rd:i+2,ref:i+1,block:4+2*i,escape:Math.max(0,i-1)});
  presets.push({name:'Mochila comum',kind:'Mochila',slots:4,weight:1,notes:'4 a 6 espaços, peso 1 a 2.'},
    {name:'Mochila cargueira',kind:'Mochila',slots:8,weight:3,notes:'8 a 12 espaços, peso 3 a 4.'},
    {name:'Kit médico',kit:'medical',kind:'Kit',charges:2,weight:1,spaces:1,notes:'Trunfo ao estabilizar. Recuperação de 6 + 1d4 PV.'},
    {name:'Kit de reparo',kit:'repair',kind:'Kit',charges:3,weight:1,spaces:1},
    {name:'Arma de fogo',kind:'Arma de fogo'},{name:'Munição',kind:'Munição',qty:6});
  function validate(item){
    if(!item.name.trim()||!kinds.includes(item.kind))throw Error('Informe o nome e a categoria.');
    for(const k of Object.keys(defaults)){
      if(typeof defaults[k]!=='number')continue;
      const n=item[k];
      if(!Number.isFinite(n)||n<0||n>1e10||(!['weight','spaces'].includes(k)&&!Number.isInteger(n)))throw Error('Revise os valores numéricos.');
    }
    if(!item.qty)throw Error('Informe a quantidade.');
    if(item.qty!==1&&!['Outro','Munição','Consumível'].includes(item.kind))throw Error('Cadastre cada equipamento separadamente.');
    if(item.kind==='Munição'&&(item.caliber<1||item.caliber>9))throw Error('Calibre deve ser de 1 a 9.');
    if(item.kind==='Arma de fogo'){
      if(['barrel','power','bulk','caliber'].some(k=>item[k]<1||item[k]>(k==='caliber'?9:3)))throw Error('Cano, tamanho e potência vão de 1 a 3. Calibre vai de 1 a 9.');
      const allowed=rules.gunInfo(item).magazines;
      if(!allowed.includes(item.mag)||item.loaded>item.mag)throw Error('Capacidades possíveis: '+allowed.join(', ')+'. Verifique os disparos carregados.');
    }
    if(item.kind==='Kit'&&!item.charges)throw Error('Indique as cargas do kit.');
  }
  function money(s,amount){
    if(s.money==null||!Number.isSafeInteger(amount)||!Number.isSafeInteger(s.money+amount)||s.money+amount<0)throw Error('Saldo insuficiente ou não configurado.');
    s.money+=amount;
  }
  function put(s,item,index=-1,buy=false){
    validate(item);
    if(index!==-1&&!s.items?.[index])throw Error('Item ausente.');
    if(buy){
      if(index!==-1)throw Error('Edição não é uma compra.');
      money(s,-item.qty*item.price);
    }
    if(!s.items)s.items=[];
    s.items[index===-1?s.items.length:index]={...item,equipped:false};
  }
  function equip(s,i){
    const item=s.items[i];
    if(!item.equipped){
      if(item.state==='Quebrado')throw Error('Repare o item primeiro.');
      if(s.char.size==='Minúsculo'&&['Média','Pesada'].includes(item.grade))throw Error('Porte Minúsculo não permite esta arma.');
      if(['Armadura','Mochila','Escudo'].includes(item.kind))
        for(const other of s.items)if(other.kind===item.kind)other.equipped=false;
    }
    item.equipped=!item.equipped;
  }
  function reload(s,i,j){
    const gun=s.items[i],ammo=s.items[j];
    if(gun.kind!=='Arma de fogo'||ammo?.kind!=='Munição'||gun.caliber!==ammo.caliber||gun.state==='Quebrado')throw Error('Munição incompatível ou arma quebrada.');
    const n=Math.min(ammo.qty,gun.mag-gun.loaded);
    if(n<=0)throw Error('Carregador cheio.');
    gun.loaded+=n;
    ammo.qty-=n;
    if(!ammo.qty)s.items.splice(j,1);
    return n;
  }
  function impact(item,amount){
    if(!item.threshold||!Number.isFinite(amount)||amount<=0)throw Error('Informe um limiar e um dano positivos.');
    if(item.state==='Intacto'&&amount>=item.threshold)return 'Avariado';
    if(item.state==='Avariado'&&amount>item.threshold)return 'Quebrado';
    return item.state;
  }
  function use(s,i){
    const item=s.items[i];
    if(item.state==='Quebrado')throw Error('Item quebrado.');
    if(item.kind==='Arma de fogo'){
      if(!item.equipped||item.loaded<1)throw Error('Equipe e carregue a arma.');
      item.loaded--;
    }else if(item.kind==='Kit'){
      if(--item.charges===0)s.items.splice(i,1);
    }else if(item.kind==='Consumível'){
      if(--item.qty===0)s.items.splice(i,1);
    }else throw Error('Item não consumível.');
  }
  function kitType(p){
    if(p.kind!=='Kit')return '';
    return p.kit??(p.name==='Kit médico'?'medical':p.name==='Kit de reparo'?'repair':'');
  }
  function treat(s,i,op,target,random=Math.random){
    const p=s.items[i],type=kitType(p);
    if(!p.charges||p.state==='Quebrado')throw Error('Kit indisponível.');
    let msg;
    if(type==='medical'&&op==='heal'){
      const d=rules.stats(s),before=d.current.pv;
      if(before==null||before>=d.max.pv)throw Error('Confira os PV. Nenhuma carga usada.');
      const die=1+Math.floor(random()*4);
      rules.adjust(s,'pv',before+6+die);
      msg=`6 + ${die} · PV ${before} → ${rules.stats(s).current.pv}`;
    }else if(type==='medical'&&op==='antidote'){
      if(!s.combat?.conditions.some(x=>x.name==='Envenenado'))throw Error('Sem envenenamento.');
      s.combat.conditions=s.combat.conditions.filter(x=>x.name!=='Envenenado');
      msg='Envenenado removido';
    }else if(type==='repair'&&op==='repair'){
      const item=s.items[target];
      if(!item||item===p||!['Avariado','Quebrado'].includes(item.state))throw Error('Escolha um item danificado.');
      item.state='Intacto';
      msg=item.name+' · Intacto';
    }else throw Error('Uso incompatível com o kit.');
    use(s,i);
    return msg+' · '+p.charges+' carga(s) restante(s)';
  }
  return {kitType,treat,defaults,kinds,presets,equip,money,put,use,reload,impact};
}
if(typeof module!=='undefined')module.exports=inventoryRules;
