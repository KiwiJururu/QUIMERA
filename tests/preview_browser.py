"""Test the isolated preview in Chromium, in two tabs, no external page requests."""
from pathlib import Path
from urllib.parse import urlparse, parse_qs
import os
from playwright.sync_api import sync_playwright, expect

dist = Path(__file__).resolve().parents[1] / "dist"
def serve(route):
    url = urlparse(route.request.url)
    if url.hostname != "local.test":
        route.abort()
        return
    path = {"/":"index.html","/ficha":"sheet.html"}.get(url.path,url.path.lstrip("/"))
    file = dist / path
    if file.is_file():
        route.fulfill(path=file)
    else:
        route.fulfill(status=404)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("QUIMERA_CHROMIUM") or None)
    ctx = browser.new_context(viewport={"width":390,"height":844}, accept_downloads=True)
    ctx.route("**/*",serve)
    master, player = ctx.new_page(), ctx.new_page()
    errors=[]
    blocked=[]
    for p in (master,player):
        p.on("pageerror",lambda e:errors.append(str(e)))
        p.on("request",lambda r:blocked.append(r.url) if urlparse(r.url).hostname!="local.test" else None)
        p.on("dialog",lambda d:d.accept())
        p.set_default_timeout(6000)
    def visit(p,path):
        p.goto("http://local.test"+path)
    visit(master,"/?campaign=demo-novo")
    expect(master.locator(".turns")).to_be_visible()
    visit(player,"/")
    player.get_by_role("button",name="Ver como jogador").click()
    visit(player,"/?campaign=demo-novo")
    expect(player.locator("[data-tab=players]")).to_be_visible()
    assert player.locator(".turns,[data-secret],[data-quick]").count()==0
    assert "Guardião" not in player.locator("body").inner_text()
    # The other tab keeps its own simulated role even after a reload.
    master.reload()
    expect(master.locator(".turns")).to_be_visible()
    # NPC no NP 1: o controle aparece mesmo quando não é possível descer.
    visit(master,"/ficha?id=demo-guardiao")
    expect(master.locator("#npcLevelEditor")).to_be_visible()
    expect(master.get_by_role("button",name="Reduzir NP",exact=True)).to_be_disabled()
    npc_before=master.evaluate('JSON.parse(localStorage.getItem("quimera-preview-fixture-v1")).characters.find(c=>c.id==="demo-guardiao").sheet')
    master.get_by_role("button",name="Aumentar NP",exact=True).click()
    expect(master.locator("#sync")).to_have_text("Salvo ✓")
    expect(master.locator("#identity")).to_contain_text("NP 2")
    master.reload()
    master.get_by_role("button",name="Atributos",exact=True).click()
    expect(master.locator("#npcLevelEditor")).to_be_visible()
    assert master.locator("#advance,#rollbackNP").count()==0
    expect(master.get_by_role("button",name="Reduzir NP",exact=True)).to_be_enabled()
    master.get_by_role("button",name="Reduzir NP",exact=True).click()
    expect(master.locator("#sync")).to_have_text("Salvo ✓")
    npc_after=master.evaluate('JSON.parse(localStorage.getItem("quimera-preview-fixture-v1")).characters.find(c=>c.id==="demo-guardiao")')
    assert npc_after["level"]==1 and npc_after["sheet"]==npc_before
    visit(player,"/ficha?id=demo-lia")
    assert player.locator("#npcLevelEditor").count()==0
    visit(master,"/ficha?id=demo-lia")
    expect(player.get_by_role("button",name="Reduzir Vida")).to_be_enabled()
    expect(master.get_by_role("button",name="Reduzir Vida")).to_be_enabled()
    master.get_by_role("button",name="Reduzir Vida").click()
    expect(master.locator("#sync")).to_have_text("Salvo ✓")
    expect(player.locator("#sync")).to_have_text("Atualizado")
    assert player.evaluate('JSON.parse(localStorage.getItem("quimera-preview-fixture-v1")).characters.find(c=>c.id==="demo-lia").sheet.resources.pv')==7
    # Remote update while the player has uncommitted edits. Perform both operations
    # in one browser turn so the auto-save timer cannot race ahead of the fixture.
    player.get_by_role("button",name="Notas",exact=True).click()
    player.evaluate("""async () => {
      const r=document.body.querySelector('div').shadowRoot;
      const textarea=r.querySelector('#notes');
      textarea.value='Rascunho do jogador';
      textarea.dispatchEvent(new Event('input'));
      const {data}=await db.from('characters').select('*').eq('id','demo-lia').single();
      data.sheet.char.notes='Versão salva externa';
      await db.from('characters').update({sheet:data.sheet}).eq('id','demo-lia');
    }""")
    expect(player.locator("#sync")).to_have_text("Conflito")
    expect(player.locator("#notes")).to_have_value("Rascunho do jogador")
    with player.expect_download() as download:
        player.get_by_role("button",name="Baixar rascunho").click()
    assert download.value.suggested_filename=="quimera-rascunho-demo-lia.json"
    player.get_by_role("button",name="Reabrir ficha salva").click()
    expect(player.get_by_role("button",name="Notas",exact=True)).to_be_visible()
    player.get_by_role("button",name="Notas",exact=True).click()
    expect(player.locator("#notes")).to_have_value("Versão salva externa")
    # Etapa 15 — consulta de status sem escrita, agrupamento hierárquico e orçamento.
    player.get_by_role("button",name="Resumo",exact=True).click()
    def fixture(p):
        return p.evaluate('JSON.parse(localStorage.getItem("quimera-preview-fixture-v1"))')
    saved_before=fixture(player)
    expect(player.locator(".learning-summary")).to_contain_text("Criação · restante")
    assert player.locator(".status-detail").count()==1
    assert player.locator(".resource-card .status-detail").count()==0
    expect(player.locator("#statusDetails")).not_to_have_attribute("open","")
    expect(player.locator("#statusDetails > summary")).to_contain_text("Detalhes dos status")
    player.locator("#statusDetails > summary").click()
    expect(player.locator('[data-status-section=pv]')).to_contain_text("1 Regresso em perícias físicas")
    expect(player.locator('[data-status-section=pv] .current-stage')).to_contain_text("Saudável")
    expect(player.locator('[data-status-section=ps]')).to_contain_text("Reflexo Mental")
    expect(player.locator('[data-status-section=pd]')).to_contain_text("Superaquecimento")
    for key in ("pv","ps","pd"):
        expect(player.locator('[data-status-section='+key+']')).to_be_visible()
    player.get_by_role("button",name="Atributos",exact=True).click()
    player.get_by_role("button",name="Resumo",exact=True).click()
    expect(player.locator("#statusDetails")).to_have_attribute("open","")
    assert saved_before==fixture(player)
    player.get_by_role("button",name="Vantagens",exact=True).click()
    assert player.locator("[data-perk-attr]").count()==8
    assert player.locator("[data-perk-attr=CON] [data-group]").count()==4
    assert player.locator("[data-perk-attr=LIN]").count()==0
    player.locator("[data-perk-attr=CON] > summary").click()
    player.locator('[data-group="Dama de Aço"] > summary').click()
    expect(player.get_by_text("Luta no Chão",exact=True)).to_be_visible()
    player.locator("#perkSearch").fill("Ataque Poderoso")
    expect(player.get_by_text("Ataque Poderoso",exact=True)).to_be_visible()
    assert player.locator("[data-perk-attr]").count()==1
    player.locator("#perkSearch").fill("")
    expect(player.get_by_text("Luta no Chão",exact=True)).to_be_visible()
    player.locator("#tree").select_option("DES")
    assert player.locator("[data-perk-attr]").count()==1
    assert player.locator("[data-perk-attr=DES] [data-group]").count()==4
    player.locator("#tree").select_option("ALL")
    # New sheet: entering a budget does not modify any pre-existing row.
    visit(player,"/?campaign=demo-novo")
    player.locator("#newPlayerChar").click()
    player.locator("#charName").fill("Teste orçamento")
    player.locator("#creationPA").fill("10")
    expect(player.locator("#creationPAHint")).to_contain_text("15 PA")
    player.locator("#origin").select_option("Espírito")
    expect(player.locator("#creationPAHint")).to_contain_text("10 PA")
    player.locator("#origin").select_option("Humano")
    expect(player.locator("#creationPAHint")).to_contain_text("15 PA")
    player.locator("#saveChar").click()
    expect(player.locator("#identity")).to_contain_text("Teste orçamento")
    new_id=parse_qs(urlparse(player.url).query)["id"][0]
    def new_sheet():
        return next(c["sheet"] for c in fixture(player)["characters"] if c["id"]==new_id)
    assert new_sheet()["creation"]["extra"]==15
    assert new_sheet()["char"]["pa"]==0
    player.get_by_role("button",name="Gerenciar PA e atributos").click()
    player.locator("#creationRemaining").fill("0")
    player.get_by_role("button",name="Salvar saldo").click()
    expect(player.locator("#sync")).to_have_text("Salvo ✓")
    player.reload()
    expect(player.locator(".learning-summary")).to_contain_text("0")
    player.get_by_role("button",name="Atributos",exact=True).click()
    player.locator("#creationRemaining").fill("12")
    player.get_by_role("button",name="Salvar saldo").click()
    expect(player.locator("#sync")).to_have_text("Salvo ✓")
    assert new_sheet()["creation"]["extra"]==12
    assert new_sheet()["char"]["pa"]==0
    # Crucial: no reload. Opening at zero used to leave the game pool selected.
    expect(player.locator("#creationRemaining")).to_have_value("12")
    player.get_by_role("button",name="Testes",exact=True).click()
    expect(player.locator("#pool")).to_have_value("creation")
    player.locator("[data-buy]").first.click()
    expect(player.locator("#sync")).to_have_text("Salvo ✓")
    assert new_sheet()["creation"]["extra"]==10 and new_sheet()["char"]["pa"]==0
    player.locator("[data-refund]").first.click()
    expect(player.locator("#sync")).to_have_text("Salvo ✓")
    assert new_sheet()["creation"]["extra"]==12
    player.get_by_role("button",name="Atributos",exact=True).click()
    # Turn the base two points into 4 CON using two negative FOR points.
    for _ in range(2):
        player.locator('[data-key=FOR][data-delta="-1"]').click()
    for _ in range(4):
        player.locator('[data-key=CON][data-delta="1"]').click()
    player.get_by_role("button",name="Vantagens",exact=True).click()
    player.locator("[data-perk-attr=CON] > summary").click()
    player.locator('[data-group="Dama de Aço"] > summary').click()
    player.locator('[data-group="Dama de Aço"] .skill').first.locator("[data-perk]").click()
    expect(player.locator("#sync")).to_have_text("Salvo ✓")
    assert len(new_sheet()["advantages"])==1 and new_sheet()["creation"]["extra"]==12
    expect(player.locator('[data-group="Dama de Aço"] [data-undo]')).to_be_visible()
    player.locator("#mine").check()
    assert player.locator("[data-perk-attr]").count()==1
    expect(player.get_by_text("Luta no Chão",exact=True)).to_be_visible()
    player.locator('[data-group="Dama de Aço"] [data-undo]').click()
    expect(player.locator("#sync")).to_have_text("Salvo ✓")
    assert new_sheet()["advantages"]==[]
    player.locator("#mine").uncheck()
    # Pontos negativos acumulados: FOR -2 e DES -3 perfazem -5 no total.
    player.get_by_role("button",name="Atributos",exact=True).click()
    expect(player.locator("#negativeBudget")).to_contain_text("2/5")
    for _ in range(3):
        player.locator('[data-key=DES][data-delta="-1"]').click()
    expect(player.locator("#negativeBudget")).to_contain_text("5/5")
    for key in ("FOR","DES","CAR","ESP","PER","INT"):
        expect(player.locator('[data-key='+key+'][data-delta="-1"]')).to_be_disabled()
    # Ainda pode devolver um ponto de atributo positivo.
    expect(player.locator('[data-key=CON][data-delta="-1"]')).to_be_enabled()
    player.locator('[data-key=DES][data-delta="1"]').click()
    expect(player.locator("#negativeBudget")).to_contain_text("4/5")
    expect(player.locator('[data-key=CAR][data-delta="-1"]')).to_be_enabled()
    player.locator('[data-key=CAR][data-delta="-1"]').click()
    expect(player.locator("#negativeBudget")).to_contain_text("5/5")
    expect(player.locator('[data-key=CAR][data-delta="-1"]')).to_be_disabled()
    expect(player.locator("#sync")).to_have_text("Salvo ✓")
    assert new_sheet()["attrs"]["FOR"]==-2 and new_sheet()["attrs"]["DES"]==-2 and new_sheet()["attrs"]["CAR"]==-1
    player.reload()
    player.get_by_role("button",name="Atributos",exact=True).click()
    expect(player.locator("#negativeBudget")).to_contain_text("5/5")
    expect(player.locator('[data-key=PER][data-delta="-1"]')).to_be_disabled()

    # Etapa 17: toque nos efeitos passivos e consulte-os no painel do mestre.
    player.get_by_role("button",name="Resumo",exact=True).click()
    balloon=player.locator('.active-effect[data-effect="attr:CAR"]')
    expect(balloon).to_be_visible()
    expect(balloon.locator("p")).not_to_be_visible()
    before_reminders=fixture(player)
    balloon.locator("summary").click()
    expect(balloon.locator("p")).to_contain_text("não pode acalmar a Pressão de aliados")
    expect(balloon.locator("p")).to_be_visible()
    player.get_by_role("button",name="Atributos",exact=True).click()
    player.get_by_role("button",name="Resumo",exact=True).click()
    expect(balloon).to_have_attribute("open","")
    assert fixture(player)==before_reminders
    visit(master,"/?campaign=demo-novo")
    panel=master.locator("#novoReminders")
    expect(panel).to_be_visible()
    panel.locator(":scope > summary").click()
    card=panel.locator(".reminder-player").filter(has_text="Teste orçamento")
    card.locator(":scope > summary").click()
    effect=card.locator(".reminder-effect").filter(has_text="Antipático")
    effect.locator("summary").click()
    expect(effect.locator("p")).to_contain_text("não pode acalmar a Pressão de aliados")
    expect(effect.locator("p")).to_be_visible()
    note=card.get_by_role("textbox",name="Lembrete privado")
    note.fill("Lembrar do pacto <privado>")
    expect(card.locator(".reminder-save")).to_contain_text("Salvo neste navegador")
    assert fixture(master)==before_reminders
    master.reload()
    panel.locator(":scope > summary").click()
    card.locator(":scope > summary").click()
    expect(note).to_have_value("Lembrar do pacto <privado>")
    lia=panel.locator(".reminder-player").filter(has=master.get_by_text("Lia",exact=True))
    lia.locator(":scope > summary").click()
    expect(lia.get_by_role("textbox",name="Lembrete privado")).to_have_value("")
    visit(player,"/?campaign=demo-novo")
    assert player.locator("#novoReminders").count()==0
    assert "Lembrar do pacto" not in player.locator("body").inner_text()
    visit(master,"/?campaign=demo-classico")
    assert master.locator("#novoReminders").count()==0
    assert fixture(player)==before_reminders

    # All previously existing rows must remain byte-for-byte equal to our checkpoint.
    existing=fixture(player)["characters"]
    assert all(next(c for c in existing if c["id"]==old["id"])==old for old in saved_before["characters"])
    # Etapa 18 — dados físicos são o padrão; ativar a rolagem NÃO grava a ficha.
    visit(player,"/ficha?id="+new_id)
    expect(player.locator("#digitalRolls")).not_to_be_checked()
    player.get_by_role("button",name="Testes",exact=True).click()
    expect(player.locator("#testFormula")).to_contain_text("1d20")
    assert player.locator("#rollTest").count()==0
    before_dice=fixture(player)
    player.locator("#cd").fill("10")
    player.locator(".physical-dice > summary").click()
    player.locator("[data-physical-die]").fill("12")
    player.locator("#physicalTest").click()
    expect(player.locator("#result")).to_contain_text("10 Sucesso")
    assert fixture(player)==before_dice
    player.locator("#digitalRolls").check()
    expect(player.locator("#rollTest")).to_be_visible()
    player.reload()
    expect(player.locator("#digitalRolls")).to_be_checked()
    player.get_by_role("button",name="Testes",exact=True).click()
    player.locator("#digitalRolls").uncheck()
    assert player.locator("#rollTest").count()==0
    assert fixture(player)==before_dice
    player.locator("#attackMode").select_option("melee")
    player.locator("#registerTableTest").click()
    expect(player.locator("#sync")).to_have_text("Salvo ✓")
    expect(player.locator("#result")).to_contain_text("Teste físico registrado")
    assert new_sheet()["combat"]["spent"]==1

    # Poderes: opções do PDF, custo, persistência e edição sem cobrança duplicada.
    player.get_by_role("button",name="Poderes",exact=True).click()
    player.get_by_role("button",name="Criar habilidade").click()
    player.locator('[name="name"]').fill("Chamas")
    player.locator(".extra-group > summary").first.click()
    player.locator('[name="extra-damage"]').fill("1")
    player.locator(".extra-group > summary").nth(1).click()
    player.locator('[name="extra-condition"]').fill("1")
    player.locator('[name="extraNotes"]').fill("Condição Em Chamas")
    player.locator('[name="free"]').check()
    expect(player.locator("#learn")).to_have_text("Aprender · 3 PA")
    player.locator("#learn").click()
    expect(player.locator("#sync")).to_have_text("Salvo ✓")
    assert new_sheet()["creation"]["extra"]==9
    power=new_sheet()["powers"][0]
    assert power["extras"]=={"damage":1,"condition":1}
    assert power["simple"]==1 and power["tactical"]==1
    player.reload()
    player.get_by_role("button",name="Poderes",exact=True).click()
    player.locator(".power-extra-summary > summary").click()
    expect(player.locator(".power-extra-summary")).to_contain_text("Aplicar condição no acerto")
    expect(player.locator(".power-extra-summary")).to_contain_text("Condição Em Chamas")
    player.get_by_role("button",name="Editar ou evoluir").click()
    expect(player.locator('[name="extra-damage"]')).to_have_value("1")
    expect(player.locator("#learn")).to_have_text("Evoluir · 0 PA")
    player.locator("#learn").click()
    expect(player.locator("#sync")).to_have_text("Salvo ✓")
    assert new_sheet()["creation"]["extra"]==9
    # Avanço acidental: confirme o gasto, recarregue e desfaça com o recibo salvo.
    player.get_by_role("button",name="Atributos",exact=True).click()
    for _ in range(8):
        player.locator('[data-key=pa][data-delta="1"]').click()
    player.locator("#advance").click()
    expect(player.locator("#sync")).to_have_text("Salvo ✓")
    assert new_sheet()["char"]["level"]==2 and new_sheet()["char"]["pa"]==0
    player.reload()
    player.get_by_role("button",name="Atributos",exact=True).click()
    expect(player.locator("#rollbackNP")).to_contain_text("devolve 8 PA")
    player.locator("#rollbackNP").click()
    expect(player.locator("#sync")).to_have_text("Salvo ✓")
    assert new_sheet()["char"]["level"]==1 and new_sheet()["char"]["pa"]==8
    assert new_sheet()["creation"]["extra"]==9
    assert new_sheet()["npAdvances"]==[]
    assert player.locator("#rollbackNP").count()==0
    assert all(next(c for c in fixture(player)["characters"] if c["id"]==old["id"])==old for old in saved_before["characters"])
    visit(master,"/?campaign=demo-novo")
    master.locator("[data-secret]").first.click()
    expect(master.locator("#secretDigital")).not_to_be_checked()
    expect(master.locator("#secretPhysical")).to_be_visible()
    for field in master.locator("#secretDice [data-physical-die]").all():
        field.fill("1")
    master.locator("#secretRoll button[type=submit]").click()
    expect(master.locator("#secretResult")).to_contain_text("Total")
    master.locator("#secretDigital").check()
    expect(master.locator("#secretPhysical")).not_to_be_visible()
    expect(master.locator("#secretRoll button[type=submit]")).to_have_text("Rolar em segredo")
    visit(player,"/ficha?id=demo-lia")
    # Reopen every tab on mobile/tablet/desktop and check for horizontal overflow.
    for width in (320,360,390,768,1280):
        player.set_viewport_size({"width":width,"height":844})
        for label in ("Resumo","Testes","Atributos","Vantagens","Poderes","Inventário","Laços","Notas"):
            player.get_by_role("button",name=label,exact=True).click()
            if label=="Resumo":
                if player.locator("#statusDetails").get_attribute("open") is None: player.locator("#statusDetails > summary").click()
            elif label=="Vantagens":
                if player.locator("[data-perk-attr=CON]").get_attribute("open") is None: player.locator("[data-perk-attr=CON] > summary").click()
                if player.locator('[data-group="Dama de Aço"]').get_attribute("open") is None: player.locator('[data-group="Dama de Aço"] > summary').click()
            assert player.evaluate("document.documentElement.scrollWidth") <= width+1, (width,label)
    visit(player,"/ficha?id=demo-renan")
    expect(player.locator("#attrs input").first).to_be_visible()
    assert player.locator("#connection").count()==0
    assert not errors, errors
    assert not blocked, blocked
    print("PASS: two tabs, role isolation, draft, conflict, widths 320–1280 and classic route")
    browser.close()

