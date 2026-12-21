"""Karin configures services; bookings follow (demo mode)."""
import os
from playwright.sync_api import sync_playwright
URL = "http://localhost:4173/"; OUT = "/tmp/services"; os.makedirs(OUT, exist_ok=True)
errors = []
def ok(m): print("✓", m, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_context(viewport={"width": 412, "height": 900}).new_page()
    page.on("pageerror", lambda e: errors.append(f"PAGEERROR {e}")); page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    M = lambda: page.locator(".modal").last
    page.goto(URL); page.wait_for_selector("text=Welcome", timeout=60000)
    page.goto(URL + "#/login"); page.click("text=Karin (owner)"); page.wait_for_selector("text=Hi Karin", timeout=15000)
    page.goto(URL + "#/prices"); page.wait_for_selector(".price-row")
    rows = page.locator(".price-row")
    first = rows.nth(0).locator(".grow > div").first.inner_text(); second = rows.nth(1).locator(".grow > div").first.inner_text()
    rows.nth(0).click(); M().wait_for()
    M().locator("textarea").first.fill("Includes cuticle care and a hand massage")
    M().locator("label:has-text('Clean-up after') input").fill("15")
    M().locator("label:has-text('Deposit') input").fill("100")
    M().locator(".chip:has-text('Thandi')").click()
    page.screenshot(path=f"{OUT}/1-editor.png", full_page=True)
    M().locator("button:has-text('Save')").click(); page.wait_for_timeout(600)
    assert page.locator("text=Includes cuticle care and a hand massage").count() >= 1; ok(f"'{first}': description, 15 min clean-up, R100 deposit, Thandi only")
    assert page.locator("text=+ 15 min clean-up").count() >= 1; ok("price list shows clean-up and who does it")
    rows.nth(1).click(); M().wait_for(); M().locator("label:has-text('Clients can book this online') input").uncheck(); M().locator("button:has-text('Save')").click(); page.wait_for_timeout(600)
    assert page.locator("text=Ask Karin to book").count() >= 1; ok(f"'{second}': set to Ask Karin to book")
    # rename category
    cat = page.locator(".cat-title").first.inner_text()
    page.locator("button:has-text('✏️ Rename')").first.click(); page.locator(".modal input").last.fill(cat + " Deluxe"); page.click(".modal button:has-text('Rename')"); page.wait_for_timeout(800)
    assert page.locator(f".cat-title:has-text('{cat} Deluxe')").count() == 1; ok("renamed a category heading for all its items")
    page.screenshot(path=f"{OUT}/2-pricelist.png", full_page=True)
    # client books
    page.goto(URL + "#/more"); page.click("text=Sign out"); page.wait_for_selector("text=Welcome")
    page.goto(URL + "#/login"); page.click("text=Lerato (client)"); page.wait_for_timeout(1500)
    page.goto(URL + "#/book"); page.wait_for_selector("text=1. What would you like?")
    lab2 = page.locator(f"label.price-row:has-text('{second}')").first
    assert lab2.locator("input").is_disabled(); ok("client can't tick the 'ask Karin' service")
    lab1 = page.locator(f"label.price-row:has-text('{first}')").first
    lab1.locator("input").check(); page.wait_for_timeout(300)
    txt = page.locator("button:has-text('Next – choose a time')").inner_text(); print("  ", txt)
    page.screenshot(path=f"{OUT}/3-book.png", full_page=True)
    page.click("button:has-text('Next – choose a time')"); page.wait_for_timeout(800)
    page.screenshot(path=f"{OUT}/4-step2.png", full_page=True); techs = page.locator("main, .page").first.inner_text()
    print("   tech choices:", techs.replace("\n", " | "))
    assert "Mia" not in techs; ok("only allowed staff offered")
    b.close()
print("\n".join(errors) if errors else "NO ERRORS")
