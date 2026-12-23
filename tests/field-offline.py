"""Run from repository root with Python Playwright, WebKit and Pillow.
Uses only a loopback server, synthetic images and isolated browser contexts.
"""
import io
import json
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from PIL import Image
from playwright.sync_api import sync_playwright


class Shell(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def prepared(browser, device):
    context = browser.new_context(**device, timezone_id="Asia/Qatar", locale="ar-QA")
    context.set_default_timeout(12000)
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Shell, directory="public")) as server:
        url = f"http://127.0.0.1:{server.server_port}/notebook.html"
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            page = context.new_page()
            page.goto(url)
            page.wait_for_function("!!navigator.serviceWorker.controller")
        finally:
            server.shutdown()
    # Keep the origin unavailable for the rest of the test, including new tabs.
    page.reload()
    page.wait_for_selector("[data-a=quick11]")
    assert page.evaluate("document.dir") == "rtl"
    return page


def click(page, action):
    page.locator(f'[data-a="{action}"]:visible').first.click()


def submit(page):
    page.locator("#form .foot button").first.click()


def photo(page, action, color):
    image = io.BytesIO()
    Image.new("RGB", (320, 240), color).save(image, "JPEG")
    with page.expect_file_chooser() as chooser:
        click(page, action)
    chooser.value.set_files(dict(name=color+".jpg", mimeType="image/jpeg", buffer=image.getvalue()))


def snap(page):
    return page.evaluate("Quick11.snapshot().data")


def reopen(page):
    context, url = page.context, page.url
    page.close(run_before_unload=True)
    page = context.new_page()
    page.goto(url)
    click(page, "quick11")
    return page


def restore(page, data, message):
    click(page, "prefs")
    page.locator("#importer").set_input_files(
        dict(name="backup.json", mimeType="application/json", buffer=json.dumps(data).encode()))
    page.locator("#sheetTitle").get_by_text("مراجعة الاسترجاع").wait_for()
    assert message in page.locator("#form").inner_text()
    submit(page)
    page.locator("#form").wait_for(state="hidden")


def run(browser, device):
    page = prepared(browser, device)
    click(page, "quick11")
    memo = page.locator("[name=qmemo]")
    page.locator("[name=qsite]").fill("فيلا ١٢")
    memo.fill("الفيلا ١٣ المطبخ فيه تسريب")
    submit(page)
    page.get_by_text("راجع خانة الموقع", exact=False).first.wait_for()
    assert not snap(page)["rows"]
    for code in ["١٢ أ", "12 A", "١٢ – ب", "12\u202fA"]:
        memo.fill("فيلا " + code + "، المجلس فيه رطوبة")
        submit(page)
        page.get_by_text("راجع خانة الموقع", exact=False).first.wait_for()
        assert not snap(page)["rows"]
    memo.fill("فيلا١٢، المجلس فيه رطوبة، وفيلا١٣ السطح فيه تسريب")
    submit(page)
    page.get_by_text("أكثر من موقع", exact=False).first.wait_for()
    memo.fill("فيلا ١٢، المجلس صبغه يتقشر، غرفة ٣ فيها رطوبة، وباكر بيغطون تمديدات حمام الدور الأول")
    submit(page)
    page.locator("#q11card2 .advise").first.wait_for()
    assert page.locator(".q11card").count() == 3
    photo(page, "qpick", "teal")
    photo(page, "qextra", "orange")
    page.locator("[data-a=qdetail]").first.wait_for()
    draft = snap(page)
    page = reopen(page)
    assert snap(page) == draft
    click(page, "qclear")
    page.locator("[data-a=qdetail]").wait_for(state="hidden")
    assert snap(page)["rows"][0]["before"] == draft["rows"][0]["photos"][0]
    page.evaluate("""() => {
        DB.walk = async () => {throw new DOMException('full','QuotaExceededError')}
    }""")
    page.locator("[name=qtitle0]").fill("تعديل لم يحفظ")
    with page.expect_download() as download:
        page.locator("#qrescue button").click()
    data = json.loads(download.value.path().read_text())
    assert data["round"] == snap(page)
    page = reopen(page)
    original = snap(page)
    assert original != data["round"]
    click(page, "close")
    restore(page, data, "مسوّدتين")
    assert snap(page) == original
    page.context.close()

    page = prepared(browser, device)
    legacy = data.copy()
    del legacy["round"]
    # A new backup missing a declared round must be rejected before preview.
    assert "counts" in legacy
    click(page, "prefs")
    page.locator("#importer").set_input_files(dict(
        name="incomplete.json", mimeType="application/json", buffer=json.dumps(legacy).encode()))
    page.locator("#error").filter(has_text="تعذّرت قراءة النسخة كاملة").wait_for()
    assert not snap(page) and page.evaluate("all().length===0")
    click(page, "close")
    # Actual pre-round exports never included the later counts field.
    del legacy["counts"]
    restore(page, legacy, "بنضيف")
    assert not snap(page)
    restore(page, data, "بنسترجع")
    restore(page, data, "موجودة")
    assert snap(page) == data["round"]
    click(page, "quick11")
    submit(page)
    page.wait_for_function("all().length===3")
    assert page.evaluate("all().every(b=>b.site==='فيلا ١٢') && all()[2].roundHold")
    assert page.evaluate("all()[0].before") == original["rows"][0]["before"]
    page.locator("#form [data-a=view]").first.click()
    click(page, "edit")
    page.locator("[name=site]").fill("فيلا ١٣")
    submit(page)
    page.wait_for_function("all()[0].site==='فيلا ١٣'")
    click(page, "round11")
    assert page.locator("#form [data-a=view]").count() == 1
    click(page, "close")
    click(page, "back")
    page.locator("#scope").select_option("فيلا ١٢")
    click(page, "round11")
    assert page.locator("#form [data-a=view]").count() == 2
    click(page, "close")
    page.locator('[data-a=nav][data-v=report]').first.click()
    click(page, "round11")
    assert page.locator("#form [data-a=view]").count() == 2
    page.evaluate("() => { window.print = () => window.printed=true }")
    click(page, "print")
    page.wait_for_function("window.printed === true")
    assert page.locator("#paper img").count() == 0
    assert "فيلا ١٣" not in page.locator("#paper").text_content()
    click(page, 'quick11')
    page.locator('[name=qmemo]').fill('فيلا ١٢، المجلس فيه رطوبة، باجر بيدفنون مواسير الحوش بدون فحص')
    submit(page)
    assert page.locator('[name=qtake1]').is_checked()
    submit(page)
    page.wait_for_function("all().some(b=>b.roundHold && b.roundRaw.includes('بدون فحص'))")
    page.reload()
    page.wait_for_function("all().some(b=>b.roundHold && b.roundRaw.includes('بدون فحص'))")
    page.context.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        webkit = playwright.webkit.launch(executable_path=os.getenv("WEBKIT_BIN"))
        run(webkit, playwright.devices["iPhone 15"])
        print("Offline field round passed on WebKit", webkit.version)
        webkit.close()
