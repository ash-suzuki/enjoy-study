"""Test backup scope with real JSON downloads and IndexedDB in Chromium."""
import json
import os
import shutil

from playwright.sync_api import sync_playwright


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(viewport={"width": 320, "height": 680}, has_touch=True)
    page.set_default_timeout(5000)
    page.goto(os.getenv("QUIZ_URL", "http://localhost:4173/"))
    page.wait_for_selector(".launch")

    def click(action):
        page.locator(f'[data-act="{action}"]').tap()
        page.wait_for_function("!busy")

    def players():
        return page.evaluate("JSON.parse(JSON.stringify(state.players))")

    def select(i):
        click("players")
        click(f"player:{i}")

    def play_one():
        click("mode:0")
        click("start")
        correct = page.evaluate("r.rows[0].opts.indexOf(r.rows[0].q.ans[0])")
        click(f"pick:{correct}")
        click("leave")
        click("quit")

    def upload(selector, path):
        click("settings")
        page.set_input_files(selector, path)

    play_one()
    click("players")
    page.fill("#name", "ゆき")
    click("add")
    click("grade:6")
    play_one()
    original = players()
    click("settings")
    assert page.evaluate("modal.scrollWidth <= modal.clientWidth")
    with page.expect_download() as personal:
        click("export-player")
    with page.expect_download() as full:
        click("export")
    click("close")
    single = personal.value.path()
    all_players = full.value.path()
    assert json.loads(single.read_text()) == {
        "version": 1, "scope": "player", "player": original[1]
    }
    assert json.loads(all_players.read_text())["players"] == original

    click("players")
    page.fill("#name", "みゆ")
    click("rename")
    click("grade:3")
    play_one()
    changed = players()
    for selector, wrong_file in [
        ("#import", single),
        ("#import-player", all_players),
        ("#import-player", {"name": "bad.json", "mimeType": "application/json",
                            "buffer": b'{"version":1,"scope":"player","player":{}}'}),
    ]:
        upload(selector, wrong_file)
        page.wait_for_selector("dialog:not(:has(input))")
        assert not page.locator('[data-act="restore"]').count()
        click("close")
        assert players() == changed

    upload("#import-player", single)
    page.wait_for_selector('[data-act="restore"]')
    confirm = page.locator("dialog").inner_text()
    assert "ゆき" in confirm and "みゆ" in confirm
    click("close")
    assert players() == changed
    upload("#import-player", single)
    click("restore")
    page.reload()
    page.wait_for_selector(".launch")
    assert players() == original
    assert page.evaluate("state.current") == 1

    # The other player advances AFTER the restore. Personal undo must preserve it.
    select(0)
    play_one()
    advanced = players()[0]
    assert advanced != original[0]
    click("settings")
    click("undo-player")
    assert not page.locator('[data-act="restore"]').count()
    click("close")
    select(1)
    click("settings")
    click("undo-player")
    click("restore")
    page.reload()
    page.wait_for_selector(".launch")
    assert players() == [advanced, changed[1]]

    upload("#import", all_players)
    click("restore")
    assert players() == original
    click("settings")
    click("undo-player")
    assert not page.locator('[data-act="restore"]').count()
    print("Personal download, isolation, cancel, invalid files, reload, undo and full reset OK")
    browser.close()
