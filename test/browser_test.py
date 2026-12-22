# Real-browser test with Chrome's fake webcam (a moving test pattern).
# Run from the repo folder: python3 test/browser_test.py
import http.server, threading, functools, os, sys
from playwright.sync_api import sync_playwright

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
handler = functools.partial(Quiet, directory=root)
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8765), handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()

ok = True
def check(name, cond):
    global ok
    print(("PASS " if cond else "FAIL ") + name)
    ok = ok and cond

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
    for label, size in [("pc", {"width": 1200, "height": 900}), ("phone", {"width": 390, "height": 844})]:
        ctx = b.new_context(viewport=size)
        ctx.grant_permissions(["camera"], origin="http://127.0.0.1:8765")
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://127.0.0.1:8765/")
        page.wait_for_selector("#timeline li")
        check(f"[{label}] app opens and logs app.opened", "app.opened" in page.inner_text("#timeline"))

        page.click("#camToggle")
        page.wait_for_function("document.querySelector('#camNumbers').textContent.startsWith('motion')", timeout=8000)
        page.wait_for_timeout(2500)
        check(f"[{label}] camera gives numbers", "motion" in page.inner_text("#camNumbers"))
        page.click("#camCalibrate")
        page.wait_for_timeout(2500)
        tl = page.inner_text("#timeline")
        check(f"[{label}] camera events logged", "camera.on" in tl and "camera.calibrated" in tl)
        check(f"[{label}] presence works after calibrate", "vs empty seat —" not in page.inner_text("#camNumbers"))

        page.fill("#should", "physics\nCP practice")
        page.fill("#shouldnt", "what-if rabbit holes")
        page.click("#saveLists")
        page.reload(); page.wait_for_selector("#timeline li")
        check(f"[{label}] lists survive reload", page.input_value("#should") == "physics\nCP practice")

        page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        page.wait_for_timeout(300)
        check(f"[{label}] visibility event logged", "app.visible" in page.inner_text("#timeline"))
        page.screenshot(path=f"/tmp/monitor-{label}.png", full_page=True)
        check(f"[{label}] no JS errors", not errors)
        if errors: print(errors)
        ctx.close()
    b.close()
srv.shutdown()
sys.exit(0 if ok else 1)
