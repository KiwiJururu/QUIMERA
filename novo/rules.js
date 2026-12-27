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
  function stats(sheet) {
    const {level,bonus,size} = sheet.char, a = {...sheet.attrs};
    if (bonus) a[bonus]++;
    const [base,imposition,stealth,armor] = sizes[size];
    const body = a.CON ?? a.EXI, energy = a.ESP ?? a.LIN;
    const max = {pv:6+2*body+2*level,ps:6+energy+a.INT+level,pd:6+body+energy+level};
    const current = {};
    for (const [key,value] of Object.entries(max))
      current[key] = value>0 ? Math.min(sheet.resources[key] ?? value,value) : null;
    return {a,max,current,level,imposition,stealth,armor,
      limit:level<=5?8:level<=10?12:level<=15?16:18,
      left:1+level-Object.values(sheet.attrs).reduce((sum,n)=>sum+n,0),
      capacity:6+a.FOR+imposition, paLimit:6+2*level,
      movement:Math.max(1.5,base+1.5*mastery(a.DES)-(a.DES<0?1.5:0)),
      slots:Object.values(a).reduce((sum,n)=>sum+mastery(n),0)
    };
  }
  return {version,resolve,create,stats,origins,sizes,attributes,mastery};
})();
if (typeof module !== 'undefined') module.exports = QuimeraSystems;
