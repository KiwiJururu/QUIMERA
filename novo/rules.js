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
  function create(name, player, origin, size, alien, vigor, trait) {
    if (!Object.hasOwn(origins,origin) || !Object.hasOwn(sizes,size)) throw Error('Escolha origem e porte.');
    const body = origin === 'Espírito' ? 'EXI' : 'CON';
    const energy = origin === 'Alienígena' || (origin === 'Experimento' && alien) ? 'LIN' : 'ESP';
    const attrs = Object.fromEntries([body,'FOR','DES','INT','PER','CAR',energy].map(k=>[k,0]));
    const bonus = origin === 'Neohumano' ? vigor : null;
    if (bonus && !['CON','FOR','DES'].includes(bonus)) throw Error('Escolha o atributo de Vigor.');
    return {
      quimeraSystem:'novo', char:{name,player,level:1,origin,size,bonus,trait,notes:'',pa:0},
      attrs, resources:{}, creation:{extra:origin === 'Humano' ? 5 : 0}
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
  const resistances=['Neutro','Resistente','Fraco','Vulnerável','Imune','Absorção'];
  function damage(d,type,amount,resistance){
    const mental=type==='mental';
    if(!['mental','physical','direct'].includes(type) ||
       !Number.isSafeInteger(amount) || amount<1 || !resistances.includes(resistance))
      throw Error('Informe o tipo e o dano inteiro positivo.');
    const key=mental && resistance!=='Absorção'?'ps':'pv';
    const reduction=type==='direct'?0:mental?d.rdm:d.rd;
    const factor=[1,0.5,2,4,0,-1][resistances.indexOf(resistance)];
    const loss=factor===-1?-amount:Math.max(0,amount-reduction)*factor;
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
  function stats(sheet) {
    const {level,bonus,size} = sheet.char, a = {...sheet.attrs};
    if (bonus) a[bonus]++;
    const [base,imposition,stealth,armor] = sizes[size];
    const body = a.CON ?? a.EXI, energy = a.ESP ?? a.LIN;
    const max = {pv:6+2*body+2*level,ps:6+energy+a.INT+level,pd:6+body+energy+level};
    const current = {};
    for (const [key,value] of Object.entries(max))
      current[key] = value>0 ? Math.min(sheet.resources[key] ?? value,value) : null;
    const defense=sheet.defense||{};
    const ref=defense.base==null?null:defense.base+a.DES+a.PER+(defense.ref??0);
    const rd=('EXI' in a?0:body/2)+armor+(defense.rd??0);
    const rdm=('LIN' in a?0:(a.ESP+a.INT)/2)+(defense.rdm??0);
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
    if(wounded)effects.push('Meio deslocamento e 1 Regresso em perícias físicas.');
    const loseAction=critical&&body<16;
    if(critical)effects.push((loseAction?'Uma ação a menos. ':'Maestria preserva a ação. ')+'Não pode gastar PD para forçar testes.');
    if(state.ps!=null && state.ps<=2)effects.push('Percepção, Investigação e Observação em segredo.');
    if(state.ps!=null && state.ps<=1)effects.push('Desastre no d20 de 1 a 3. Reflexo mental agravado.');
    if(state.pd!=null && state.pd<=2)effects.push('Reações custam +1 PD. Mais uma Vez indisponível.');
    if(state.pd!=null && state.pd<=1)effects.push('Revés em reações. Sem Aprimoramento ou Movimentar no Limite.');
    if(hot)effects.push('Superaquecimento até descansar. Após falha, CD 10 + margem de falha. Colapso por 1d6 rodadas.');
    const movement=Math.max(1.5,(base+1.5*mastery(a.DES)-(a.DES<0?1.5:0))*(wounded?0.5:1));
    return {ref,rd,rdm,state,names,effects,hot,actions:loseAction?2:3,a,max,current,level,imposition,stealth,armor,
      limit:level<=5?8:level<=10?12:level<=15?16:18,
      left:1+level-Object.values(sheet.attrs).reduce((sum,n)=>sum+n,0),
      capacity:6+a.FOR+imposition, paLimit:6+2*level,
      movement,
      slots:Object.values(a).reduce((sum,n)=>sum+mastery(n),0)
    };
  }
  return {stage,damage,adjust,resistances,version,resolve,create,stats,origins,sizes,attributes,mastery};
})();
if (typeof module !== 'undefined') module.exports = QuimeraSystems;
