"""End-to-end flows for Nelipot Nails and Beauty (demo mode)."""
import os
from playwright.sync_api import sync_playwright

URL = "http://localhost:4173/"
OUT = "/tmp/flows2"; os.makedirs(OUT, exist_ok=True)
errors = []
def ok(m): print("✓", m, flush=True)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 412, "height": 900}, accept_downloads=True)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(f"PAGEERROR {e}"))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    page.goto(URL); page.wait_for_selector("text=Welcome", timeout=60000)
    M = lambda: page.locator(".modal").last
    def login(btn, hi):
        page.goto(URL + "#/login"); page.click(f"text={btn}"); page.wait_for_selector(f"text={hi}", timeout=15000)
    def logout():
        page.goto(URL + "#/more"); page.click("text=Sign out"); page.wait_for_selector("text=Welcome", timeout=10000)
    def dl(click, name):
        with page.expect_download() as d: click()
        d.value.save_as(f"{OUT}/{name}"); return d.value.suggested_filename

    # ---- new client: register with referral code, indemnity, on-location make-up booking, group booking ----
    page.goto(URL + "#/login"); page.click("text=New client? Register")
    page.fill("input[autocomplete=name]", "Naledi Khumalo"); page.fill("input[autocomplete=tel]", "071 234 5678")
    page.fill("input[placeholder='e.g. LERA7X']", "LERA7X"); page.fill("input[type=email]", "naledi@example.com"); page.fill("input[type=password]", "secret123")
    page.locator(".check input").first.check(); page.click("button:has-text('Register')")
    page.wait_for_selector("text=Health questions", timeout=10000); ok("registered with referral code → sent to indemnity")
    for chip in page.locator(".chip:has-text('No')").all(): chip.click()
    page.locator("input[placeholder='Naledi Khumalo']").fill("Naledi Khumalo")
    page.locator("canvas").scroll_into_view_if_needed(); c = page.locator("canvas").bounding_box(); page.mouse.move(c["x"] + 30, c["y"] + 80); page.mouse.down()
    for i in range(12): page.mouse.move(c["x"] + 40 + i * 20, c["y"] + 60 + (i % 3) * 20)
    page.mouse.up(); page.check("text=I have read and accept"); page.click("button:has-text('Accept and sign')")
    page.wait_for_selector("text=1. What would you like?", timeout=10000); ok("indemnity signed with signature → booking opens")
    page.click(".chip:has-text('Make-up')"); page.click("text=Day make-up")
    page.click(".chip:has-text('Come to me')"); page.fill("input[placeholder='Street, suburb']", "8 Rose Lane, Fourways"); page.locator("input[type=number]").first.fill("20")
    page.wait_for_selector("text=Travel fee:"); page.click("button:has-text('Next – choose a time')")
    page.locator(".day:not(.closed)").first.click(); page.wait_for_selector(".slot"); page.locator(".slot").first.click()
    page.click("button:has-text('Next')"); page.check("text=I understand the cancellation policy"); page.click("text=Send booking request")
    page.wait_for_selector("text=Awaiting Karin"); ok("on-location make-up booking requested with travel fee")
    page.goto(URL + "#/group-booking"); page.wait_for_selector("text=Who needs what?")
    page.locator(".card .chip:has-text('Evening')").first.click(); page.click("text=＋ Add a person")
    page.locator("input[placeholder='Name (e.g. Thuli – bridesmaid)']").last.fill("Lindi (sister)"); page.locator(".card").nth(2).locator(".chip:has-text('Day make-up')").click()
    page.locator("input[type=number]").first.fill("15"); page.locator(".form-grid input").nth(2).fill("2 Oak St")
    page.click("button:has-text('Send request')"); page.wait_for_selector("text=Group bookings"); ok("group booking request sent")
    logout()

    # ---- Karin ----
    login("Karin (owner)", "Hi Karin")
    page.goto(URL + "#/bookings?tab=requests"); page.locator(".card:has-text('Naledi')").first.click()
    M().locator("button:has-text('Confirm')").click(); page.wait_for_timeout(400); page.keyboard.press("Escape"); ok("Karin confirmed the on-location booking")
    page.goto(URL + "#/bookings?tab=groups"); page.locator(".card:has-text('Naledi')").first.click(); page.wait_for_timeout(500)
    fn = dl(lambda: M().locator("button:has-text('Send quote')").click(), "quote.pdf"); ok("group quote PDF: " + fn)
    M().locator("button:has-text('Put everyone in the calendar')").click(); page.wait_for_timeout(500); ok("group confirmed into the calendar")
    page.goto(URL + "#/calendar"); page.wait_for_timeout(500); page.screenshot(path=f"{OUT}/calendar.jpg")
    # complete today's 14:00 booking with a retail product and a tip
    page.goto(URL + "#/"); page.locator(".item:has-text('Elmarie')").first.click()
    M().locator("text=Complete & take payment").click(); page.wait_for_timeout(300)
    M().locator("select").first.select_option(index=1); M().locator(".chip:has-text('Card')").click(); M().locator("input[type=number]").last.fill("40")
    M().locator("button:has-text('Save')").click(); page.wait_for_selector("text=Done ✓", timeout=10000)
    fn = dl(lambda: M().locator("button:has-text('Receipt')").click(), "receipt.pdf"); ok("checkout with product + tip, receipt " + fn)
    M().locator("button:has-text('Close')").click(); page.keyboard.press("Escape")
    # till: sell voucher, sell package, redeem voucher on a product sale
    page.goto(URL + "#/till"); page.click(".chip:has-text('Gift vouchers')"); page.click("text=＋ Sell a voucher")
    M().locator("input").nth(1).fill("Birthday girl"); fn = dl(lambda: M().locator("button:has-text('Sell voucher')").click(), "voucher.pdf"); ok("voucher sold, receipt " + fn)
    code = page.locator(".item .t").first.inner_text().split()[0]
    page.click(".chip:has-text('Packages')"); page.locator("button:has-text('Sell')").first.click(); M().locator("select").first.select_option(label="Lerato Mokoena")
    dl(lambda: M().locator("button:has-text('Sell package')").click(), "package.pdf"); ok("package sold to Lerato")
    page.click(".chip:has-text('Sell products')"); page.click("button:has-text('Start sale')"); M().locator("select").first.select_option(index=1)
    M().locator(".chip:has-text('Voucher')").click(); M().locator("input[placeholder='e.g. GIFT7K2M']").fill(code)
    M().locator("button:has-text('Save')").click(); page.wait_for_selector("text=Done ✓", timeout=10000); M().locator("button:has-text('Close')").click(); ok(f"product sold with voucher {code}")
    # books: expense, stock purchase, cash-up, trip, invoice
    page.goto(URL + "#/books?tab=expenses"); page.click("text=＋ Expense"); M().locator("input").nth(1).fill("Takealot"); M().locator("input[type=number]").first.fill("299")
    M().locator("button:has-text('Save')").click(); page.wait_for_timeout(300); ok("expense added")
    page.goto(URL + "#/books?tab=purchases"); page.click("text=＋ Stock purchase"); M().locator("select").first.select_option(label="Acetone 1L")
    M().locator("button:has-text('Save purchase')").click(); page.wait_for_timeout(400); ok("stock purchase saved (stock + books)")
    page.goto(URL + "#/books?tab=cashup"); page.locator("input[type=number]").first.fill("100"); page.click("button:has-text('Save cash-up')"); ok("cash-up saved")
    page.goto(URL + "#/books?tab=logbook"); page.locator(".form-grid input").nth(2).fill("Client in Fourways"); page.locator(".form-grid input[type=number]").fill("24"); page.click("button:has-text('Add trip')"); ok("trip logged")
    page.goto(URL + "#/books?tab=documents"); page.click("text=＋ Invoice"); M().locator("select").first.select_option(label="Anika van Wyk")
    M().locator("input[placeholder='Description']").fill("Bridal trial make-up"); M().locator("input[placeholder='R']").fill("650")
    fn = dl(lambda: M().locator("button:has-text('Create invoice')").click(), "invoice.pdf"); ok("invoice created " + fn)
    page.goto(URL + "#/books"); page.screenshot(path=f"{OUT}/books.jpg", full_page=True)
    page.goto(URL + "#/reports"); fn = dl(lambda: page.click("text=⬇ All to Excel"), "reports.xlsx"); ok("all reports exported to Excel " + fn)
    page.click(".chip:has-text('Tax summary')"); page.screenshot(path=f"{OUT}/tax.jpg", full_page=True)
    # team: add a beautician, edit a role
    page.goto(URL + "#/staff"); page.click("text=＋ Person"); M().locator("input[type=email]").fill("zoe@nelipotnails.demo"); M().locator("input").nth(1).fill("demo12345")
    M().locator("input").nth(2).fill("Zoe (example)"); M().locator("select").first.select_option(label="Beautician"); M().locator(".chip:has-text('Waxing')").click()
    M().locator("button:has-text('Create account')").click(); page.wait_for_selector("text=Zoe (example)"); ok("beautician added with role")
    page.locator(".item:has-text('Secretary'):has-text('permissions')").click(); M().locator("label:has-text('See bookkeeping')").click(); M().locator("button:has-text('Save role')").click(); ok("secretary role edited")
    page.goto(URL + "#/moderation"); page.locator(".chip:has-text('Reviews')").click(); page.locator("button:has-text('Approve')").first.click(); ok("review approved")
    page.goto(URL + "#/broadcasts"); page.locator(".chip:has-text('Use special')").first.click(); page.locator("button:has-text('Send to')").click(); ok("broadcast sent")
    logout()

    # ---- secretary confirms, accountant sees books, tech can't confirm ----
    login("Precious (secretary)", "Hi Precious"); page.goto(URL + "#/bookings?tab=requests"); page.locator(".card").first.click()
    assert M().locator("button:has-text('Confirm')").count() == 1; ok("secretary can confirm (role permission)"); page.keyboard.press("Escape")
    page.goto(URL + "#/books"); page.wait_for_timeout(400); assert "books" in page.url; ok("secretary now sees bookkeeping after role edit"); logout()
    login("Sonja (accountant)", "Hi Sonja"); page.goto(URL + "#/calendar"); page.wait_for_timeout(300)
    page.goto(URL + "#/clients"); page.wait_for_timeout(300); assert "clients" not in page.url; ok("accountant blocked from client database")
    page.goto(URL + "#/books?tab=commission"); page.wait_for_selector("text=Thandi"); ok("accountant sees commission"); logout()
    login("Thandi (nail tech)", "Hi Thandi"); page.goto(URL + "#/bookings?tab=requests")
    if page.locator(".card").count(): page.locator(".card").first.click(); assert M().locator("button:has-text('Confirm')").count() == 0
    ok("nail tech cannot confirm"); page.goto(URL + "#/books?tab=commission"); page.wait_for_selector("text=My commission"); ok("nail tech sees own commission"); logout()

    # ---- client: wallet, review ----
    login("Lerato (client)", "Hi Lerato"); page.goto(URL + "#/wallet"); page.wait_for_selector("text=5 Fills package"); ok("client wallet shows new package")
    page.goto(URL + "#/my-bookings"); page.locator("button:has-text('Rate this visit')").first.click(); page.wait_for_selector("text=How was your visit")
    page.fill("textarea", "Lovely as always!"); page.click("button:has-text('Send review')"); page.wait_for_timeout(400); ok("client left a review")
    page.goto(URL + "#/notifications"); page.screenshot(path=f"{OUT}/notes.jpg", full_page=True)
    b.close()

print("\nERRORS:\n" + "\n".join(errors) if errors else "\nNO ERRORS")
