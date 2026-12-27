const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const rules = require('../dist/novo/rules.js');

const old = {id:'old'};
const current = {id:'current',system_version:'novo'};
const char = {id:'a',campaign_id:'old',sheet:{attrs:{FOR:-1},resources:{pv:0},char:{notes:'manter'}}};
const snapshot = structuredClone(char);
for(const version of [undefined,null,'classic']){
  assert.equal(rules.resolve({...old,system_version:version},char),'classic');
}
assert.deepEqual(char,snapshot);
assert.throws(()=>rules.resolve(null,char));
assert.throws(()=>rules.resolve({...old,system_version:'future'},char));
assert.throws(()=>rules.resolve(current,char));
assert.throws(()=>rules.resolve(current,{...char,campaign_id:'current'}));

const create=(origin='Humano',alien=false)=>rules.create('Teste','Ana',origin,'Médio',alien,'DES','');
for(const origin of Object.keys(rules.origins)){
  const sheet=create(origin);
  assert.equal(Object.keys(sheet.attrs).length,7);
  assert.equal(sheet.creation.extra,origin==='Humano'?5:0);
  assert.equal(rules.resolve(current,{...char,campaign_id:'current',sheet}),'novo');
  assert.throws(()=>rules.resolve(old,{...char,sheet}));
  assert.equal(rules.stats(sheet).left,2);
}
assert.equal(rules.stats(create('Neohumano')).a.DES,1);
assert.equal(create('Experimento',true).attrs.LIN,0);
assert.equal(create('Experimento',false).attrs.ESP,0);
const spirit=create('Espírito');
spirit.attrs.EXI=3;
assert.deepEqual(rules.stats(spirit).max,{pv:14,ps:7,pd:10});
const alien=create('Alienígena');
alien.attrs.LIN=2;
assert.deepEqual(rules.stats(alien).max,{pv:8,ps:9,pd:9});
const hero=create();
assert.deepEqual(rules.stats(hero).max,{pv:8,ps:7,pd:7});
assert.equal(rules.stats(hero).movement,6);
hero.resources.pv=0;
hero.char.level=2;
assert.equal(rules.stats(hero).current.pv,0);
assert.deepEqual(rules.stats(hero).max,{pv:10,ps:8,pd:8});
assert.equal(rules.stats(hero).left,3);
hero.attrs.DES=4;
assert.equal(rules.stats(hero).movement,7.5);
for(const [level,limit] of [[1,8],[5,8],[6,12],[10,12],[11,16],[15,16],[16,18],[20,18]]){
  hero.char.level=level;
  assert.equal(rules.stats(hero).limit,limit);
  assert.equal(rules.stats(hero).paLimit,6+2*level);
}
const read=file=>fs.readFileSync('dist/'+file,'utf8');
new vm.Script(read('novo/sheet.js'));
const html=read('sheet.html');
assert.match(html,/<template id="classic-sheet">[\s\S]*sheet-app\.js[\s\S]*<\/template>/);
assert.ok(read('index.html').includes("sb.rpc('create_novo_campaign'"));
assert.ok(read('initiative-extra.js').includes("currentCampaign.system_version==='novo'"));
console.log('OK — versões isoladas, origens, recursos, maestrias e limites de NP.');
