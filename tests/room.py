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
    assert page.evaluate("""async () => {
        const guide = await (await fetch("hero-v2.json")).json();
        const all = [...coreCatalog().values()];
        const files = new Set([heroBase, ...all.filter(it =>
            !it.disabled && slots.includes(it.kind)).map(it => it.src)]);
        if (files.size !== 29 || guide.canvas.join() !== "512,768" ||
            guide.layers.join() !== layers.join() || guide.base !== heroBase) return false;
        for (const src of files) {
            const img = new Image();
            img.src = src;
            await img.decode();
            if (img.naturalWidth !== guide.canvas[0] ||
                img.naturalHeight !== guide.canvas[1]) return false;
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
    assert page.evaluate("""pack => {
        // Test the dimension rules separately from file decoding and hash checks.
        function accepts(version, width, height) {
            const input = structuredClone(pack);
            input.template_id = version;
            input.items = input.items.filter(it => it.kind === "equipment");
            input.items[0].slot = input.items[0].price_class = "head";
            for (const a of input.assets) Object.assign(a, { width, height });
            try { checkPack(input); return true; } catch { return false; }
        }
        return accepts("hero-v2", 512, 768) && accepts("hero-v2", 1024, 1536) &&
            accepts("hero-v1", 1024, 1536) && !accepts("hero-v1", 512, 768) &&
            !accepts("hero-v2", 512, 1536) && !accepts("hero-v2", 1024, 768) &&
            !accepts("hero-v2", 256, 384);
    }""", pack)
    print("Offline workshop and layered preview OK")

    page.goto(site)
    page.wait_for_selector(".launch")
    assert page.evaluate("""() => {
      const all=[...coreCatalog().values()];
      return ["starter","shop","award"].map(source=>all.filter(it=>!it.disabled && it.source===source).length);
    }""") == [4, 64, 30]
    assert page.evaluate("""() => {
      const user=profile("test"), run={badges:[],bonus:zeros()};
      axes.forEach((_,i)=>marksFor(i).forEach(m=>{user.stats[i]=m-1;count(user,run,i)}));
      validateInventory(user);
      const all=catalog(user), items=user.owned.map(id=>all.get(id));
      const wearable=items.filter(it=>slots.includes(it.kind));
      return run.badges.length===92 && items.length===30 &&
        new Set(items.map(it=>it.src)).size===30 &&
        items.every(it=>stageFiles.includes(it.src) && !it.variant) &&
        wearable.length===8 && wearable.every(it=>/^0-[37]-/.test(it.id)) &&
        !validBadge("1-7") && validBadge("0-7") && !validBadge("0-8");
    }""")
    assert page.evaluate("""() => {
      const u=profile("歴代の報酬");
      const log={rows:[],badges:[],bonus:zeros(),gain:zeros()};
      u.log.push(log);
      for (const [j, m] of marks.entries()) {
        u.stats[0]=m-1;
        count(u,log,0);
      }
      u.owned=["0-0-1-0","0-1-0-0","0-5-2-2","0-6-3-4"];
      u.roomVersion=2;
      u.display={wand:u.owned[3]};
      u.dress={...initialDress(),head:u.owned[0],outfit:u.owned[1],wrist:u.owned[2]};
      const old=JSON.stringify([u.dress,u.display,u.coins]);
      validateInventory(u);
      validateLedger(u);
      if(old!==JSON.stringify([u.dress,u.display,u.coins]) ||
         !u.owned.includes("0-3-outfit") || u.owned.includes("0-7-outfit") ||
         upgradeRoom(u))return false;
      u.stats[0]=10001;
      validateInventory(u);
      validateLedger(u);
      const copy=JSON.stringify(u);
      return u.owned.includes("0-7-outfit") && !upgradeRoom(u) && copy===JSON.stringify(u);
    }""")
    assert page.evaluate("""() => {
        const all=coreCatalog(),user=profile("お買い物");
        user.coins=Array(4).fill(1000000);
        const old={plant:32,lamp:96,grimoire:160,wand:384,desk:768,sofa:1280,bed:384};
        for(const it of all.values()){
          if(it.source!=="shop"||it.disabled||!it.width)continue;
          const shape=it.shape||it.kind, amount=16*3**itemTiers.findIndex(tier=>tier.includes(shape));
          if (jewelPrice(it,it.i)!==amount||jewelPrice(it,(it.i+1)%4)!==amount*2||
              !buy(user,it,it.i,it.id)||user.receipts.at(-1).version!==3)return false;
          const t=user.receipts.at(-1);
          t.version=2;
          if (old[shape]) t.pay[it.i]=old[shape];
          else {
            try {validateInventory(user);return false} catch {}
            t.version=3;
          }
        }
        validateInventory(user);
        return user.receipts.length===48;
    }""")
    # Each previous archive format has its own required image set.
    for version in [3, 4, 5]:
        assert page.evaluate("""async version => {
            const files={"data.json":fflate.strToU8(JSON.stringify({version:1,scope:"player",player:profile("旧版")}))};
            const images={};await addRoomImages(images);
            const paths=({3:v3StageFiles,4:v4StageFiles,5:v5StageFiles})[version];
            for(const path of paths) files[path]=images[path];
            const index={format_version:1,app:"manabi-ai",app_version:version,lesson_version:1,previous:false,files:[]};
            for(const [path,bytes] of Object.entries(files))
                index.files.push({path,bytes:bytes.length,sha256:await hashBytes(bytes)});
            files["manifest.json"]=fflate.strToU8(JSON.stringify(index));
            const {data}=await readArchive(new Blob([fflate.zipSync(files,{level:0})]));
            return paths.length===({3:49,4:100,5:106})[version] && confirmImport(data,true,true);
        }""",version)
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
    # 縦長の画面で、腕飾りの先が部屋や商品画像の左端から切れないこと。
    page.set_viewport_size({"width": 360, "height": 880})
    page.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
    assert page.evaluate("""async () => {
        const hero = document.querySelector(".hero").getBoundingClientRect();
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", {willReadFrequently:true});
        const holder = document.createElement("div");
        const wrists = [...studio.all.values()].filter(it => !it.disabled && it.kind === "wrist");
        for (const it of wrists) {
            holder.innerHTML = itemArt(it, true);
            const img = holder.querySelector("img");
            await img.decode();
            const w = canvas.width = img.naturalWidth, h = canvas.height = img.naturalHeight;
            ctx.drawImage(img, 0, 0);
            const pixels = ctx.getImageData(0, 0, w, h).data;
            const size = w * 100 / parseFloat(img.style.width);
            const left = -parseFloat(img.style.left) * size / 100;
            const top = -parseFloat(img.style.top) * size / 100;
            let area = 0;
            for (let i = 0; i < w*h; i++) {
                if (pixels[4*i+3] < 128) continue;
                area++;
                const x = i%w, y = Math.floor(i/w);
                if (hero.left + x * hero.width / w < 0 ||
                    x < left || x >= left + size || y < top || y >= top + size) return false;
            }
            // 細長いリボンや鎖の余白を除き、同じ衣装の髪飾りと見える面積を比べる。
            if (it.source === "shop" || it.src === artFile("prize-regalia-wrist")) {
                const head = new Image();
                head.src = it.src.replace("wrist", "head");
                await head.decode();
                ctx.clearRect(0, 0, w, h);
                ctx.drawImage(head, 0, 0);
                const hair = ctx.getImageData(0, 0, w, h).data;
                let headArea = 0;
                for (let i = 3; i < hair.length; i += 4) if (hair[i] >= 128) headArea++;
                if (!headArea || Math.abs(area / headArea - 1) > 0.15) return false;
            }
        }
        return wrists.length === 7;
    }""")
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("""async () => {
        await Promise.all([...document.querySelectorAll('.room-dock img')].map(img=>img.decode()));
        const all=cardsFor("shop","all");
        return all.every(it=>!it.width || ["wand","table","desk","sofa","wallclock","bed","rug"].includes(it.surface))
          && [...studio.all.values()].every(it=>it.source!=="award"||!it.width||allowedAt(it,onTable(it)?"left":it.surface))
          && all.filter((it,i)=>i%4===0).map(it=>priceOf(it)/2).join(",")==="64,128,256,512,16,48,144,432,432,1296,1296,3888,3888,11664,34992,104976";
    }""")
    # 杖は部屋での表示寸法にそろえ、台座の口を通る部分が中心から外れないこと。
    assert page.evaluate("""async () => {
        const wands = [...studio.all.values()].filter(it => !it.disabled && it.kind === "wand");
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", {willReadFrequently:true});
        for (const it of wands) {
            const img = new Image();
            img.src = it.src;
            await img.decode();
            if (img.naturalWidth !== it.width || img.naturalHeight !== it.height) return false;
            canvas.width = it.width;
            canvas.height = it.height;
            ctx.drawImage(img, 0, 0);
            // 杖の下端は台座の上から28%。口の中心は上から8 px、内径は30 px。
            const y = Math.round(it.height - 116 * 0.28 + 8);
            const row = ctx.getImageData(0, y, it.width, 1).data;
            const center = it.width / 2;
            if (row[4*center + 3] < 128) return false;
            for (let x = 0; x < it.width; x++)
                if (Math.abs(x + 0.5 - center) > 15 && row[4*x + 3] >= 128) return false;
        }
        return wands.length === 6;
    }""")
    # Use the scene's native display resolution for the tabletop artwork.
    assert page.evaluate("""async () => {
        const props=[...studio.all.values()].filter(it=>!it.disabled && onTable(it));
        if(props.length!==42)return false;
        for(const it of props){
            const img=new Image();img.src=it.src;
            await img.decode();
            const width=tableFootprints[it.shape][0];
            if(img.naturalWidth!==width || img.naturalHeight!==Math.round(width*it.height/it.width))return false;
        }
        return true;
    }""")
    # Check all bed/rug combinations, including the standard painted variants.
    assert page.evaluate("""async () => {
        const all=studio.all, holder=document.createElement("div");
        const spec=await (await fetch("room-v1.json")).json();
        const choices=[undefined,...series];
        for(const bed of choices)for(const rug of choices){
          const display={wand:starterId("wand",0)};
          if(bed)display.bed="core/shop-bed/"+bed;
          if(rug)display.rug="core/shop-rug/"+rug;
          holder.innerHTML=displayHTML(all, display, true);
          for(const key of ["bed","rug"]){
            const el=holder.querySelector("."+key), img=el.querySelector("img");
            if(!!img!==!!display[key])return false;
            if(!img)continue;
            if(img.getAttribute("src")!==all.get(display[key]).src)return false;
            await img.decode();
            const [x,y,right,bottom]=spec[key].bounds;
            if(roomPatches[key].join()!==[x,y,right-x,bottom-y].join() ||
               img.naturalWidth!==right-x||img.naturalHeight!==bottom-y)return false;
            const canvas=document.createElement("canvas");
            canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
            const ctx=canvas.getContext("2d");
            ctx.drawImage(img,0,0);
            if(ctx.getImageData(0,0,1,1).data[3] ||
               ctx.getImageData(canvas.width/2,canvas.height/2,1,1).data[3]!==255)return false;
          }
          const children=[...holder.children];
          if([".desk",".stand"].some(k=>children.indexOf(holder.querySelector(k))<=
             children.indexOf(holder.querySelector(".rug"))))return false;
        }
        return true;
    }""")
    # All six tables expose the real rug between the legs, even at startup.
    assert page.evaluate("""async () => {
        const holder=document.createElement("div"), all=studio.all;
        const canvas=document.createElement("canvas");
        const ctx=canvas.getContext("2d",{willReadFrequently:true});
        const desks=[null,...[...all.values()].filter(it=>!it.disabled && it.surface==="desk")];
        if(desks.length!==6) return false;
        for(const it of desks){
            holder.innerHTML=displayHTML(all,{desk:it?.id,wand:starterId("wand",0)});
            const img=holder.querySelector(".desk img");
            if(!img || !holder.querySelector(".stand > img + .staff + img"))return false;
            await img.decode();
            canvas.width=img.naturalWidth;
            canvas.height=img.naturalHeight;
            ctx.drawImage(img,0,0);
            const alpha=(x,y)=>ctx.getImageData(x,y,1,1).data[3];
            if(alpha(235,62)<250 || alpha(0,0)>0 ||
              [78,235,390].some(x=>alpha(x,210)>0))return false;
        }
        return true;
    }""")
    # Sample each contact patch in the shared usable ellipse, inside the
    # painted borders of the table designs. Check adjacent artwork too.
    assert page.evaluate("""() => {
        const holder=document.createElement("div"), all=studio.all;
        const types=["plant","grimoire","lamp","hourglass","musicbox","palace"];
        const contacts={
          plant:[[.3,.94],[.7,.94],[.5,1]],
          lamp:[[.22,.915],[.78,.915],[.5,1]],
          grimoire:[[.17,.93],[.77,.95]],
          hourglass:[[.06,.937],[.94,.937],[.5,1]],
          musicbox:[[.15,.98],[.7,.98]],
          palace:[[.03,.914],[.97,.914],[.5,1]],
        };
        const gifts=[...all.values()].filter(it=>it.source==="award"&&onTable(it));
        if(gifts.length!==18)return false;
        for(const variant of [null,...series,"prize"]) {
          const theme=variant&&variant!=="prize"?variant:"cute";
          for(let n=0;n<types.length**3+gifts.length;n++){
            const display=variant?{desk:variant==="prize"?"2-5-item":"core/shop-desk/"+variant}:{};
            tableSlots.forEach((slot,i)=>{
              const shape=types[Math.floor(n/types.length**i)%types.length];
              display[slot]=gifts[n-types.length**3]?.id || "core/shop-"+shape+"/"+theme;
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
              for(const [u,v] of contacts[shape] || [[.15,.94],[.85,.94],[.5,1]]){
                const dx=x+u*w-280, dy=y+v*h-840+0.045*dx;
                if((dx/198)**2+(dy/40)**2>=1)return false;
              }
            }
          }
        }
        return true;
    }""")
    print("6 tables × (216 shop arrangements + 18 keepsakes), no overlap")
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
    assert not act("focusSlot:book").count()
    item_tabs=["すべて","杖","小物","テーブル","ソファ","壁時計","ベッド","ラグ"]
    for w,h in [(320,568),(844,390),(768,1024),(1366,768),(390,844)]:
        page.set_viewport_size({"width":w,"height":h})
        check_tabs(item_tabs)
        assert page.evaluate("() => {const g=document.querySelector('.goods');return g.scrollHeight<=g.clientHeight+1}"),(w,h)
    for slot in ["bed","rug","wallclock"]:
        if slot!="bed":
            click("rt:furnish")
        click("focusSlot:"+slot)
        assert page.evaluate("slot=>studio.kind==='items' && cameraTarget()===slot && !p.display?.[slot]",slot)
    click("rt:furnish")
    click("quickShop:wand")
    assert page.evaluate("studio.kind==='items' && studio.all.get(studio.chosen).surface==='wand'")
    check_tabs(["腕飾り","髪飾り","靴","服","アイテム"])
    assert page.locator('.goods button').count()==48
    click("selectItem:core/shop-palace/cute")
    for width in (320,360,390,768):
        page.set_viewport_size({"width":width,"height":844})
        assert page.evaluate("""()=>[...document.querySelectorAll(".room .goods,.room .card,.controls")]
          .every(el=>el.scrollWidth<=el.clientWidth+1)"""),width
    page.set_viewport_size({"width":390,"height":844})
    click("checkout")
    assert page.locator(".pay .value").all_text_contents()==["104976","209952","209952","209952"]
    click("close")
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
        return !u.decor.length && Object.keys(u.display).join()==="left,bed" && u.display.bed===u.owned[2] &&
          !upgradeRoom(u) && u.receipts.length===3 && u.display.left===u.owned[1];
    }""")
    click("grade:6")
    click("mode:0")
    click("start")
    # Earn enough for both new purchases via the regular rewards and ledger.
    page.evaluate("""() => {
        const current=r.rows.pop();
        for(let i=0;i<60;i++){
            const q=nextQuestion(p,r);
            r.rows.push({...current,id:uid(),q,opts:q.opts.slice(),material:materialSource(q),tries:[]});
            answer(p,r,q.ans);
        }
        r.rows.push(current);
    }""")
    for i in range(60):
        click("pick:" + str(page.evaluate("r.rows.at(-1).opts.indexOf(r.rows.at(-1).q.ans[0])")))
        if i < 59:
            click("next")
    click("leave")
    click("quit")
    assert page.evaluate("p.owned.includes('0-0-item') && p.owned.includes('0-3-head')")
    click("history")
    page.select_option("#hist-first", "1")
    assert not page.locator("#records button").count()
    click("clearFilters")
    assert page.locator("#records button").count()
    click("home")
    click("room")
    click("rt:dress")
    click("part:head")
    assert act("selectItem:0-3-head").is_visible()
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
        u.receipts[0].version=2;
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
        ("wallclock","wallclock/cute","wallclock"),
        ("bed","bed/cute","bed"),
        ("rug","rug/cute","rug"),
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
         if(placements.querySelectorAll(".fixture").length!==8)return false;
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
    click("part:wallclock")
    click("selectItem:core/shop-wallclock/cute")
    click("unmount:wallclock")
    assert page.locator(".stage .wallclock img").get_attribute("src")=="assets/room/wallclock-default.webp"
    assert page.evaluate("!p.display.wallclock && p.display.desk && p.display.wand")
    click("mount:wallclock")
    assert page.locator(".stage .wallclock img").get_attribute("src")=="assets/room/replace-wallclock.webp"
    for key in ["rug","bed"]:
        click("part:"+key)
        click("selectItem:core/shop-"+key+"/cute")
        before_display=page.evaluate("p.display")
        assert not act("focusSlot:wand").is_visible()
        assert act("focusSlot:desk").is_visible()==(key=="bed")
        click("zoom")
        assert act("focusSlot:wand").is_visible() and act("focusSlot:desk").is_visible()
        click("zoom")
        click("unmount:"+key)
        assert page.evaluate("p.display")=={k:v for k,v in before_display.items() if k!=key}
        assert not page.locator(".stage ."+key+" img").count()
        click("mount:"+key)
        assert page.evaluate("p.display")==before_display
        assert page.locator(".stage ."+key+" img").get_attribute("src")=="assets/room/replace-"+key+".webp"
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
    assert page.evaluate("p.display.desk && p.display.wand && p.display.center && p.display.wallclock && p.display.rug && p.display.bed && p.receipts.length===11")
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
    page.set_viewport_size({"width":320,"height":680})
    check_tabs(item_tabs+["床と壁"])
    page.set_viewport_size({"width":390,"height":844})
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
        assert json.loads(z.read("manifest.json"))["app_version"]==6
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
    assert page.evaluate("state.players.length===2 && p.addons[0].revision===2 && p.receipts.length===13 && p.display.bed && p.display.rug && p.display.wallclock && p.display.desk && p.display.center")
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
