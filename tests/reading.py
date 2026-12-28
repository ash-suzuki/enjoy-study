"""Check shared spelling, answer visibility and line wrapping in Chromium."""
import os
import shutil
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(viewport={"width": 320, "height": 640})
    page.goto(os.getenv("QUIZ_URL", "http://localhost:4173/"))
    page.wait_for_selector(".launch")
    page.evaluate("document.fonts.ready")
    count = page.evaluate(r"""() => {
      const check = (condition, context) => {
        if (!condition) throw new Error(context);
      };
      const html = document.createElement("div");
      const base = markup => markup.replace(/<rt>.*?<\/rt>|<[^>]+>/g, "");
      let count = 0;
      const original = JSON.stringify(bank);
      for (const grade of grades) {
        // The grade changes the question pool, never the displayed spelling.
        p.grade = grade;
        home();
        check(base(subjectText(0)) === "国語", grade);
        check(base(app.innerHTML).includes("記録・復習"), grade);
        check(lesson(bank.find(q=>q.q.startsWith("あめを よける")), "q").includes("<ruby>傘<rt>かさ</rt>"), grade);
        check(base(jp("雨[あめ]と 雪[ゆき]と 氷[こおり]")) ===
          "雨と 雪と 氷", grade);
        r = {grade};
        const questions = bank.filter(q => q.grade === grade).concat(
          templates.flatMap((v,g) => v[grade-1].map(id => generate(grade,g,id,6534))));
        const blocks = [];
        for (const q of questions) {
          count++;
          const prompt = lesson(q,"q",true);
          const options = (q.opts || []).map(v => choice(q,v));
          const explanation = lesson(q,"why");
          const markup = [lesson(q,"title"),prompt,...options,explanation,solution(q)].join("");
          check(!/[\[\]{}]/.test(markup), q.q);

          const noRuby = s => base(s.replace(/<ruby>.*?<\/ruby>/g,""));
          const reverse = ["write","pick"].includes(q.practice);
          check(!/[一-龥]/.test(noRuby(lesson(q,"title")+explanation)), markup);
          if(reverse) {
            check(options.every((v,i)=>!v.includes("<rt>") && base(v)===q.opts[i]), q.id);
            check(!solution(q).includes("<rt>"), q.id);
          } else check(!/[一-龥]/.test(noRuby(options.join("")+solution(q))), q.id);
          if (q.title === "よみかたは？" || ["special","sound"].includes(q.practice)) {
            const target = prompt.match(/<strong class="tested">([^<>]+)<\/strong>/);
            check(target && /[。？]$/.test(base(prompt)), q.id);
            check(!/[一-龥]/.test(noRuby(prompt.replace(target[0],""))),q.id);
            check(options.every((v,i) => base(v) === q.opts[i]), options);
            if (q.practice === "sound") {
              check(target[1][0]===q.id.split("-")[1], q.id);
              check(q.opts.every(option=>option.endsWith(target[1].slice(1))),q.id);
            } else {
              check(target[1] === q.q, prompt);
              const pattern = new RegExp("^" + q.q.replace(/[一-龥]+/g,"[ぁ-ん]+") + "$");
              check(q.opts.every(v => pattern.test(v)), [q.q,...q.opts]);
            }
          } else {
            const rest = noRuby(prompt).replace(/「(海|林|走る|文)」/g, "");
            check(!/[一-龥]/.test(rest), prompt);
          }
          if (reverse || q.q.startsWith("ボ□ル")) {
            if (q.q.includes("□")) check(prompt.includes("□"), prompt);
          } else {
            check(!prompt.includes("□"), prompt);
            if (lessonText[q.id]?.q.includes("□") || q.q.includes("□"))
              check(prompt.includes("answer-blank"), prompt);
          }
          if (q.opts) {
            check(new Set(options.map(base)).size === 4, q.id);
            check(options[q.opts.indexOf(q.ans[0])] === solution(q), q.id);
          }
          html.innerHTML = diagram(q.fig);
          if(q.fig?.[0] === "pref") {
            check(html.querySelectorAll('path[fill="#f04964"]').length===2,q.id);
            if(q.practice!=="map") check(base(solution(q))===japan[q.fig[1]-1][0],q.id);
          }
          if(q.fig?.[0] === "locate") {
            check(html.querySelectorAll('path[fill="#f04964"]').length===4,q.id);
            check(base(html.innerHTML).trim().replace(/\s+/g,"")==="ABCD",q.id);
          }
          for (const el of html.querySelectorAll("text")) {
            const chars = el.textContent.match(/[一-龥]/g) || [];
            check((!chars.length || el.querySelector("tspan")), el.outerHTML);
          }
          blocks.push('<div><h2 class="question">'+prompt+'</h2><div class="choices">'+
            options.map(v=>btn("pick",v)).join("")+'</div><div class="correct">'+explanation+'</div></div>');
        }
        draw('<section class="panel quiz">'+blocks.join("")+'</section>',"play");
        for (const el of app.querySelectorAll(".question .tested")) {
          const em = parseFloat(getComputedStyle(el.parentNode).fontSize);
          check(parseFloat(getComputedStyle(el).fontSize) >= 1.4*em, el.outerHTML);
        }
        for (const el of app.querySelectorAll(".question .answer-blank")) {
          const em = parseFloat(getComputedStyle(el).fontSize);
          check(Math.abs(el.offsetWidth-2*em) <= 1 && parseFloat(getComputedStyle(el).borderBottomWidth)>0,el.outerHTML);
        }
        for (const el of app.querySelectorAll(".phrase")) {
          check(el.scrollWidth <= el.clientWidth+1 &&
            el.offsetHeight < parseFloat(getComputedStyle(el).lineHeight)*1.6, el.outerHTML);
        }
      }
      // A passage can span several lines. The task stays outside the
      // quotation, even when it begins with another quote or a word like もう.
      const passages = bank.filter(q => q.s === 0 && q.g === 3).map(q => {
        const full = lesson(q, "q", true);
        const lines = full.split("<br>").map(line => base(line).replace(/\s/g, ""));
        check(base(lesson(q, "q")).replace(/\s/g, "") === lines.join(""), q.id);
        return lines.join("|");
      });
      for (const expected of [
        "「赤い花と白い花。|もらったのは白い方。」|何色？",
        "「あきが『おはよう』と言った。」|誰が言った？",
        "「花はまだつぼみ。」|もう咲いた？",
        "「雨の日は廊下が滑る。|そこで入口にマットを置いた。」|対策は？",
        "「苗に毎朝水をやった。|この作業を兄も手伝った。」|「この作業」とは？",
        "「春はあけぼの。」の「あけぼの」が指す時間は？",
      ]) check(passages.includes(expected), expected);
      check(original === JSON.stringify(bank),"question mutation");
      check(!jp('<img src=x>').includes("<img"),"unescaped text");
      const particle = bank.find(q=>q.q.startsWith("がっこう□"));
      check(base(choice(particle,"え")) === "え", "spelling option");
      check(mathReading("6 ふん") === "6 分[ぷん]" && mathReading("5 ふん") === "5 分[ふん]", "minutes");
      return count;
    }""")
    for width, height in [(320, 640), (390, 844), (768, 1024), (1024, 768)]:
        page.set_viewport_size({"width": width, "height": height})
        page.evaluate("""() => {
          const q = generate(2,2,"時間",2319);
          r = {grade:2,review:true,rows:[{q,tries:[]}]};
          fields = [""];
          play();
        }""")
        assert page.locator(".question .phrase").count() == 3
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
        page.evaluate("""() => {
          const q = bank.find(q => q.q.startsWith("あかい はな"));
          p.grade = 3;
          r = {grade:1,review:true,rows:[{q,opts:[...q.opts].reverse(),tries:[]}]};
          play();
        }""")
        assert page.locator(".question br").count() == 2
        assert page.locator(".question rt").all_text_contents() == [
            "あか", "はな", "しろ", "はな", "しろ", "ほう", "なに", "いろ"
        ]
        assert page.locator(".choices button").last.locator("rt").inner_text() == "しろ"
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
    for width, height in [(960, 480), (960, 540), (1024, 600), (1280, 680), (1280, 720),
                          (1366, 768), (1440, 900), (1920, 1080)]:
        page.set_viewport_size({"width": width, "height": height})
        page.evaluate("home()")
        page.wait_for_function("document.querySelector('#offline').textContent")
        assert page.evaluate("""() => {
          const fits = () => document.documentElement.scrollHeight <= innerHeight &&
            document.documentElement.scrollWidth <= innerWidth;
          if (!fits() || document.querySelector('#offline').getBoundingClientRect().bottom > innerHeight)
            return false;
          for (const q of [generate(3,3,"棒差",132), bank.find(x=>x.fig?.[0]==="cat")]) {
            r={grade:3,review:true,rows:[{q,opts:q.opts,tries:[{ok:false}],paid:0}]};
            fields=q.ans.map(()=>"");
            play();
            if (!fits()) return false;
            r.rows[0].paid=48;
            play();
            if (!fits()) return false;
          }
          return true;
        }"""), (width,height)
    # Check the archived pre-sentence records and the three revised seed templates.
    page.evaluate("""() => {
      const previous = Object.entries(priorQuestions).map(([key,patch]) =>
        ({...byId.get(key), ...patch}));
      for (const template of ["拡大", "縮小", "対称"])
        previous.push(generate(6, 1, template, 2450, true));
      const backup = structuredClone(state);
      backup.players[backup.current].log = [{
        grade:6,mode:4,sec:120,bonus:zeros(),gain:zeros(),badges:[],status:"done",
        rows: previous.map(q=>({q,paid:0,opts:q.opts,tries:[]}))
      }];
      if (!confirmImport(backup,false,true)) throw Error("previous bank");
      previous.at(-1).q += "!";
      if (confirmImport(backup,false,true)) throw Error("invalid old template");
      backup.players[backup.current].log[0].rows.pop();
      previous[0].ans = ["invalid"];
      if (confirmImport(backup,false,true)) throw Error("invalid old answer");
    }""")
    # Restore previous three-option rows, including seeded maths. Reject changed keys.
    page.evaluate("""() => {
      const backup = structuredClone(state);
      const rows = [bank[0],generate(1,1,"形",11),generate(2,1,"長方形",99),
                    generate(3,1,"三角",123)].map(original=>{
        const q={...original,opts:original.opts.slice(0,3)};
        return {q,paid:16,opts:q.opts,tries:[{input:q.ans,ok:true}]};
      });
      backup.players[backup.current].log=[{
        grade:3,mode:4,sec:120,bonus:zeros(),gain:zeros(),badges:[],status:"done",rows
      }];
      confirmImport(backup);
      if (!modal.querySelector("[data-act=restore]")) throw Error("old choices");
      rows[0].q.opts[0]="invalid";
      confirmImport(backup);
      if (modal.querySelector("[data-act=restore]")) throw Error("changed choice");
      modal.close();
    }""")
    # A previous backup must preserve attempts while using the new options in review.
    page.evaluate("""() => {
      const old = structuredClone(legacyReadings["read-大きい"]);
      const backup = structuredClone(state);
      backup.players[backup.current].log = [{
        grade:1,mode:0,sec:120,bonus:zeros(),gain:zeros(),badges:[],status:"done",
        rows:[{id:"past",q:old,paid:8,opts:old.opts,tries:[
          {input:[old.opts[1]],ok:false},{input:[old.opts[0]],ok:true}
        ]}]
      }];
      confirmImport(backup);
    }""")
    page.click('[data-act="restore"]')
    page.wait_for_function("!busy && p.log[0]?.rows[0]?.id === 'past'")
    page.click('[data-act="history"]')
    page.click('[data-act="result:0"]')
    assert "がっこう" in page.locator("details").text_content()
    page.click('[data-act="review"]')
    page.wait_for_selector(".choices")
    assert page.locator(".question .tested").inner_text() == "大きな"
    assert sorted(page.locator(".choices .jp").all_inner_texts()) == sorted(
        ["おおきな","すきな","げんきな","すてきな"])
    browser.close()
    print(count, "questions, readings, choices and wrapping OK")
