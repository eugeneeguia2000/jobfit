"""End-to-end browser test (Playwright + Chromium).

Serves the repo's parent folder so the app lives at http://127.0.0.1:PORT/jobfit/,
the same sub-path GitHub Pages uses. Run from the repo root:

    python3 tests/e2e.py [--screenshot out.png]

The repo folder must be named "jobfit" (as when cloned from github.com/<you>/jobfit).
"""
import functools
import http.server
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
assert ROOT.name == "jobfit", "clone the repo into a folder named 'jobfit'"


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT.parent))
    handler.log_message = lambda *a: None
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def main():
    shot = sys.argv[sys.argv.index("--screenshot") + 1] if "--screenshot" in sys.argv else None
    srv = serve()
    url = f"http://127.0.0.1:{srv.server_port}/jobfit/"
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1200, "height": 900})
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)

        # 1) PDF upload -> local extraction
        page.set_input_files("#pdf", str(ROOT / "samples" / "sample-resume.pdf"))
        page.wait_for_function("document.querySelector('#resume').value.length > 200", timeout=20000)
        resume = page.input_value("#resume")
        assert "B.S. in Statistics" in resume, resume[:300]
        assert "Familiar with Docker" in resume

        # 2) Job description + rule-only analysis
        page.fill("#jd", (ROOT / "samples" / "sample-job.txt").read_text())
        page.uncheck("#semantic")
        page.click("#analyze")
        page.wait_for_selector("#results:not([hidden])", timeout=20000)
        big = page.inner_text(".cov-big")
        assert big.startswith("5 / 6"), big
        assert page.locator(".badge-Missing").count() == 1
        assert "rule-only" in page.inner_text(".mode")

        # 3) Filters
        page.click(".chip[data-filter='Review']")
        assert page.locator(".item").count() == 2
        page.click(".chip[data-filter='all']")

        # 4) Semantic on: must either work or fall back cleanly (CDN may be unreachable)
        page.check("#semantic")
        page.click("#analyze")
        page.wait_for_function("/Done\\.|wrong/.test(document.querySelector('#status').textContent)", timeout=120000)
        status = page.inner_text("#status")
        assert "Done." in status, status
        mode = page.inner_text(".mode")
        print("semantic run mode:", mode)

        if shot:
            page.click(".chip[data-filter='all']")
            page.screenshot(path=shot, full_page=True)

        # 5) Mobile layout: no horizontal scroll
        page.set_viewport_size({"width": 375, "height": 800})
        overflow = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        assert overflow <= 0, f"horizontal overflow {overflow}px"

        # 6) Load sample + Clear
        page.click("#clear")
        assert page.input_value("#resume") == "" and page.is_hidden("#results")
        page.click("#sample")
        page.wait_for_function("document.querySelector('#jd').value.includes('Requirements')")

        # 7) Opened by double-click (file://): analysis and sample must still work.
        fpage = browser.new_page()
        if "--offline-cdn" not in sys.argv:
            # Simulate jsDelivr with the vendored PDF.js (same API) so the file:// path is exercised offline.
            def cdn(route):
                rel = route.request.url.split("pdfjs-dist@4.10.38/", 1)[1].replace("build/", "", 1)
                f = ROOT / "vendor" / "pdfjs" / rel
                if not f.is_file():
                    return route.fulfill(status=404, headers={"Access-Control-Allow-Origin": "*"})
                ctype = "text/javascript" if f.suffix == ".mjs" else "application/octet-stream"
                route.fulfill(status=200, body=f.read_bytes(), headers={"Access-Control-Allow-Origin": "*", "Content-Type": ctype})
            fpage.route("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**", cdn)
        fpage.on("pageerror", lambda e: errors.append("file:// " + str(e)))
        fpage.goto((ROOT / "index.html").as_uri())
        assert "jsDelivr" in fpage.inner_text("#pdfName")
        fpage.click("#sample")
        fpage.uncheck("#semantic")
        fpage.click("#analyze")
        fpage.wait_for_selector("#results:not([hidden])", timeout=20000)
        assert fpage.inner_text(".cov-big").startswith("5 / 6")
        # PDF via CDN: works online; offline it must fail with a helpful message, not silently.
        fpage.set_input_files("#pdf", str(ROOT / "samples" / "sample-resume.pdf"))
        fpage.wait_for_function("/Extracted|Could not/.test(document.querySelector('#status').textContent)", timeout=30000)
        print("file:// PDF status:", fpage.inner_text("#status"))
        if "--offline-cdn" not in sys.argv:
            assert "Extracted" in fpage.inner_text("#status")
            assert "B.S. in Statistics" in fpage.input_value("#resume")

        browser.close()
    srv.shutdown()
    assert not errors, errors
    print("e2e OK")


if __name__ == "__main__":
    main()
