"""End-to-end flow test in demo mode: booking, confirmation, comments, chat, uploads, stock, permissions."""
import os
from playwright.sync_api import sync_playwright, expect

URL = "http://localhost:4173/"
OUT = "/tmp/flows"; os.makedirs(OUT, exist_ok=True)
errors, log = [], []
def ok(m): log.append("✓ " + m); print("✓", m, flush=True)

with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    ctx = b.new_context(viewport={"width": 412, "height": 900}, accept_downloads=True)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(f"PAGEERROR {e}"))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    page.on("dialog", lambda d: d.accept())
    page.goto(URL); page.wait_for_selector("text=Welcome", timeout=30000)

    def login(btn, hi):
        page.goto(URL + "#/login"); page.click(f"text={btn}"); page.wait_for_selector(f"text={hi}", timeout=15000)
    def logout():
        page.goto(URL + "#/more"); page.click("text=Sign out"); page.wait_for_selector("text=Welcome", timeout=10000)

    # ---- client books ----
    login("Lerato (client)", "Hi Lerato")
    page.goto(URL + "#/book")
    page.click("text=Biogel Clear/Colour Overlay")
    page.click("button:has-text('Next – choose a time')")
    page.locator(".day:not(.closed)").first.click()
    page.wait_for_selector(".slot")
    first_slot = page.locator(".slot").first.inner_text()
    page.locator(".slot").first.click()
    page.click("button:has-text('Next')")
    page.fill("textarea", "Test booking – teal glitter please")
    page.set_input_files("input[type=file]", "/home/claude/nelipot/public/demo/teal-gold-glitter.jpg")
    page.check("text=I understand the cancellation policy")
    page.click("text=Send booking request")
    page.wait_for_selector("text=Awaiting Karin", timeout=10000)
    ok(f"client booking request sent ({first_slot})")

    # comment + download
    page.goto(URL + "#/gallery"); page.locator(".gallery .g").first.click()
    page.fill("input[placeholder='Write a comment…']", "Love this!")
    page.click("button:has-text('Post')")
    page.wait_for_selector("text=Waiting for Karin’s approval")
    ok("comment posted, pending approval")
    with page.expect_download() as d:
        page.click("text=Download")
    d.value.save_as(f"{OUT}/downloaded.jpg"); ok("client downloaded photo: " + d.value.suggested_filename)
    page.keyboard.press("Escape")

    page.goto(URL + "#/chat"); page.fill("input[placeholder='Type a message…']", "Hi Karin, test message"); page.click("button:has-text('Send')")
    page.wait_for_selector("text=Hi Karin, test message"); ok("client chat message sent")
    logout()

    # ---- Karin ----
    login("Karin (owner)", "Hi Karin")
    page.goto(URL + "#/bookings?tab=requests")
    page.locator(".card:has-text('Lerato Mokoena')").first.click()
    page.fill("input[placeholder='e.g. Please bring your colour']", "See you then!")
    page.click("button:has-text('Confirm')")
    page.wait_for_timeout(500); ok("Karin confirmed booking")
    page.keyboard.press("Escape")

    page.goto(URL + "#/comments"); page.locator(".card:has-text('Love this!') button:has-text('Approve')").click()
    page.wait_for_timeout(400); ok("Karin approved comment")

    page.goto(URL + "#/inbox"); page.click("text=Lerato Mokoena")
    page.fill("input[placeholder='Type a message…']", "Hi Lerato, reply from Karin"); page.click("button:has-text('Send')")
    page.wait_for_selector("text=reply from Karin"); ok("Karin replied in chat")

    # upload photo + video
    page.goto(URL + "#/gallery"); before = page.locator(".gallery .g").count()
    page.click("text=＋ Upload")
    page.locator(".modal input[type=file]").first.set_input_files(["/home/claude/nelipot/public/demo/ruby-chrome.jpg", "/tmp/test-nails.webm"])
    page.fill(".modal input[placeholder='e.g. Teal glitter overlay']", "Upload test")
    page.locator(".modal select").nth(1).select_option(label="Lerato Mokoena")
    page.click(".modal button:has-text('Upload 2')")
    page.wait_for_selector(".modal", state="detached", timeout=60000)
    page.wait_for_timeout(800)
    after = page.locator(".gallery .g").count(); ok(f"uploaded photo + video ({before} -> {after})")
    page.locator(".gallery .g").first.click()
    with page.expect_download() as d:
        page.click("text=Download")
    d.value.save_as(f"{OUT}/uploaded-video" + os.path.splitext(d.value.suggested_filename)[1]); ok("video downloaded " + d.value.suggested_filename)
    page.keyboard.press("Escape")
    page.locator(".gallery .g").nth(1).click()
    with page.expect_download() as d:
        page.click("text=Download")
    d.value.save_as(f"{OUT}/uploaded-photo.jpg"); page.keyboard.press("Escape")

    # complete appointment with payment (today 14:00 Elmarie)
    page.goto(URL + "#/"); page.locator(".item:has-text('Elmarie')").first.click()
    page.click("text=Complete & take payment"); page.locator(".modal").last.locator(".chip:has-text('Cash')").click(); page.locator(".modal").last.locator("input[type=number]").nth(2).fill("50")
    page.locator(".modal").last.locator("button:has-text('Save')").click(); page.wait_for_timeout(500); ok("completed appointment with payment + tip")
    page.keyboard.press("Escape")

    # stock flow
    page.goto(URL + "#/stock"); page.click("button:has-text('Add to order list')"); page.wait_for_timeout(300)
    page.locator(".card:has-text('Nail supply store') button:has-text('Mark ordered')").first.click(); page.wait_for_timeout(300)
    page.locator(".item:has-text('Full cover tips') button:has-text('Received')").click(); page.wait_for_timeout(300)
    page.click("text=📦 Stock"); txt = page.locator(".item:has-text('Full cover tips')").inner_text(); ok("stock received: " + txt.replace("\n", " | "))

    # permissions: price list -> clients only
    page.goto(URL + "#/permissions"); page.locator(".card:has-text('Price list') .chip:has-text('Clients')").click(); page.wait_for_timeout(300)
    page.screenshot(path=f"{OUT}/permissions.jpg", full_page=True)
    logout()
    assert page.locator(".bottomnav a:has-text('Prices')").count() == 0
    ok("guest no longer sees the price list")
    page.goto(URL + "#/prices"); page.wait_for_timeout(300); assert "login" in page.url; ok("guest redirected to sign-in for prices")

    # client sees confirmation + reply
    login("Lerato (client)", "Hi Lerato")
    page.goto(URL + "#/notifications"); page.wait_for_timeout(400)
    page.screenshot(path=f"{OUT}/client-notifications.jpg", full_page=True)
    t = page.inner_text("body"); assert "Booking confirmed" in t and "comment is live" in t and "New photos" in t; ok("client got confirmation, comment-live and new-photo notifications")
    page.goto(URL + "#/my-bookings"); assert page.locator("text=Confirmed").count() >= 2; ok("client sees booking confirmed")
    logout()

    # tech cannot confirm
    login("Thandi (tech)", "Hi Thandi")
    page.goto(URL + "#/bookings?tab=requests"); page.locator(".card").first.click()
    assert page.locator(".modal button:has-text('Confirm')").count() == 0; ok("tech cannot confirm bookings")
    page.goto(URL + "#/comments"); page.wait_for_timeout(300); assert "comments" not in page.url; ok("tech blocked from comment approval")
    b.close()

print("\nERRORS:\n" + "\n".join(errors) if errors else "\nNO ERRORS")
