"""Check the shared balance, reward totals, four choices and Web Audio in Chromium."""
import os
import shutil
from playwright.sync_api import sync_playwright


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    page.set_default_timeout(5000)
    page.add_init_script("""{
      window.notes = [];
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (when) {
        notes.push([this.type, this.frequency.value, when]);
        return start.call(this, when);
      };
    }""")
    page.goto(os.getenv("QUIZ_URL", "http://localhost:4173/"))
    page.wait_for_selector(".launch")
    page.evaluate("document.fonts.ready")

    def click(action):
        page.locator(f'[data-act="{action}"]').tap()
        page.wait_for_function("!busy")

    gems = ["ルビー", "サファイア", "エメラルド", "トパーズ"]

    def check_jewels(selector):
        assert page.locator(selector + " .jewel").evaluate_all("""async imgs => {
            await Promise.all(imgs.map(img => img.decode()));
            return imgs.map(img => img.alt);
        }""") == gems

    def balance():
        check_jewels("header .jewels")
        assert page.locator("header .jewels .value").all_text_contents() == page.evaluate(
            "p.coins.map(String)")
        assert page.evaluate("""() => {
          const box = document.querySelector("header .jewels").getBoundingClientRect();
          return Math.abs(box.x + box.width/2 - innerWidth/2) < 1 && box.y >= 0;
        }""")

    for width in [320, 390, 768, 1280]:
        page.set_viewport_size({"width": width, "height": 800})
        balance()
        assert page.locator(".modes button").first.locator(".subject").count() == 4
        assert page.locator("nav img").evaluate("img=>img.naturalWidth>0")
    click("mode:0")
    assert page.evaluate("notes.length") == 2
    click("start")
    balance()
    # Put the correct choice fourth to exercise the new shortcut deterministically.
    page.evaluate("""() => {
      const row = r.rows[0];
      row.opts = [...row.q.opts.slice(1),row.q.ans[0]];
      play();
    }""")
    page.keyboard.press("1")
    page.wait_for_selector(".choices button:disabled")
    page.wait_for_function("!busy")
    page.keyboard.press("4")
    page.wait_for_selector("#next")
    page.wait_for_function("!busy")
    balance()
    assert page.locator(".correct img.jewel").get_attribute("alt") == gems[0]
    page.evaluate("deadline = Date.now()-1; tick(); notes.length = 0")
    click("next")
    balance()
    check_jewels(".earned")
    assert page.locator(".earned small").all_text_contents() == gems
    melody = page.evaluate("notes.slice(-10)")
    assert [note[:2] for note in melody] == [
        ["sine", f] for f in [523,587,659,698,784,880,988,1046,784,1046]]
    assert all(a[2] < b[2] for a,b in zip(melody, melody[1:]))
    assert page.locator(".stats b").all_text_contents() == ["1","0"]
    assert page.locator(".earned b").all_text_contents() == page.evaluate(
        'p.coins.map(n=>"+"+n)')
    page.locator(".result details:not(.bonus) summary").tap()
    assert page.evaluate("""() => {
      const size = s=>parseFloat(getComputedStyle(document.querySelector(s)).fontSize);
      return size(".answer")>size(".why") && size(".question")>size(".why");
    }""")
    click("home")
    click("awards")
    balance()
    page.locator("summary").first.tap()
    assert page.locator(".prize").first.locator(".jewel").count() == 4
    assert "個" in page.locator(".prize").first.inner_text()
    # Track-specific marks reflect the current total, including the last completed goal.
    assert page.evaluate("""()=>[...document.querySelectorAll('.awards details')].every((group,i)=>{
        const marks=marksFor(i), total=p.stats[i], goals=group.querySelectorAll('.goal');
        const done=marks.filter(n=>n<=total).length;
        return goals.length===marks.length &&
          group.querySelectorAll('.award-stamps svg').length===done &&
          group.querySelectorAll('.next-goal').length===Number(done<marks.length) &&
          [...goals].every((el,j)=>{
              const bar=el.querySelector("progress");
              if(j<done) return el.classList.contains('achieved') && !bar &&
                el.querySelector('.goal-label').textContent.includes('達成');
              return el.classList.contains(j===done?'next-goal':'future') &&
                bar.value===total && bar.max===marks[j] &&
                +el.querySelector('.goal-progress .value').textContent===marks[j]-total;
          });
    })""")
    assert page.locator('.achieved').count()>0
    page.evaluate("document.querySelectorAll('.awards details').forEach(e=>e.open=true)")
    for width in [320,390,768,1280]:
        page.set_viewport_size({"width":width,"height":800})
        assert page.evaluate("""()=>document.documentElement.scrollWidth===innerWidth &&
          [...document.querySelectorAll('.goal,.goal-title,.goal-prize,.award-stamps,summary')]
          .every(el=>el.scrollWidth<=el.clientWidth+1)"""),width
    assert page.evaluate("""()=>{
      const old=p.stats[0];
      p.stats[0]=10000;
      awards();
      p.stats[0]=old;
      return document.querySelectorAll('.awards details:first-of-type .achieved').length===8 &&
             !document.querySelector('.awards details:first-of-type progress');
    }""")
    click("home")
    click("settings")
    page.uncheck("#sound")
    click("apply")
    page.evaluate("notes.length=0")
    click("history")
    click("result:0")
    click("review")
    click("pick:"+str(page.evaluate("r.rows[0].opts.indexOf(r.rows[0].q.ans[0])")))
    click("next")
    assert page.evaluate("notes.length") == 0
    assert page.locator(".stats b").all_text_contents() == ["1","1"]

    # Three distinct wrong values unlock an optional skip on input questions.
    click("home")
    page.set_viewport_size({"width": 390, "height": 844})
    click("grade:3")
    click("mode:4")
    page.evaluate("""() => {
      p.orders["3-4"] = {queue:[[1,0],[0,1],[1,0],[1,0]], last:[],
                         bags:{"1-0":{ids:["足","余","引"]}}};
    }""")
    click("start")
    give_up = page.locator('[data-act="giveUp"]')

    def submit(*values):
        for i, value in enumerate(values):
            if i:
                click("field:" + str(i))
            page.keyboard.type(value)
        click("send")

    for value in ["0", "0", "0.0", "1/0", "1"]:
        submit(value)
        assert not give_up.count()
    page.evaluate("action('giveUp')")
    assert page.evaluate("r.rows.length === 1 && !r.rows[0].gaveUp")
    submit("2")
    assert give_up.is_visible()
    before = page.evaluate("[p.coins, p.stats, r.gain, r.bonus]")
    click("giveUp")
    assert page.evaluate("[p.coins, p.stats, r.gain, r.bonus]") == before
    assert page.evaluate("""r.rows.length === 2 && r.rows[0].gaveUp &&
                            r.rows[0].paid === 0 && r.rows[0].tries.length === 6""")
    correct = page.evaluate("r.rows[1].opts.indexOf(r.rows[1].q.ans[0])")
    for i in range(4):
        if i != correct:
            click("pick:" + str(i))
    assert not give_up.count()
    click("pick:" + str(correct))
    click("next")

    assert page.evaluate("r.rows[2].q.id === '余'")
    for i in range(3):
        assert not give_up.count()
        submit("0", str(i))
    assert give_up.is_visible()
    submit(*page.evaluate("r.rows[2].q.ans"))
    assert not give_up.count()
    assert page.evaluate("r.rows[2].paid === 36 && !r.rows[2].gaveUp")
    click("next")
    page.evaluate("deadline = Date.now()-1; tick()")
    for i in range(3):
        submit(str(i))
    click("giveUp")
    assert page.locator(".stats b").all_text_contents() == ["2", "0"]
    assert page.locator(".result summary", has_text="ギブアップ").count() == 2
    assert page.evaluate("r.status === 'done' && reviewList(r).length === 2")
    click("review")
    click("pick:" + str(page.evaluate("r.rows[0].opts.indexOf(r.rows[0].q.ans[0])")))
    click("next")
    assert page.evaluate("r.rows[1].q.id === '余'")
    for i in range(3):
        submit("0", str(i))
    click("giveUp")
    assert page.evaluate("r.status === 'done' && !r.gain[1] && !reviewList(r).length")
    browser.close()
    print("Balances, totals, fourth shortcut, review, audio and optional give-up OK")
