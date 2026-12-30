// Identificação persistente por grupo e nome, independente da posição na lista.
function advantageRules({catalog},rules) {
  const entries=catalog.flatMap(group=>group.items.map(item=>({
    ...item,id:group.name+'/'+item.name,group:group.name,key:group.key
  })));
  const owned=s=>s.advantages||[];
  const groupItems=(s,item)=>owned(s).filter(p=>p.group===item.group);
  const spent=(s,key)=>owned(s).filter(p=>p.source===key).length;
  const free=(s,key)=>rules.mastery(rules.stats(s).a[key])-spent(s,key);
  const price=(s,item)=>groupItems(s,item).length?4:0;
  function purchase(s,id,source,pool){
    const item=entries.find(x=>x.id===id);
    if(!item || owned(s).some(p=>p.id===id))throw Error('Escolha uma vantagem disponível.');
    if(!(source in s.attrs)|| (item.key!=='SORTE' && item.key!==source) || free(s,source)<1)
      throw Error('Sem espaço de maestria disponível nesse atributo.');
    const cost=price(s,item);
    if(pool==='creation'&&s.creation.closed)throw Error('Reabra a criação para corrigir compras de criação.');
    const reserve=pool==='creation'?s.creation:s.char;
    const field=pool==='creation'?'extra':'pa';
    if(!['live','creation'].includes(pool)||!Number.isSafeInteger(reserve[field])||!(reserve[field]>=cost))throw Error('PA insuficiente nessa reserva.');
    reserve[field]-=cost;
    s.advantages=[...owned(s),{id,group:item.group,source,pool,cost}];
  }
  function undo(s,id){
    const item=entries.find(x=>x.id===id);
    if(!item)throw Error('Vantagem inválida.');
    const purchases=groupItems(s,item);
    const last=purchases[purchases.length-1];
    if(last?.id!==id)throw Error('Retire primeiro a última vantagem adquirida nesse grupo.');
    if(last.cost!==(purchases.length===1?0:4)||!['live','creation'].includes(last.pool))
      throw Error('Compra sem registro válido.');
    if(last.pool==='creation'){
      if(s.creation.closed)throw Error('Reabra a criação para corrigir compras de criação.');
      if(!Number.isSafeInteger(s.creation.extra+last.cost)||s.creation.extra<0)throw Error('Saldo de criação inválido.');
      s.creation.extra+=last.cost;
    }
    else{
      if(s.char.pa+last.cost>rules.stats(s).paLimit)throw Error('O reembolso ultrapassaria o teto de PA.');
      s.char.pa+=last.cost;
    }
    s.advantages=owned(s).filter(p=>p.id!==id);
    if(item.name==='Deixo pra Próxima')delete s.luckyNumber;
  }
  return {entries,owned,spent,free,price,purchase,undo};
}
if(typeof module!=='undefined')module.exports=advantageRules;

