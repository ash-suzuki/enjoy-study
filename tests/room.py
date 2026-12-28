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

    def pay(i=0):
        click("payWith:"+str(i))
        click("buy")

    def check_tabs(labels):
        assert not page.locator('.wardrobe select').count()
        assert page.locator('[role="tab"]').evaluate_all("""els=>els.map(el=>{
            const copy=el.cloneNode(true);
            copy.querySelectorAll("rt,.sr").forEach(e=>e.remove());
            return copy.textContent;
        })""")==labels
        assert page.locator('[role="tab"][aria-selected="true"]').count()==1
        assert page.evaluate("""()=>[...document.querySelectorAll('[role="tab"]')].every(el=>
            el.clientWidth>=40 && el.clientHeight>=40 &&
            el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1)""")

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
      return ["starter","shop","award"].map(source=>all.filter(it=>!it.disabled && it.source===source).length);
    }""") == [4, 40, 124]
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
    assert page.locator(".room-dock img").count() == 3 and not page.locator(".wardrobe").count()
    assert page.evaluate("""async () => {
        await Promise.all([...document.querySelectorAll('.room-dock img')].map(img=>img.decode()));
        const all=cardsFor("shop","all");
        return all.every(it=>!it.width || ["wand","table","desk","sofa"].includes(it.surface))
          && [...studio.all.values()].every(it=>it.source!=="award"||!it.width||allowedAt(it,onTable(it)?"left":it.surface))
          && all.filter((it,i)=>i%4===0).map(it=>priceOf(it)/2).join(",")==="64,128,256,512,384,32,96,160,768,1280";
    }""")
    # Sample each contact patch in the shared usable ellipse, inside the
    # painted border of both table designs. Check adjacent artwork too.
    assert page.evaluate("""() => {
        const holder=document.createElement("div"), all=studio.all;
        const types=["plant","grimoire","lamp"];
        const contacts={
          plant:[[.3,.94],[.7,.94],[.5,1]],
          lamp:[[.22,.915],[.78,.915],[.5,1]],
          grimoire:[[.18,.93],[.71,.99]],
        };
        for(const variant of [null,...series]) {
          for(let n=0;n<27;n++){
            const display=variant?{desk:"core/shop-desk/"+variant}:{};
            tableSlots.forEach((slot,i)=>{
              const shape=types[Math.floor(n/3**i)%3];
              display[slot]="core/shop-"+shape+"/"+(variant||"cute");
            });
            holder.innerHTML=displayHTML(all,display);
            const props=holder.querySelectorAll(".prop");
            if(props.length!==3)return false;
            let end=0;
            for(const [i,el] of props.entries()){
              const shape=all.get(display[tableSlots[i]]).shape;
              const x=parseFloat(el.style.left)*16, y=parseFloat(el.style.top)*12;
              const w=parseFloat(el.style.width)*16, h=parseFloat(el.style.height)*12;
              if(x<end+5)return false;
              end=x+w;
              for(const [u,v] of contacts[shape]){
                const dx=x+u*w-280, dy=y+v*h-840+0.045*dx;
                if((dx/198)**2+(dy/40)**2>=1)return false;
              }
            }
          }
        }
        return true;
    }""")
    print("5 tables × 27 combinations of props within the tabletop, no overlap")
    click("zoom")
    assert page.evaluate("studio.zoom")
    click("rt:dress")
    assert page.evaluate("!studio.zoom")
    click("rt:close")
    assert page.locator(".room-dock").is_visible()
    click("rt:dress")
    parts=["wrist","head","shoes","outfit"]
    assert page.locator('[role="tab"]').evaluate_all("els=>els.map(e=>e.dataset.act)") == ["part:"+part for part in parts]
    check_tabs(["腕飾り","髪飾り","靴","服"])
    assert not page.locator('#themes,#kinds,[data-act^="starter:"]').count()
    for width,height in [(320,568),(768,1024),(844,390),(1366,768),(390,844)]:
        page.set_viewport_size({"width":width,"height":height})
        page.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
        assert page.evaluate("""()=>{
            const box=document.documentElement;
            const tabs=[...document.querySelectorAll('[role="tab"]')];
            const cards=[...document.querySelectorAll('.garment')];
            return box.scrollHeight===innerHeight && box.scrollWidth===innerWidth &&
                !app.scrollTop && !app.scrollLeft && tabs.length===4 && cards.length===6 &&
                [...tabs,...cards].every(el=>el.clientWidth>=40 && el.clientHeight>=40 &&
                    el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1);
        }"""),(width,height)
    act("part:wrist").focus()
    for key,part in [("ArrowRight","head"),("End","outfit"),("ArrowRight","wrist"),("ArrowLeft","outfit"),("Home","wrist")]:
        page.keyboard.press(key)
        page.wait_for_function("!busy")
        assert act("part:"+part).get_attribute("aria-selected")=="true"
        assert page.evaluate("document.activeElement.dataset.act")=="part:"+part
    page.keyboard.press("Escape")
    assert not page.locator(".wardrobe").count()
    click("rt:furnish")
    assert not act("focusSlot:book").count() and not act("focusSlot:bed").count()
    check_tabs(["すべて","杖","小物","テーブル","ソファ"])
    click("quickShop:wand")
    assert page.evaluate("studio.kind==='items' && studio.all.get(studio.chosen).surface==='wand'")
    check_tabs(["腕飾り","髪飾り","靴","服","アイテム"])
    assert page.locator('.goods button').count()==24
    act("part:items").focus()
    page.keyboard.press("Home")
    page.wait_for_function("!busy")
    assert page.evaluate("studio.kind==='wrist'")
    for part in parts:
        click("part:"+part)
        assert page.locator('.goods button').count()==4
        assert page.evaluate("()=>[...document.querySelectorAll('.goods button')].every(b=>studio.all.get(b.dataset.act.slice(11)).kind===studio.kind)")
    click("part:head")
    assert page.evaluate("""() => [...document.querySelectorAll(".goods button")].every(
           b=>b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1)""")
    click("selectItem:core/shop-head-0/cute")
    click("checkout")
    assert act("buy").is_disabled()
    assert page.locator('.pay button:disabled').count()==4
    assert not page.locator('.pay input').count()
    click("close")
    click("rt:dress")
    for i,(part,theme) in enumerate(zip(parts,["cool","cute","natural","pop"])):
        click("part:"+part)
        assert page.locator('[role="tabpanel"]').get_attribute("aria-labelledby")=="part-"+part
        assert page.locator('.garment[data-act^="selectItem:"]').count()==5
        assert page.evaluate("""part=>[...document.querySelectorAll('.garment[data-act^="selectItem:"]')]
          .every(b=>studio.all.get(b.dataset.act.slice(11)).kind===part)""",part)
        assert act("removePart").count()==int(part!="outfit")
        click("selectItem:core/shop-"+part+"-0/"+theme)
        page.evaluate("Promise.all([...document.querySelectorAll('.hero img')].map(i=>i.decode()))")
        assert page.locator(".hero img").count() == 5
        assert page.locator(".part-tabs .lock").count()==i+1
        assert page.evaluate("pendingItem().kind")==part
        assert not act("wear").count()
        assert page.evaluate("!p.owned.length && !p.dress")
    click("part:head")
    click("rt:dress")
    assert page.evaluate("wardrobeOrder.every((s,i)=>studio.draft[s]===starterId(s,[1,0,2,3][i]))")
    assert page.evaluate("pendingItem().kind==='head'")
    click("removePart")
    assert page.evaluate("studio.draft.head===null && studio.draft.outfit===starterId('outfit',3)")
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
    assert page.evaluate("""() => {
        const u=profile("改装前");
        u.roomVersion=2;
        u.owned=["core/shop-book/cute","core/shop-lamp/cute","core/shop-bed/cute"];
        u.receipts=u.owned.map((item,i)=>({id:String(i),when:10,item,pay:[[192,64,384][i],0,0,0]}));
        u.display={book:u.owned[0],left:u.owned[1],bed:u.owned[2]};
        u.decor=[{item:u.owned[1],x:108,y:650,id:"2",front:false,stored:false}];
        validateInventory(u);
        return !u.decor.length && Object.keys(u.display).join()==="left" &&
          !upgradeRoom(u) && u.receipts.length===3 && u.display.left===u.owned[1];
    }""")
    click("grade:6")
    click("mode:0")
    click("start")
    for i in range(48):
        click("pick:" + str(page.evaluate("r.rows.at(-1).opts.indexOf(r.rows.at(-1).q.ans[0])")))
        if i < 47:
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
    click("rt:dress")
    click("part:head")
    assert act("selectItem:0-0-0-0").is_visible()
    click("rt:shop")
    click("part:head")
    before = page.evaluate("p.coins")
    click("selectItem:core/shop-head-0/cute")
    click("checkout")
    assert act("buy").is_disabled()
    assert page.locator(".pay .value").all_text_contents()==["128","256","256","256"]
    assert page.locator(".pay img").evaluate_all("imgs=>imgs.map(img=>img.alt)") == ["ルビー","サファイア","エメラルド","トパーズ"]
    assert page.evaluate("Promise.all([...document.querySelectorAll('.pay img')].map(i=>i.decode())).then(()=>true)")
    assert act("payWith:3").is_disabled()==(before[3]<256)
    click("payWith:0")
    assert act("buy").is_enabled() and act("payWith:0").get_attribute("aria-pressed")=="true"
    click("close")
    assert page.evaluate("p.coins")==before
    click("checkout")
    assert act("buy").is_disabled()
    assert page.evaluate("""()=>{
        const u=profile("支払い"),it=order.item;
        u.coins=[104,48,0,0];
        if ([null,-1,4,[104,48,0,0],0,1].some(i=>buy(u,it,i,"test"))) return false;
        u.coins=[0,256,0,0];
        if(!buy(u,it,1,"test")||u.coins.some(Boolean)||buy(u,it,1,"test"))return false;
        u.receipts[0].pay=[104,48,0,0];
        validateInventory(u);
        return true;
    }""")
    pay()
    assert page.evaluate("p.receipts[0].pay") == [128,0,0,0]
    assert page.evaluate("p.coins") == [before[0]-128,*before[1:]]
    assert not act("checkout").count()
    click("ledger")
    assert "ジュエル" in page.locator("dialog h2").inner_text()
    assert page.locator("dialog .jewels").first.locator("b").all_text_contents() == list(map(str, before))
    click("close")
    click("part:items")
    click("selectItem:core/shop-lamp/cute")
    click("checkout")
    pay()
    click("useItem")
    assert not act("put").count()
    assert page.evaluate("studio.kind==='table' && p.display.left==='core/shop-lamp/cute'")
    for where in ["center","right"]:
        click("mount:"+where)
    assert page.evaluate("placedCount(p,p.display.left)===3")
    click("unmount:center")
    click("unmount:right")
    page.reload()
    page.wait_for_selector(".launch")
    assert page.evaluate("p.display.left==='core/shop-lamp/cute' && p.receipts.length===2")
    click("room")
    click("rt:dress")
    for part in parts:
        click("part:"+part)
        click("selectItem:core/shop-"+part+"-0/"+("cool" if part=="wrist" else "cute"))
    click("part:wrist")
    for i in range(3):
        click("checkout")
        pay()
    click("wear")
    assert page.evaluate("p.dress.wrist===starterId('wrist',1) && p.dress.outfit===starterId('outfit',0)")
    for category,item,slot in [
        ("wand","wand-0/cool","wand"),
        ("table","grimoire/cute","center"),
        ("desk","desk/natural","desk"),
    ]:
        click("rt:shop")
        click("part:items")
        click("selectItem:core/shop-"+item)
        click("checkout")
        pay()
        click("useItem")
        assert page.evaluate("studio.kind")==category
        assert page.evaluate("slot=>p.display[slot]",slot)=="core/shop-"+item
    assert page.locator(".stage .staff img").count()==1
    assert not page.locator('.tabletop').count()
    assert not act("selectItem:core/shop-grimoire/cute").count()
    click("part:table")
    assert not act("selectItem:core/shop-desk/natural").count()
    click("selectItem:core/shop-grimoire/cute")
    assert page.locator('.tabletop button').count()==3
    assert not act("unmount:desk").count()
    click("part:desk")
    click("selectItem:core/shop-desk/natural")
    assert page.evaluate("""() => {
       const all=catalog(p);
       for(const theme of series){
         const display={...p.display};
         for(const key of Object.keys(roomPatches)) display[key]="core/shop-"+key+"/"+theme;
         const placements=document.createElement("div");
         placements.innerHTML=displayHTML(all,display,true);
         if(placements.querySelectorAll(".fixture").length!==5)return false;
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
    click("zoom")
    click("focusSlot:wand")
    click("unmount:wand")
    assert page.locator(".stage .staff").count()==0
    click("mount:wand")
    click("zoom")
    click("focusSlot:center")
    click("mount:left")
    click("mount:right")
    assert page.evaluate("placedCount(p,p.display.center)===3")
    # The shop previews and places the same replacement even on a full table.
    click("rt:shop")
    click("part:items")
    click("selectItem:core/shop-lamp/cute")
    assert "交換" in act("useItem").inner_text()
    assert page.evaluate("p.display.center==='core/shop-grimoire/cute'")
    click("useItem")
    assert page.evaluate("p.display.center==='core/shop-lamp/cute' && placedCount(p,p.display.left)===2")
    click("rt:shop")
    click("part:items")
    click("selectItem:core/shop-lamp/cute")
    click("useItem")
    assert page.evaluate("placedCount(p,p.display.center)===1")
    click("unmount:center")
    click("selectItem:core/shop-grimoire/cute")
    click("mount:center")
    click("unmount:right")
    click("unmount:left")
    page.reload()
    page.wait_for_selector(".launch")
    assert page.evaluate("p.display.desk && p.display.wand && p.display.center && p.receipts.length===8")
    print("Sets, old saves, prize IDs, single-jewel payments, placement, wand, tabletop and reload OK")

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
    click("part:outfit")
    click("selectItem:sample/sample-outfit/cute")
    click("checkout")
    pay()
    click("useItem")
    assert act("part:outfit").get_attribute("aria-selected")=="true"
    assert act("selectItem:sample/sample-outfit/cute").get_attribute("aria-pressed")=="true"
    click("wear")
    assert page.evaluate("p.dress.outfit==='sample/sample-outfit/cute'")
    click("rt:shop")
    click("part:items")
    click("selectItem:sample/sample-medium/cute")
    click("checkout")
    pay()
    click("useItem")
    assert page.evaluate("p.decor.length===1 && !p.decor[0].stored && studio.kind==='free'")
    check_tabs(["すべて","杖","小物","テーブル","ソファ","床と壁"])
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
    click("selectItem:sample/sample-medium/cute")
    click("put")
    click("backward")
    click("selectItem:sample/sample-medium/cute")
    assert act("put").is_disabled()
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
    assert page.evaluate("state.players.length===2 && p.addons[0].revision===2 && p.receipts.length===10 && p.display.desk && p.display.center")
    click("settings")
    previous=download("archive-player")
    page.set_input_files("#import-player",previous)
    click("archiveUndo")
    click("restore")
    assert page.evaluate("p.name==='ゆき' && !p.dress && state.players[0].decor.length===2")
    click("settings")
    page.set_input_files("#import",full)
    click("restore")
    assert page.evaluate("state.players.length===1 && p.decor.length===2")
    click("room")
    page.evaluate("Promise.all([...document.querySelectorAll('.hero img')].map(i=>i.decode()))")
    assert not errors,errors
    print("Add-on validation, install, disable, deletion, updates and both ZIP scopes OK")
    browser.close()
