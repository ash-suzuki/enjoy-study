"""Exercise a deployment under a subpath without changing the worker or filenames."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
import mimetypes
import shutil

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PREFIX = "/enjoy-study/"


class Site(BaseHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        if not path.startswith(PREFIX):
            return self.send_error(404)
        name = path[len(PREFIX):] or "index.html"
        file = (ROOT / name).resolve()
        if not file.is_relative_to(ROOT) or not file.is_file():
            return self.send_error(404)
        version = self.server.version

        data = file.read_bytes()
        if name == "index.html":
            data = data.replace(b"<title>", f"<title>{version} ".encode())
        elif name == "questions.js":
            data += f"\nwindow.lessonVersion = {version};".encode()
        elif name == "style.css":
            data += f"\n:root {{ --edition: {version}; }}".encode()
        self.send_response(200)
        self.send_header("Content-Type", mimetypes.guess_type(name)[0] or "application/octet-stream")
        self.send_header("Cache-Control", "public, max-age=86400")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Site) as server, sync_playwright() as pw:
    server.version = 1
    Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}{PREFIX}"
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page()
    page.set_default_timeout(8000)

    def check(version):
        page.wait_for_selector(".launch")
        assert page.title() == f"{version} AIと学ぼう"
        for name in ["AIと学ぼう", "クリアゲッター"]:
            logo = page.get_by_role("img", name=name, exact=True)
            logo.evaluate("img => img.decode()")
            assert logo.is_visible()
        assert page.evaluate("window.lessonVersion") == version, page.evaluate("window.lessonVersion")
        assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--edition').trim()") == str(version)
        assert page.evaluate("p.grade") == 3

    page.goto(url)
    assert page.evaluate("""async () => {
        const manifest = await (await fetch(document.querySelector('link[rel="manifest"]').href)).json();
        return manifest.name === "AIと学ぼう" && manifest.short_name === manifest.name;
    }""")
    page.locator('[data-act="grade:3"]').click()
    page.wait_for_function("!busy && !!navigator.serviceWorker.controller")
    check(1)
    server.version = 2
    page.reload()
    check(2)
    page.goto(url + "index.html?source=home")
    check(2)
    server.version = 3
    page.reload()
    check(3)
    page.context.set_offline(True)
    page.goto(url)
    check(3)
    browser.close()
    server.shutdown()
    print("Latest HTML, JS, CSS, offline startup and save retention OK")
