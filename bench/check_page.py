"""Uses the page in Chromium, on a desk and on a phone, and asks axe-core about it.

python bench/check_page.py [axe.min.js] [--pictures]
"""

from __future__ import annotations

import functools
import pathlib
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import Page, expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
CARD = """
  .lead, form, footer, .first > h2, #hints, #fixed, #days, main > section:not(.first) { display: none !important }
  body { height: 630px; overflow: hidden } header, main { max-width: none; padding: 0 60px }
  h1 { font-size: 126px; padding-top: 58px } .first { margin-top: 56px } #pair > div { padding: 24px 28px 30px } #pair h2 { font-size: 25px } #pair p { font-size: 84px }
"""
WIDE = """w => [...document.querySelectorAll("body *")].filter(e => e.getBoundingClientRect().right > w)
  .map(e => e.outerHTML.slice(0, 120)).slice(-3)"""


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_: object) -> None:
        pass


def use(page: Page, address: str) -> None:
    answer, says, fixed = page.locator("#answer"), page.locator("#says"), page.locator("#fixed")
    page.goto(address)
    expect(says).to_have_text("2027-12-31")
    expect(answer).to_have_text("That is not this moment.")
    expect(page.locator("#days h3")).to_have_text("Wrong on 30 days in the next ten years")
    page.select_option("#rule", "ISO")
    expect(says).to_have_text("2026-12-31")
    expect(answer).to_have_text("Right at this moment, but not always.")
    page.fill("#day", "2027-01-01T09:05")
    expect(says).to_have_text("2026-01-01")
    page.fill("#pattern", "yyyy-MM-dd")
    expect(answer).to_have_text("Nothing looks wrong.")
    page.select_option("#program", "postgres")
    expect(page.locator("#region")).to_be_hidden()
    expect(says).to_have_text("2026-01-01 09:01")
    expect(fixed).to_contain_text("YYYY-MM-DD HH24:MI")
    page.select_option("#program", "fns")
    page.fill("#pattern", "YYYY")
    expect(answer).to_contain_text("is refused")
    page.fill("#pattern", "'<img src=x>'")
    expect(says).to_have_text("<img src=x>")
    expect(page.locator("img")).to_have_count(0)
    page.fill("#pattern", "")
    expect(answer).to_have_text("Type a pattern.")


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "site")))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    address = f"http://127.0.0.1:{server.server_port}/"
    axe = [a for a in sys.argv[1:] if a.endswith(".js")]
    with sync_playwright() as play:
        browser = play.chromium.launch()
        for width, height in ((1280, 900), (390, 844), (320, 640)):
            page = browser.new_context(viewport={"width": width, "height": height}, bypass_csp=bool(axe)).new_page()
            said: list[str] = []
            page.on("console", lambda m, said=said: said.append(m.text))
            page.on("pageerror", lambda e, said=said: said.append(str(e)))
            outside: list[str] = []
            page.on("request", lambda r, o=outside: None if r.url.startswith((address, "data:")) else o.append(r.url))
            use(page, address)
            page.goto("about:blank")
            page.goto(address)
            expect(page.locator("#says")).to_have_text("2027-12-31")
            for text in (None, "yyyy-mm-DD hh:MM:SS", "M" * 80):
                if text:
                    page.fill("#pattern", text)
                wide = page.evaluate(WIDE, width)
                assert page.evaluate("document.documentElement.scrollWidth") <= width, f"wider than {width}: {wide}"
                if axe:
                    page.evaluate(pathlib.Path(axe[0]).read_text("utf-8"))
                    found = page.evaluate("axe.run().then(r => r.violations.map(v => [v.id, v.nodes[0].html]))")
                    assert not found, found
            assert not said, said
            assert not outside, outside
            print(f"{width} x {height}: fine")
        if "--pictures" in sys.argv:
            card = browser.new_context(viewport={"width": 1200, "height": 630}, bypass_csp=True).new_page()
            card.goto(address)
            expect(card.locator("#says")).to_have_text("2027-12-31")
            card.add_style_tag(content=CARD)
            card.evaluate("document.fonts.ready")
            card.screenshot(path=str(ROOT / "site" / "card.png"))
            demo = browser.new_page(viewport={"width": 1280, "height": 1240})
            demo.goto(address)
            expect(demo.locator("#says")).to_have_text("2027-12-31")
            demo.evaluate("document.fonts.ready")
            demo.screenshot(path=str(ROOT / "docs" / "demo.png"))
        browser.close()


if __name__ == "__main__":
    main()
