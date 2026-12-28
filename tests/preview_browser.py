"""Test the isolated preview in Chromium, in two tabs, no external page requests."""
from pathlib import Path
from urllib.parse import urlparse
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
    browser = pw.chromium.launch()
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
    visit(player,"/ficha?id=demo-lia")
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
    # Reopen every tab on mobile/tablet/desktop and check for horizontal overflow.
    for width in (320,360,390,768,1280):
        player.set_viewport_size({"width":width,"height":844})
        for label in ("Resumo","Testes","Atributos","Vantagens","Poderes","Inventário","Laços","Notas"):
            player.get_by_role("button",name=label,exact=True).click()
            assert player.evaluate("document.documentElement.scrollWidth") <= width+1, (width,label)
    visit(player,"/ficha?id=demo-renan")
    expect(player.locator("#attrs input").first).to_be_visible()
    assert player.locator("#connection").count()==0
    assert not errors, errors
    assert not blocked, blocked
    print("PASS: two tabs, role isolation, draft, conflict, widths 320–1280 and classic route")
    browser.close()
