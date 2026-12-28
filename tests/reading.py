"""Check grade rules, answer visibility and line wrapping in Chromium."""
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
      for (const grade of [1, 2, 3]) {
        const known = new Set(schoolKanji.slice(0, grade).join(""));
        check(known.size === [80,240,440][grade-1], grade);
        p.grade = grade;
        home();
        check(base(subjectText(0)) === (grade === 1 ? "こくご" : "国語"), grade);
        check(base(jp("雨[あめ]と 雪[ゆき]と 氷[こおり]")) ===
          ["雨と ゆきと こおり", "雨と 雪と こおり", "雨と 雪と 氷"][grade-1], grade);
        r = {grade};
        const questions = bank.filter(q => q.grade <= grade).concat(
          templates.flatMap((v,g) => v[grade-1].map(id => generate(grade,g,id,6534))));
        const blocks = [];
        for (const q of questions) {
          count++;
          const prompt = lesson(q,"q",true);
          const options = (q.opts || []).map(v => choice(q,v));
          const explanation = lesson(q,"why");
          const markup = [lesson(q,"title"),prompt,...options,explanation,solution(q)].join("");
          check(!/[\[\]{}]/.test(markup), q.q);
          check((markup.match(/[一-龥]/g)||[]).every(c => known.has(c)), markup);
          check(!/[一-龥]/.test(markup.replace(prompt,"").replace(/<ruby>.*?<\/ruby>/g,"")), markup);
          if (q.title === "よみかたは？") {
            check(!prompt.includes("<rt>") && base(prompt) === q.q, prompt);
            check(options.every((v,i) => base(v) === q.opts[i]), options);
          }
          else {
            const rest = prompt.replace(/<ruby>.*?<\/ruby>/g,"").replace(/「(海|林|走る|文)」/g, "");
            check(!/[一-龥]/.test(rest), prompt);
          }
          if (q.opts) {
            check(new Set(options.map(base)).size === 3, q.id);
            check(options[q.opts.indexOf(q.ans[0])] === solution(q), q.id);
          }
          html.innerHTML = diagram(q.fig,grade);
          for (const el of html.querySelectorAll("text")) {
            const chars = el.textContent.match(/[一-龥]/g) || [];
            check(chars.every(c => known.has(c)) && (!chars.length || el.querySelector("tspan")), el.outerHTML);
          }
          blocks.push('<div><h2 class="question">'+prompt+'</h2><div class="choices">'+
            options.map(v=>btn("pick",v)).join("")+'</div><div class="correct">'+explanation+'</div></div>');
        }
        draw('<section class="panel quiz">'+blocks.join("")+'</section>',"play");
        for (const el of app.querySelectorAll(".phrase")) {
          check(el.scrollWidth <= el.clientWidth+1 &&
            el.offsetHeight < parseFloat(getComputedStyle(el).lineHeight)*1.6, el.outerHTML);
        }
      }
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
        assert page.locator(".question ruby").count() == 5
        assert page.locator(".choices button").last.locator("rt").inner_text() == "しろ"
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
    browser.close()
    print(count, "grade/question combinations, readings, choices and wrapping OK")
