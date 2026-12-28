"""Run after npm run build. Uses only local files and an in-memory Supabase stub."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
from shutil import which

dist = Path(__file__).resolve().parents[1] / "dist"
stub = """
(()=>{window.writes=[];
const campaigns=[{id:'a',name:'Antiga',initiative:[]},
 {id:'b',name:'Atual',system_version:'novo',initiative:[]},
 {id:'x',name:'Futura',system_version:'unknown'}];
const oldSheet={attrs:{FOR:-1,CON:2},resources:{pv:0},char:{notes:'manter',level:1}};
const player={id:'old',campaign_id:'a',kind:'player',owner_user_id:'u',name:'Lia',updated_at:'v1',sheet:oldSheet};
const fake={
 auth:{onAuthStateChange(){},getSession:async()=>({data:{session:{access_token:'fixture',user:{id:'u',user_metadata:{display_name:'Ana'}}}}})},
 channel(){return {on(){return this},subscribe(){return this}}},removeChannel(){},
 rpc(name,args){writes.push([name,args]);return Promise.resolve({data:name==='create_campaign'?'a':'b'})},
 from(table){
   const filters={};let single=false,change;
   return {select(){return this},eq(k,v){filters[k]=v;return this},in(){return this},order(){return this},
     single(){single=true;return this},maybeSingle(){return this.single()},
     update(payload){change=payload;return this},insert(payload){change=payload;return this},
     then(ok,bad){
       const novo={...player,id:'new',campaign_id:'b',sheet:QuimeraSystems.create('Lia','Ana','Humano','Médio')};
       const characters=[player,novo,
         {...novo,id:'npc1',kind:'npc',name:'Otto',is_in_scene:true},
         {...novo,id:'npc2',kind:'npc',name:'Oculto',is_in_scene:false},{...player,id:'mixed',campaign_id:'b'},{...player,id:'unknown',campaign_id:'x'}];
       const tables={campaigns,characters,campaign_members:campaigns.map(c=>({user_id:'u',campaign_id:c.id,role:location.search.includes('gm=1')?'master':'player'})),folders:[]};
       let rows=tables[table].filter(row=>Object.entries(filters).every(([k,v])=>k==='is_archived'||row[k]===v));
       if(!filters.id)rows=rows.filter(r=>!['mixed','unknown'].includes(r.id));
       if(change){writes.push([table,change,filters]);rows=[{...rows[0],...change,campaign_id:filters.campaign_id||change.campaign_id,id:filters.id||'created',updated_at:'v'+(writes.length+1)}]}
       const data=window.simulateConflict&&change?null:(single?rows[0]:rows);
       return Promise.resolve({data:structuredClone(data)}).then(ok,bad);
     }};
 }
};
window.supabase={createClient:()=>fake};})();
"""
def serve(route):
    url = urlparse(route.request.url)
    if url.hostname == 'cdn.jsdelivr.net':
        return route.fulfill(body=stub, content_type='application/javascript')
    if url.hostname != 'local.test':
        return route.abort()
    path = {'/':'index.html','/ficha':'sheet.html'}.get(url.path,url.path.lstrip('/'))
    if not (dist/path).is_file():
        return route.fulfill(status=404)
    route.fulfill(path=dist/path)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'),args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':360,'height':800})
    page.set_default_timeout(3500)
    page.route('**/*',serve)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('dialog',lambda dialog: dialog.accept())
    page.on('console',lambda m: print(m.text[:170]) if m.type=='error' else None)
    def visit(path):
        page.goto('http://local.test'+path)
        page.wait_for_timeout(350)
        if errors: raise AssertionError(errors)
    def writes():
        return page.evaluate('window.writes')
    visit('/ficha?id=old&system=novo')
    page.locator('#attrs input').first.wait_for()
    assert page.evaluate('s.resources.pv')==0
    page.locator('[data-tab="pericias"]').first.click()
    page.wait_for_timeout(650)
    assert writes()==[] and page.evaluate('localStorage.getItem("quimera:old")') is None
    for key in ['mixed','unknown']:
        visit('/ficha?id='+key)
        assert page.get_by_text('Tentar novamente').is_visible() and writes()==[]
    visit('/ficha?id=new&system=classic')
    assert page.locator('#attrs').count()==0 and writes()==[]
    assert page.evaluate('document.documentElement.scrollWidth')<=360
    page.get_by_role('button',name='Reduzir Vida').click()
    page.wait_for_timeout(700)
    assert len(writes())==1 and writes()[0][1]['sheet']['resources']['pv']==7
    assert writes()[0][2]=={'id':'new','campaign_id':'b','updated_at':'v1','is_archived':False}
    page.get_by_text('Atributos',exact=True).click()
    page.get_by_role('button',name='Aumentar Destreza').click()
    page.evaluate('window.simulateConflict=true')
    page.wait_for_timeout(750)
    assert page.get_by_text('Conflito',exact=True).is_visible()
    visit('/')
    page.locator('#newCampaignBtn').click()
    assert page.locator('[value="classic"]').is_checked()
    page.locator('#newCampName').fill('Campanha')
    page.locator('[value="novo"]').check()
    page.locator('#createCamp').click()
    page.locator('#newPlayerChar').wait_for()
    assert writes()[0][0]=='create_novo_campaign'
    assert 'PS' in page.locator('.bars').first.inner_text()
    page.locator('#newPlayerChar').click()
    page.locator('#origin').select_option(label='Espírito')
    page.locator('#charName').fill('Teste')
    page.route('**/ficha?id=created',lambda route: route.fulfill(status=204))
    page.locator('#saveChar').click()
    assert 'EXI' in writes()[-1][1]['sheet']['attrs']
    visit('/')
    page.locator('#newCampaignBtn').click()
    page.locator('#newCampName').fill('Campanha clássica')
    page.locator('#createCamp').click()
    page.locator('#newPlayerChar').wait_for()
    assert writes()[0][0]=='create_campaign'
    assert 'CA' in page.locator('.bars').first.inner_text()
    visit('/?campaign=b&gm=1')
    assert page.locator('.turn-person:has([data-turn=pick])').count()==2
    page.locator('[data-turn=pick]').first.click()
    page.locator('[data-turn=pick]').click()
    assert writes()==[]
    visit('/?campaign=b&gm=1')
    assert page.locator('.playing b').inner_text()=='Otto'
    page.locator('[data-turn=end]').click()
    page.locator('[data-turn=next]').click()
    assert 'Rodada 2' in page.locator('.turns summary').inner_text()
    page.locator('[data-turn=undo]').click()
    assert 'Rodada 1' in page.locator('.turns summary').inner_text()
    assert writes()==[]
    page.locator('[data-turn=intervene]').click()
    assert 'Deve perder o próximo turno' in page.locator('.turns').inner_text()
    visit('/?campaign=b&gm=1')
    assert 'Deve perder o próximo turno' in page.locator('.turns').inner_text()
    page.locator('[data-turn=skipDebt]').click()
    assert 'Turno perdido registrado' in page.locator('.turns').inner_text()
    assert writes()==[]
    visit('/?campaign=b&tab=session')
    page.locator('#newPlayerChar').wait_for()
    assert page.locator('.turns,#initiativePanel,[data-quick],#awardPlayers,[data-secret]').count()==0
    visit('/?campaign=a&gm=1')
    page.locator('#initiativePanel').wait_for()
    assert page.locator('.turns').count()==0
    assert page.locator('[data-quick],#awardPlayers,[data-secret]').count()==0
    visit('/?campaign=b&gm=1')
    page.locator('[data-quick=new]').click()
    page.locator('#quickForm button').click()
    page.get_by_text('Lia · Salvo',exact=True).wait_for()
    assert writes()[0][2]=={'id':'new','campaign_id':'b','updated_at':'v1','is_archived':False}
    page.locator('#modalClose').click()
    page.locator('#awardPlayers').click()
    page.locator('#quickForm button').click()
    page.get_by_text('Lia · Salvo',exact=True).wait_for()
    assert len(writes())==2 and writes()[1][1]['sheet']['char']['pa']==1
    page.locator('#modalClose').click()
    page.locator('[data-quick=new]').click()
    page.evaluate("""chars.find(x=>x.id==='new').updated_at='v3';document.querySelector('#quickForm button').click()""")
    assert len(writes())==2
    visit('/ficha?id=new')
    page.locator('#combat summary').click()
    page.locator('[data-act=aim]').click()
    page.locator('[data-act=attack]').click()
    page.locator('#attackMode').select_option('ranged')
    page.locator('#rollTest').click()
    page.wait_for_timeout(900)
    combat=writes()[-1][1]['sheet']['combat']
    assert combat['spent']==2 and combat['attacks']==1 and not combat['aim']
    visit('/ficha?id=new')
    page.get_by_text('Inventário',exact=True).click()
    page.locator('#template').select_option(label='Arma de fogo')
    page.locator('[data-bag=new]').click()
    page.locator('#itemForm .primary').click()
    page.locator('#template').select_option(label='Munição')
    page.locator('[data-bag=new]').click()
    page.locator('#itemForm .primary').click()
    page.locator('[data-bag=equip]').click()
    page.locator('[data-bag=reload]').click()
    page.locator('[data-bag=attack]').click()
    page.locator('#cd').fill('999')
    page.locator('#rollTest').click()
    page.wait_for_timeout(900)
    sheet=writes()[-1][1]['sheet']
    assert sheet['items'][0]['loaded']==5
    assert sheet['combat']['spent']==2 and sheet['combat']['attacks']==1
    visit('/?campaign=b&gm=1')
    page.locator('[data-secret=new]').click()
    assert '1d20' in page.locator('#secretFormula').inner_text()
    page.locator('#secretRoll [type=submit]').click()
    assert 'Total' in page.locator('#secretResult').inner_text()
    assert writes()==[]
    visit('/?campaign=b&gm=1')
    page.locator('[data-secret=new]').click()
    assert page.locator('#secretLog p').count()==1
    page.locator('#modalClose').click()
    page.locator('[data-tab=npcs]').click()
    page.locator('#newEntity').click()
    page.locator('#charName').fill('Guarda')
    page.locator('#generator summary').click()
    page.locator('#npcProfile').select_option('Combatente')
    page.locator('#npcNP').fill('4')
    page.locator('#npcPA').fill('6')
    assert 'Pontos livres 0' in page.locator('#npcPreview').inner_text()
    assert writes()==[]
    page.locator('#saveChar').click()
    page.wait_for_timeout(400)
    sent=writes()[-1]
    assert sent[1]['kind']=='npc' and sent[1]['level']==4 and sent[1]['sheet']['char']['level']==4
    assert sent[1]['campaign_id']=='b' and sent[1]['sheet']['quimeraSystem']=='novo'
    visit('/ficha?id=new')
    page.locator('[data-key=pressure][data-delta="1"]').click()
    page.get_by_text('Testes',exact=True).click()
    page.locator('#testKind').select_option('group')
    page.locator('#addHelper').click()
    page.locator('[data-help=die]').fill('15')
    page.locator('[data-help=bond]').fill('2')
    page.locator('[data-help=hate]').fill('1')
    page.locator('#rollTest').click()
    assert 'Ajuda/Ódio 2' in page.locator('#result').inner_text()
    assert 'Pressão' in page.locator('#result').inner_text()
    page.locator('#testKind').select_option('opposed')
    page.locator('#cd').fill('999')
    page.locator('#rollTest').click()
    assert 'Adversário venceu' in page.locator('#result').inner_text()
    page.get_by_text('Resumo',exact=True).click()
    page.locator('#combat summary').click()
    page.locator('[data-act=again]').click()
    page.get_by_text('Poderes',exact=True).click()
    page.locator('[data-op=charge]').click()
    page.wait_for_timeout(900)
    saved=writes()[-1][1]['sheet']
    assert saved['chi']==1 and saved['combat']['spent']==1 and saved['combat']['extraActions']==1
    page.get_by_text('Atributos',exact=True).click()
    page.locator('[data-key=DES][data-delta="1"]').click()
    page.locator('[data-key=DES][data-delta="1"]').click()
    page.locator('#finishCreation').click()
    assert page.locator('[data-key=DES][data-delta="-1"]').is_disabled()
    page.wait_for_timeout(900)
    assert writes()[-1][1]['sheet']['creation']['closed']
    visit('/ficha?id=old&system=novo')
    assert writes()==[]
    assert not errors,errors
    print('Browser OK')
    browser.close()
