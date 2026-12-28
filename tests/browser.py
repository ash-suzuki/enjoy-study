"""Run against a local server with Playwright and Chromium."""
from playwright.sync_api import sync_playwright
import os, shutil, tempfile
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    ctx=pw.chromium.launch_persistent_context(tmp,executable_path=shutil.which('chromium'),viewport={'width':390,'height':844},has_touch=True)
    t=ctx.pages[0]
    errors=[]
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.set_default_timeout(4000)
    url=os.getenv('QUIZ_URL','http://localhost:4173/')
    t.goto(url)
    def click(act):
        t.locator('[data-act="'+act+'"]').first.tap()
        t.wait_for_function('!busy')
        assert not errors,errors
    def solve(miss=False):
        q=t.evaluate('r.rows.at(-1)')
        if q['opts']:
            k=q['opts'].index(q['q']['ans'][0])
            if miss: click('pick:'+str((k+1)%len(q['opts'])))
            click('pick:'+str(k))
        else:
            if miss:
                for i in range(len(q['q']['ans'])):
                    click('field:'+str(i))
                    click('key:9')
                    click('key:9')
                    click('key:9')
                click('send')
            for i,a in enumerate(q['q']['ans']):
                click('field:'+str(i))
                for ch in a:click('key:'+ch)
            click('send')
        assert t.locator('.correct').is_visible()
    click('players')
    t.fill('#name','ゆき')
    click('add')
    click('settings')
    t.fill('#sec','600')
    click('apply')
    for grade in range(1,7):
        click('grade:'+str(grade))
        click('start')
        for j in range(16):
            solve(j==0)
            if j==15:t.evaluate('deadline=Date.now()-1')
            click('next')
        assert t.evaluate("view==='result'&&r.rows.length===16")
        click('review')
        solve()
        click('next')
        assert t.evaluate("view==='result'&&r.rows.length===1")
        click('home')
    click('settings')
    with t.expect_download() as data:
        click('export')
    click('close')
    click('grade:1')
    click('settings')
    t.set_input_files('#import',data.value.path())
    click('restore')
    assert t.evaluate('p.grade===6')
    click('settings')
    click('undo')
    click('restore')
    assert t.evaluate('p.grade===1')
    click('start')
    t.evaluate('deadline=Date.now()-1')
    solve()
    click('next')
    assert t.evaluate("view==='result'&&r.rows.length===1")
    click('home')
    click('start')
    t.evaluate('navigator.serviceWorker.ready') if url.startswith('http') else None
    ctx.set_offline(True)
    t.reload()
    t.wait_for_selector('.launch')
    assert t.evaluate("p.name==='ゆき'&&p.stats[1]===97&&p.log[0].status==='quit'")
    click('history')
    click('result:1')
    click('replay')
    solve()
    click('leave')
    click('quit')
    assert not errors,errors
    print('All six grades, 16 genres, review, backup, restore, offline reload, replay OK')
    ctx.close()
