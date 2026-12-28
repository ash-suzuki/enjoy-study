"""End-to-end tests for the offline wardrobe, add-ons and portable saves."""
import io
import json
import os
from pathlib import Path
import shutil
import zipfile

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
site = os.getenv("QUIZ_URL", "http://localhost:4173/").rstrip("/") + "/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    page.set_default_timeout(6500)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    def act(name):
        return page.locator(f'[data-act="{name}"]').first

    def click(name):
        act(name).tap()
        page.wait_for_function("!busy")
        assert not errors, errors

    def download(name):
        with page.expect_download() as pending:
            click(name)
        return pending.value.path()

    def upload(selector, data, filename="test.json"):
        page.set_input_files(selector, {
            "name": filename, "mimeType": "application/octet-stream",
            "buffer": data if isinstance(data, bytes) else json.dumps(data).encode()
        })
        page.wait_for_function("!busy")
        assert not errors, errors

    page.goto(site)
    page.wait_for_selector(".launch")
    page.wait_for_function("!!navigator.serviceWorker.controller")
    assert page.evaluate("""async() => {
      const local={}, online={};
      await addLocalImages(local);
      await addRoomImages(online);
      for (const path of stageFiles) {
        if(await hashBytes(local[path])!==await hashBytes(online[path]))return false;
      }
      return true;
    }""")
    click("settings")
    click("reloadData")
    assert act("reload").is_visible()
    click("close")
    page.context.set_offline(True)
    page.goto(site + "addon-builder.html")
    page.wait_for_selector("#check")
    assert not errors, errors
    page.click("#check")
    assert page.is_disabled("#write")
    assert page.evaluate("""() => {
      const bad = ["x: 1\\nx: 1", "a: &name [1]\\nb: *name", "a: !tag {}", "items: []\\nunknown: false"];
      return bad.every(src=>{try{parseSource(src);return false}catch{return true}})
    }""")
    tpl = page.input_value("#yaml")
    page.select_option("#example", "medium")
    page.click("#insert")
    more = page.input_value("#yaml").split("items:")[1].replace("medium-", "outfit-")
    page.fill("#yaml", tpl + more)
    page.set_input_files("#pictures", sorted((ROOT/"assets/room").glob("outfit-*.webp")))
    page.click("#check")
    page.wait_for_selector("#write:enabled")
    assert page.locator(".goods button").count() == 8
    page.locator(".goods button").last.tap()
    assert page.locator(".placed img").is_visible()
    with page.expect_download() as addon_download:
        page.click("#write")
    pack = json.loads(addon_download.value.path().read_text())
    assert len(pack["assets"]) == 4
    assert set(pack["items"][0]["variants"]["cute"]) == {"name_html", "asset_id"}
    print("Offline workshop and layered preview OK")

    page.goto(site)
    page.wait_for_selector(".launch")
    assert page.evaluate("""() => {
      const all=[...coreCatalog().values()];
      return ["starter","shop","award"].map(source=>all.filter(it=>!it.alias && it.source===source).length);
    }""") == [4, 100, 124]
    assert page.evaluate("""() => {
      const user=profile("test"), run={badges:[],bonus:zeros()};
      axes.forEach((_,i)=>marks.forEach(m=>{user.stats[i]=m-1;count(user,run,i)}));
      validateInventory(user);
      return user.owned.length===124 && user.owned.every(id=>catalog(user).has(id))
    }""")
    # Earlier portable saves include a 22-file art set and the original five slots.
    assert page.evaluate("""async () => {
        const u=profile("前の版");
        u.dress=Object.fromEntries(oldSlots.map(s=>[s,"core/starter-"+s+"/pop"]));
        const files={"data.json":fflate.strToU8(JSON.stringify({version:1,scope:"player",player:u}))};
        const images={};await addRoomImages(images);
        const skin=images[starterFile("head",0)];
        for(const path of oldStageFiles) files[path]=skin;
        const index={format_version:1,app:"manabi-ai",app_version:2,lesson_version:1,previous:false,files:[]};
        for(const [path,bytes] of Object.entries(files))
            index.files.push({path,bytes:bytes.length,sha256:await hashBytes(bytes)});
        files["manifest.json"]=fflate.strToU8(JSON.stringify(index));
        const {data}=await readArchive(new Blob([fflate.zipSync(files,{level:0})]));
        return confirmImport(data,true,true)&&data.player.display.wand===starterId("wand",3)
                &&data.player.dress.outfit===starterId("outfit",3);
    }""")
    click("room")
    for width,height in [(320,568),(768,1024),(844,390),(1366,768),(390,844)]:
        page.set_viewport_size({"width":width,"height":height})
        assert page.evaluate("""()=>{
            const box=document.documentElement;
            const tiles=[...document.querySelectorAll('.swatch')];
            return box.scrollHeight===innerHeight&&box.scrollWidth===innerWidth&&tiles.length===20&&
                tiles.every(el=>el.clientWidth>=40&&el.clientHeight>=40);
        }"""),(width,height)
    click("rt:furnish")
    click("quickShop:wand")
    assert page.input_value("#kinds")=="wand"
    click("rt:shop")
    assert page.evaluate("""() => [...document.querySelectorAll(".goods button")].every(
           b=>b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1)""")
    click("selectItem:core/shop-head-0/cute")
    click("checkout")
    assert act("buy").is_disabled()
    click("close")
    click("rt:dress")
    for i in range(4):
        click(f"starter:{i}")
        page.evaluate("Promise.all([...document.querySelectorAll('.hero img')].map(i=>i.decode()))")
        assert page.locator(".hero img").count() == 5
        assert page.evaluate("i=>slots.every(s=>studio.draft[s]===starterId(s,i))",i)
        assert not act("wear").count()
        assert page.evaluate("!p.owned.length && !p.dress")
    click("resetDress")
    click("selectItem:core/starter-head/neutral")
    assert page.evaluate("studio.draft.head===null")
    click("resetDress")
    assert page.evaluate("studio.draft.head===starterId('head')")
    click("wear")
    page.reload()
    page.wait_for_selector(".launch")
    assert page.evaluate("p.dress.shoes===starterId('shoes')")
    assert page.evaluate("""() => {
        const u=profile("旧版");
        u.dress=Object.fromEntries(oldSlots.map(s=>[s,"core/starter-"+s+"/cool"]));
        const part="core/shop-bottom-0/cute";
        u.owned.push(part);
        u.dress.bottom=part;
        u.receipts=[{id:"1",when:123,item:part,pay:[128,0,0,0]}];
        validateInventory(u);
        const owned=catalog(u);
        if(u.display.wand!==starterId("wand",1)||u.dress.outfit!==starterId("outfit",0)||
           !owns(u,owned.get(u.dress.outfit))||!owns(u,owned.get(starterId("outfit",1)))||
           u.receipts[0].item!==part||upgradeRoom(u))return false;
        return [{left:u.display.wand},{wand:starterId("wand",2)},{desk:"core/shop-desk/cool"}].every(display=>{
           try{validateInventory({...u,display});return false}catch{return true}
        });
    }""")
    click("grade:6")
    click("mode:0")
    click("start")
    for i in range(31):
        click("pick:" + str(page.evaluate("r.rows.at(-1).opts.indexOf(r.rows.at(-1).q.ans[0])")))
        if i < 30:
            click("next")
    click("leave")
    click("quit")
    assert page.evaluate("p.owned.includes('0-0-0-0')")
    click("history")
    page.select_option("#hist-first", "1")
    assert not page.locator("#records button").count()
    click("clearFilters")
    assert page.locator("#records button").count()
    click("home")
    click("room")
    click("closet")
    page.select_option("#kinds","head")
    assert act("selectItem:0-0-0-0").is_visible()
    click("rt:shop")
    before = page.evaluate("p.coins")
    click("selectItem:core/shop-head-0/cute")
    click("checkout")
    assert page.locator(".pay input").first.input_value() == "64"
    assert page.locator(".pay label span").all_text_contents() == ["ルビー","サファイア","エメラルド","トパーズ"]
    assert "個" in page.locator("#needed").inner_text()
    assert page.evaluate("Promise.all([...document.querySelectorAll('.pay img')].map(i=>i.decode())).then(()=>true)")
    for amount in ["-1", "0.5", "65", "40"]:
        page.locator(".pay input").first.fill(amount)
        assert act("buy").is_disabled()
    page.locator(".pay input").nth(1).fill("48")
    click("buy")
    assert page.evaluate("p.receipts[0].pay") == [40,48,0,0]
    assert page.evaluate("p.coins[0]") == before[0]-40
    assert not act("checkout").count()
    click("ledger")
    assert "ジュエル" in page.locator("dialog h2").inner_text()
    assert page.locator("dialog .jewels").first.locator("b").all_text_contents() == list(map(str, before))
    click("close")
    page.select_option("#kinds","small")
    click("selectItem:core/shop-lamp/cute")
    click("checkout")
    click("buy")
    click("useItem")
    click("put")
    click("depth")
    assert page.evaluate("p.decor[0].front")
    page.keyboard.press("ArrowRight")
    page.wait_for_function("!busy && p.decor[0].x===986")
    box = page.locator("button.placed").bounding_box()
    page.mouse.move(box["x"]+10,box["y"]+10)
    page.mouse.down()
    page.mouse.move(box["x"]+65,box["y"]+45,steps=3)
    page.mouse.up()
    page.wait_for_function("!busy && p.decor[0].x>1036")
    pos = page.evaluate("p.decor[0].x")
    click("store")
    assert page.evaluate("p.decor[0].stored")
    click("put")
    assert page.evaluate("p.decor[0].x")==pos
    for i in range(2):
        click("selectItem:core/shop-lamp/cute")
        click("put")
    click("backward")
    click("selectItem:core/shop-lamp/cute")
    assert act("put").is_disabled()
    page.reload()
    page.wait_for_selector(".launch")
    assert page.evaluate("p.decor.length===3 && p.receipts.length===2")
    click("room")
    click("starter:0")
    click("selectItem:core/shop-wrist-0/cool")
    for i in range(3):
        click("checkout")
        click("buy")
    click("wear")
    assert page.evaluate("p.dress.wrist===starterId('wrist',1) && p.dress.outfit===starterId('outfit',0)")
    for category,item,slot in [
        ("wand","wand-0/cool","wand"),
        ("table","grimoire/cute","center"),
        ("fixed","desk/natural","desk"),
    ]:
        click("rt:shop")
        page.select_option("#kinds",category)
        click("selectItem:core/shop-"+item)
        click("checkout")
        click("buy")
        click("useItem")
        click("mount:"+slot)
        assert page.evaluate("slot=>p.display[slot]",slot)=="core/shop-"+item
    assert page.locator(".stage .staff img").count()==1
    assert page.evaluate("""() => {
       const all=catalog(p);
       for(const theme of series){
         const display={...p.display};
         for(const key of Object.keys(roomPatches)) display[key]="core/shop-"+key+"/"+theme;
         const placements=document.createElement("div");
         placements.innerHTML=displayHTML(all,display,true);
         if(placements.querySelectorAll(".fixture").length!==6)return false;
         for(const img of placements.querySelectorAll("img")){
            if(!stageFiles.includes(img.getAttribute('src')))return false;
         }
       }
       return true;
    }""")
    center=act("focusSlot:center").bounding_box()
    click("unmount:desk")
    assert act("focusSlot:center").bounding_box()==center
    assert page.evaluate("!p.display.desk && p.display.center==='core/shop-grimoire/cute'")
    click("mount:desk")
    click("focusSlot:wand")
    click("unmount:wand")
    assert page.locator(".stage .staff").count()==0
    click("mount:wand")
    click("focusSlot:center")
    click("mount:left")
    click("mount:right")
    assert page.evaluate("placedCount(p,p.display.center)===3")
    click("unmount:right")
    click("unmount:left")
    page.reload()
    page.wait_for_selector(".launch")
    assert page.evaluate("p.display.desk && p.display.wand && p.display.center && p.receipts.length===8")
    print("Sets, old saves, prize IDs, mixed payment, placement, wand, tabletop and reload OK")

    click("settings")
    click("packList")
    bad = json.loads(json.dumps(pack))
    bad["assets"][0]["sha256"] = "0"*64
    upload("#packFile", bad)
    assert not act("installPack").count()
    upload("#packFile", pack)
    click("installPack")
    click("close")
    click("room")
    click("rt:shop")
    page.select_option("#kinds","outfit")
    click("selectItem:sample/sample-outfit/cute")
    click("checkout")
    click("buy")
    click("useItem")
    click("wear")
    assert page.evaluate("p.dress.outfit==='sample/sample-outfit/cute'")
    click("home")
    click("settings")
    click("packList")
    click("switchPack:0")
    assert page.evaluate("p.addons[0].disabled")
    click("removePack:0")
    click("deletePack:0")
    assert page.evaluate("!p.addons[0].assets.length && p.dress.outfit.startsWith('sample/')")
    altered=json.loads(json.dumps(pack))
    a,b=altered["assets"][:2]
    altered["assets"][0]={**b,"asset_id":a["asset_id"]}
    upload("#packFile",altered)
    assert not act("installPack").count()
    upload("#packFile",pack)
    click("installPack")
    update = {**pack,"revision":2,"items":pack["items"][1:]}
    upload("#packFile",update)
    click("installPack")
    upload("#packFile",pack)
    assert not act("installPack").count()
    assert page.evaluate("catalog(p).get(p.dress.outfit).disabled && !!catalog(p).get(p.dress.outfit).src")
    click("close")
    click("settings")
    personal=download("archive-player")
    full=download("archive")
    with zipfile.ZipFile(personal) as z:
        assert "assets/room/hero.webp" in z.namelist()
        assert len([n for n in z.namelist() if n.startswith("assets/")])==page.evaluate("stageFiles.length")+4
        assert json.loads(z.read("data.json"))["scope"]=="player"
        buf=io.BytesIO()
        with zipfile.ZipFile(buf,"w") as bad:
            for n in z.namelist():
                bad.writestr(n,z.read(n)+(b" " if n=="data.json" else b""))
    upload("#import-player",buf.getvalue(),"bad.zip")
    assert not act("restore").count()
    click("close")
    click("players")
    page.fill("#name","ゆき")
    click("add")
    click("settings")
    page.set_input_files("#import-player",personal)
    click("restore")
    assert page.evaluate("state.players.length===2 && p.addons[0].revision===2 && p.receipts.length===9 && p.display.desk && p.display.center")
    click("settings")
    previous=download("archive-player")
    page.set_input_files("#import-player",previous)
    click("archiveUndo")
    click("restore")
    assert page.evaluate("p.name==='ゆき' && !p.dress && state.players[0].decor.length===3")
    click("settings")
    page.set_input_files("#import",full)
    click("restore")
    assert page.evaluate("state.players.length===1 && p.decor.length===3")
    click("room")
    page.evaluate("Promise.all([...document.querySelectorAll('.hero img')].map(i=>i.decode()))")
    assert not errors,errors
    print("Add-on validation, install, disable, deletion, updates and both ZIP scopes OK")
    browser.close()
