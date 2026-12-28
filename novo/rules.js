// Shared by the dashboard and the new sheet. Never normalize a classic sheet.
const QuimeraSystems = (() => {
  function version(campaign) {
    if (!campaign?.id) throw Error('Campanha não encontrada.');
    const value = campaign.system_version ?? 'classic';
    if (value !== 'classic' && value !== 'novo') throw Error('Versão desconhecida. Atualize a página.');
    return value;
  }
  function resolve(campaign, row) {
    const system = version(campaign);
    if (!row?.id || row.campaign_id !== campaign.id ||
        (row.sheet?.quimeraSystem ?? 'classic') !== system)
      throw Error('Ficha incompatível com a campanha. Nenhuma alteração foi salva.');
    if(system==='novo' && (
        ['luckSources','advPayments','levelPayments'].some(k=>Object.hasOwn(row.sheet,k)) ||
        ['armor','alert','concept','inventory','luckNumber','otherResources'].some(k=>Object.hasOwn(row.sheet.char||{},k)) ||
        ['enabled','pa'].some(k=>Object.hasOwn(row.sheet.creation||{},k))))
      throw Error('Ficha Novo Quimera contém campos clássicos. Atualize a página.');
    return system;
  }
  const origins = {
    Humano:'Recebe 5 PA extras na criação. Forçar sucesso parcial custa 1 PD a menos, mínimo 1.',
    Alienígena:'Linhagem substitui Espírito. RDM natural zero. Pode adquirir poderes biológicos.',
    Espírito:'Existência substitui Constituição. RD natural zero. Ao zerar PV, entra em Dissipação.',
    Neohumano:'Vigor de Outro Mundo concede um ponto físico. Pode adquirir mutações menores.',
    Espectral:'Limiar de Chi +1. Ao canalizar a essência, ganha um Progresso em Presença ou Liberação.',
    Encarnado:'Escolha uma característica monstruosa, um tabu e um Progresso em Intimidação ou Presença.',
    Experimento:'Escolha uma base, um aprimoramento artificial e uma falha ou condição sem ganhar pontos extras.'
  };
  const sizes = {
    Minúsculo:[2,-4,4,0], Pequeno:[4.5,-2,2,0], Médio:[6,0,0,0],
    Grande:[7.5,2,-2,2], Enorme:[9,4,-4,4]
  };
  const attributes = {
    CON:['Constituição','Debilitado'], EXI:['Existência','Efêmero'],
    FOR:['Força','Frágil'], DES:['Destreza','Desajeitado'], INT:['Intelecto','Limitado'],
    PER:['Percepção','Desatento'], CAR:['Carisma','Antipático'],
    ESP:['Espírito','Desalmado'], LIN:['Linhagem','Degenerado']
  };
  function creationBudget(origin,base=0){
    const total=base+(origin==='Humano'?5:0);
    if(!Number.isSafeInteger(base)||base<0||!Number.isSafeInteger(total))
      throw Error('Informe um orçamento de criação inteiro e não negativo.');
    return total;
  }
  // Ajuste explícito do saldo restante, não do orçamento original nem do histórico.
  function adjustCreationPA(s,value){
    if(s.quimeraSystem!=='novo'||!s.creation||s.creation.closed)
      throw Error('Reabra a criação para corrigir o saldo.');
    if(!Number.isSafeInteger(value)||value<0)throw Error('Informe um saldo inteiro e não negativo.');
    s.creation.extra=value;
  }
  function create(name, player, origin, size, alien, vigor, trait, creationPA=0) {
    if (!Object.hasOwn(origins,origin) || !Object.hasOwn(sizes,size)) throw Error('Escolha origem e porte.');
    const body = origin === 'Espírito' ? 'EXI' : 'CON';
    const energy = origin === 'Alienígena' || (origin === 'Experimento' && alien) ? 'LIN' : 'ESP';
    const attrs = Object.fromEntries([body,'FOR','DES','INT','PER','CAR',energy].map(k=>[k,0]));
    const bonus = origin === 'Neohumano' ? vigor : null;
    if (bonus && !['CON','FOR','DES'].includes(bonus)) throw Error('Escolha o atributo de Vigor.');
    return {
      quimeraSystem:'novo', char:{name,player,level:1,origin,size,bonus,trait,notes:'',pa:0},
      attrs, items:[], money:startingMoney(1), resources:{}, creation:{extra:creationBudget(origin,creationPA)}
    };
  }
  const mastery = n => [4,8,12,16].filter(v=>n>=v).length;
  const stages={
    pv:['Morrendo','Crítico','Ferido','Saudável'],
    ps:['Insanidade','Alucinado','Abalado','Lúcido'],
    pd:['Superaquecido','Exausto','Ofegante','Descansado']
  };
  // Read segments from empty to full. Remainder 2 needs a table ruling.
  function stage(value,max,extra){
    if(value==null || max<=0)return null;
    if(value===0)return 0;
    if(value===max)return 3;
    const unit=Math.floor(max/3), first=Math.ceil(max/3);
    if(value<=first)return 1;
    const second=first+unit;
    if(max%3===2 && value===second+1){
      if(extra==='middle')return 2;
      if(extra!=='last')return null;
    }
    return value<=second?2:3;
  }
  // Referência do PDF, pp. 11–14. Consulta sem modificar a ficha.
  function resourceDetails(s,d,key){
    if(!Object.hasOwn(stages,key))throw Error('Status inválido.');
    const spirit='EXI' in d.a,body=spirit?'EXI':'CON',energy='LIN' in d.a?'LIN':'ESP';
    const formulas={pv:`6 + (2 × ${body}) + (2 × NP)`,ps:`6 + ${energy} + INT + NP`,pd:`6 + ${body} + ${energy} + NP`};
    const math={pv:`6 + (2 × ${d.a[body]}) + (2 × ${d.level})`,ps:`6 + ${d.a[energy]} + ${d.a.INT} + ${d.level}`,pd:`6 + ${d.a[body]} + ${d.a[energy]} + ${d.level}`};
    const effects={
      pv:[spirit?'Dissipação: teste 1d20 + Compostura contra CD 10 + estágio. Sobreviver gera uma Fissura Espiritual.':
        'Morrendo: teste 1d20 + Fortitude contra CD 10 + estágio. Estabilizar com sucesso deixa 1 PV e gera um Ferimento.',
        (d.a[body]>=16?'Maestria preserva a ação.':'Perde 1 ação por turno (fica com 2).')+' Não pode gastar PD para forçar testes.',
        'Deslocamento pela metade e 1 Regresso em perícias físicas.','Sem penalidades deste recurso.'],
      ps:['Insanidade: primeira ação consumida por 1d6; mestre escolhe o próximo na iniciativa. No fim do turno, teste Compostura contra CD 12 + (Pressão × 2). Quatro falhas geram Trauma Permanente.',
        'Desastre no d20 de 1 a 3 e Reflexo Mental agravado.',
        'Percepção, Investigação e Observação em segredo (só o mestre vê); adquira um Reflexo Mental (1d6).','Sem penalidades deste recurso.'],
      pd:['Superaquecimento: após falha, teste CD 10 + margem de falha. Colapso por 1d6 rodadas; pode gastar PV como PD. Só termina após descanso curto.',
        'Revés em todas as reações; sem Aprimoramento ou Movimentar no Limite.',
        'Reações custam +1 PD, inclusive a primeira; sem Mais uma Vez.','Sem penalidades deste recurso.']
    };
    const values=[[],[],[],[]],undecided=[];
    // Os máximos normais são inteiros. Calcule a faixa pelo mesmo resolvedor usado
    // na ficha, inclusive a decisão pendente do segundo ponto de resto.
    if(Number.isSafeInteger(d.max[key])&&d.max[key]>0&&d.max[key]<=1000)
      for(let n=0;n<=d.max[key];n++){
        const result=stage(n,d.max[key],s.extra?.[key]);
        (result==null?undecided:values[result]).push(n);
      }
    const range=a=>a.length===0?'—':a.length===1?String(a[0]):a[0]+'–'+a[a.length-1];
    return {formula:formulas[key],math:math[key],pending:undecided.length?range(undecided):null,
      stages:[3,2,1,0].map(n=>({n,name:key==='pv'&&n===0&&spirit?'Dissipação':stages[key][n],
        text:effects[key][n],range:range(values[n]),current:d.state[key]===n,
        active:d.state[key]!=null&&n<3&&n>=d.state[key]}))};
  }
  const resistances=['Neutro','Resistente','Fraco','Vulnerável','Imune','Absorção'];
  function damage(d,type,amount,resistance){
    const mental=type==='mental';
    if(!['mental','physical','direct'].includes(type) ||
       !Number.isSafeInteger(amount) || amount<1 || !resistances.includes(resistance))
      throw Error('Informe o tipo e o dano inteiro positivo.');
    const key=mental && resistance!=='Absorção'?'ps':'pv';
    const reduction=type==='direct'?0:mental?d.rdm:d.rd;
    const factor=[1,0.5,2,4,0,-1][resistances.indexOf(resistance)];
    const extra=d.conditions?.includes('Desestabilizado')?2:0;
    const loss=factor===-1?-amount:Math.max(0,amount+extra-reduction)*factor;
    if(d.current[key]==null)throw Error('Máximo indefinido. Consulte o mestre.');
    return {key,loss,reduction:factor<=0?0:reduction,before:d.current[key],
      after:Math.max(0,Math.min(d.max[key],d.current[key]-loss))};
  }
  function adjust(sheet,key,value){
    const d=stats(sheet);
    if(!Object.hasOwn(d.current,key)||d.current[key]==null||!Number.isFinite(value))
      throw Error('Recurso inválido.');
    const next=Math.min(d.max[key],Math.max(0,value));
    sheet.resources[key]=next;
    if(key==='pd' && next===0)sheet.overheated=true;
    if(key==='ps' && stage(next,d.max.ps,sheet.extra?.ps)===3)delete sheet.reflex;
    if(key==='pv' && next===0 && d.current.pv>0)sheet.round=1;
  }
  // Valores monetários armazenados em centavos. Nunca conceder dinheiro ao abrir ou subir de NP.
  function startingMoney(np){
    return 100*[1500,4500,12000,30000,75000][[4,7,12,17].filter(x=>np>=x).length];
  }
  function gunInfo(item,a={},size='Médio'){
    const {barrel,bulk,power,caliber}=item;
    const score=barrel+bulk+power+caliber;
    const category=score<=6?1:score<=12?2:3;
    const range=[0,15,30,60][barrel];
    const penalty=[];
    const need=(level,stat)=>level>1 && stat<4*(level-1);
    if(need(power,a.FOR))penalty.push('Tranco de '+(power===3&&a.FOR<4?2:1)+' m. Recomponha a postura com 1 ação ou perca as reações.');
    const heavy=need(bulk,a.CON??a.EXI)&&!['Grande','Enorme'].includes(size);
    if(heavy)penalty.push('Metade do deslocamento. Sem apoio, firme por 1 ação ou sofra Revés e gaste +1 PD por disparo.');
    if(need(barrel,Math.max(a.DES,a.PER)))penalty.push('Mire por 1 ação. Revés contra alvos em movimento.');
    return {category,range,damage:(power+1)*caliber,heavy,penalty,magazines:[[1],[1,6,7,8],[1,4,5],[1,2,3]][category]};
  }
  function equipment(sheet,a){
    const bag={weight:0,spaces:0,slots:4,rd:0,ref:0,rdm:0,block:0,heavy:false,warnings:[]};
    for(const item of sheet.items||[]){
      const wearing=item.equipped&&item.kind==='Armadura';
      bag.weight+=item.weight*item.qty;
      bag.spaces+=item.spaces*(item.qty-Number(wearing));
      if(!item.equipped||item.state==='Quebrado')continue;
      const damaged=item.state==='Avariado';
      bag.rd+=damaged&&item.rd>0&&['Armadura','Escudo'].includes(item.kind)?Math.max(1,item.rd/2):item.rd;
      bag.ref+=item.ref;
      bag.rdm+=item.rdm;
      bag.block+=item.block;
      bag.slots+=item.slots*(damaged&&item.kind==='Mochila'?0.5:1);
      if(item.escape)bag.warnings.push(item.name+' · '+(item.escape===2?'Regresso Extremo':'Regresso')+' no Dado de Fuga.');
      if(item.kind==='Arma de fogo'){
        const gun=gunInfo(item,a,sheet.char.size);
        if(gun.heavy)bag.heavy=true;
        bag.warnings.push(...gun.penalty.map(t=>item.name+' · '+t));
      }
      if(item.grade==='Pesada'&&sheet.char.size==='Pequeno')bag.warnings.push(item.name+' · Revés por porte Pequeno.');
    }
    bag.weight=Number(bag.weight.toFixed(4));
    bag.spaces=Number(bag.spaces.toFixed(4));
    const capacity=6+a.FOR+sizes[sheet.char.size][1];
    bag.load=bag.weight>0&&bag.weight>capacity?(bag.weight>2*capacity?2:1):0;
    if(bag.load===1&&a.FOR>=8)bag.load=0;
    if(bag.spaces>bag.slots)bag.warnings.push('Faltam espaços no inventário.');
    if(bag.load===1)bag.warnings.push('Sobrecarregado · −1,5 m, −1 no Dado de Fuga e Revés em Agilidade e Movimento.');
    if(bag.load===2)bag.warnings.push('Sobrecarga extrema · meio deslocamento, Regresso Extremo na fuga, Revés físico e em reações. Desconte 1 PD por cena.');
    return bag;
  }
  const negativeLimit=5;
  // Contabiliza os pontos negativos na distribuição base, sem compensar com
  // atributos positivos ou com o bônus gratuito de Vigor.
  const negativePoints=attrs=>Object.values(attrs).reduce((sum,n)=>sum+Math.max(0,-n),0);
  function stats(sheet) {
    const {level,bonus,size} = sheet.char, a = {...sheet.attrs};
    const negativeUsed=negativePoints(sheet.attrs);
    if (bonus) a[bonus]++;
    const [base,imposition,stealth,armor] = sizes[size];
    const body = a.CON ?? a.EXI, energy = a.ESP ?? a.LIN;
    const max = {pv:6+2*body+2*level,ps:6+energy+a.INT+level,pd:6+body+energy+level};
    const current = {};
    for (const [key,value] of Object.entries(max))
      current[key] = value>0 ? Math.min(sheet.resources[key] ?? value,value) : null;
    const bag=equipment(sheet,a),defense=sheet.defense||{};
    const ref=defense.base==null?null:defense.base+a.DES+a.PER+(defense.ref??0)+bag.ref;
    const rd=('EXI' in a?0:body/2)+armor+(defense.rd??0)+bag.rd;
    const rdm=('LIN' in a?0:(a.ESP+a.INT)/2)+(defense.rdm??0)+bag.rdm;
    const state={},names={};
    for(const key of Object.keys(max)){
      const n=stage(current[key],max[key],sheet.extra?.[key]);
      state[key]=n;
      names[key]=n==null?'Marco a definir':key==='pv'&&n===0&&'EXI' in a?'Dissipação':stages[key][n];
    }
    const wounded=state.pv!=null && state.pv<=2;
    const critical=state.pv!=null && state.pv<=1;
    const hot=sheet.overheated || current.pd===0;
    const effects=Object.keys(a).filter(k=>a[k]<0).map(k=>attributes[k][1]+' ('+k+')');
    effects.push(...bag.warnings);
    if(wounded)effects.push('Meio deslocamento e 1 Regresso em perícias físicas.');
    const loseAction=critical&&body<16;
    if(critical)effects.push((loseAction?'Uma ação a menos. ':'Maestria preserva a ação. ')+'Não pode gastar PD para forçar testes.');
    if(state.ps!=null && state.ps<=2)effects.push('Percepção, Investigação e Observação em segredo.');
    if(state.ps!=null && state.ps<=1)effects.push('Desastre no d20 de 1 a 3. Reflexo mental agravado.');
    if(state.pd!=null && state.pd<=2)effects.push('Reações custam +1 PD. Mais uma Vez indisponível.');
    if(state.pd!=null && state.pd<=1)effects.push('Revés em reações. Sem Aprimoramento ou Movimentar no Limite.');
    if(hot)effects.push('Superaquecimento até descansar. Após falha, CD 10 + margem de falha. Colapso por 1d6 rodadas.');
    const conditions=(sheet.combat?.conditions||[]).map(x=>x.name);
    const stopped=conditions.some(x=>['Agarrado','Imobilizado','Atordoado','Paralisado','Sem Gravidade'].includes(x));
    const unable=conditions.some(x=>['Atordoado','Surpreso','Transe'].includes(x));
    const movementBase=stopped?0:Math.max(1.5,(base+1.5*mastery(a.DES)-(a.DES<0?1.5:0))*(conditions.includes('Caído')?0.5:1)*(conditions.includes('Drenado')?0.5:1)*(wounded?0.5:1)*(bag.heavy?0.5:1)*(bag.load===2?0.5:1)-(bag.load===1?1.5:0));
    const movement=movementBase*(1+0.5*Math.min(4,sheet.combat?.moveBoost||0));
    return {bag,ref,rd,rdm,state,names,effects,hot,conditions,actions:unable?0:loseAction?2:3,a,max,current,level,imposition,stealth,armor,
      limit:level<=5?8:level<=10?12:level<=15?16:18,
      left:1+level-Object.values(sheet.attrs).reduce((sum,n)=>sum+n,0),
      negativeUsed,negativeLimit,negativeLeft:Math.max(0,negativeLimit-negativeUsed),
      capacity:6+a.FOR+imposition, paLimit:6+2*level,
      movement,
      slots:Object.values(a).reduce((sum,n)=>sum+mastery(n),0)
    };
  }
  function changeAttribute(s,key,delta,slots=0){
    const d=stats(s);
    if(!Object.hasOwn(s.attrs,key)||![-1,1].includes(delta))throw Error('Atributo inválido.');
    if(delta<0&&s.creation.closed)throw Error('Criação encerrada. Reabra somente para correção.');
    const raw=s.attrs[key]+delta,next=d.a[key]+delta;
    if(raw< -5||next>d.limit||delta>0&&d.left<1)throw Error('Limite de atributos atingido.');
    const nextNegative=d.negativeUsed-Math.max(0,-s.attrs[key])+Math.max(0,-raw);
    // Fichas anteriores fora do limite continuam legíveis e corrigíveis.
    // Só impedir aumentar o excedente, nunca alterar valores já gravados.
    if(nextNegative>negativeLimit&&nextNegative>d.negativeUsed)
      throw Error('Limite total de 5 pontos negativos atingido entre todos os atributos.');
    if(mastery(next)<slots)throw Error('Esse marco sustenta uma vantagem. Desfaça a compra antes de reduzir.');
    s.attrs[key]=raw;
  }
  function finalize(s){
    const d=stats(s);
    if(d.negativeUsed>negativeLimit)throw Error('Reduza o total de pontos negativos a 5 antes de encerrar a criação.');
    if(d.left!==0)throw Error('Distribua todos os pontos de atributo antes de encerrar a criação.');
    s.creation.closed=true;
  }
  function advance(s){
    const d=stats(s);
    if(d.level>=20||s.char.pa<d.paLimit)throw Error('NP máximo ou PA insuficientes.');
    s.char.pa-=d.paLimit;
    s.char.level++;
  }
  return {resourceDetails,creationBudget,adjustCreationPA,changeAttribute,finalize,advance,startingMoney,gunInfo,stage,damage,adjust,resistances,version,resolve,create,stats,origins,sizes,attributes,mastery};
})();
if (typeof module !== 'undefined') module.exports = QuimeraSystems;
