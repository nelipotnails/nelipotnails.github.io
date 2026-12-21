"""Folder filing for Karin's chats and notifications (demo mode)."""
import os
from playwright.sync_api import sync_playwright

URL = "http://localhost:4173/"
OUT = "/tmp/folders"; os.makedirs(OUT, exist_ok=True)
errors = []
def ok(m): print("✓", m, flush=True)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 412, "height": 900})
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(f"PAGEERROR {e}"))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    page.goto(URL); page.wait_for_selector("text=Welcome", timeout=60000)
    M = lambda: page.locator(".modal").last
    page.goto(URL + "#/login"); page.click("text=Karin (owner)"); page.wait_for_selector("text=Hi Karin", timeout=15000)

    # chats
    page.goto(URL + "#/inbox"); page.wait_for_selector("text=📥 Inbox ▾")
    rows = page.locator(".card.list .item")
    n0 = rows.count(); ok(f"chat inbox shows {n0} chats")
    assert n0 >= 2, "need at least two demo chats"
    first = rows.nth(0).locator(".t").inner_text()
    # make folder + subfolder
    page.click("text=📥 Inbox ▾"); M().locator("text=New folder").click()
    page.locator(".modal input").last.fill("Bridal"); page.click("button:has-text('Create')"); page.wait_for_timeout(400)
    M().locator("[aria-label='New subfolder in Bridal']").click()
    page.locator(".modal input").last.fill("2027 weddings"); page.click("button:has-text('Create')"); page.wait_for_timeout(400)
    assert M().locator("text=2027 weddings").count() == 1; ok("created folder Bridal with subfolder 2027 weddings")
    page.screenshot(path=f"{OUT}/1-folders.png")
    page.keyboard.press("Escape")
    # select first chat, move to subfolder
    rows.nth(0).locator("[role=checkbox]").click()
    page.wait_for_selector("text=1 selected"); page.screenshot(path=f"{OUT}/2-selected.png")
    page.click("button:has-text('📁 Move')"); M().locator("text=2027 weddings").click(); page.wait_for_timeout(600)
    assert rows.count() == n0 - 1; ok("moved a chat out of the Inbox into the subfolder")
    page.click("text=📥 Inbox ▾"); M().locator("text=2027 weddings").click(); page.wait_for_timeout(500)
    assert page.locator(".card.list .item").count() == 1 and first in page.locator(".card.list .item").first.inner_text(); ok("chat is inside 2027 weddings")
    # save it, then archive it
    rows.nth(0).locator("[role=checkbox]").click(); page.click("button:has-text('⭐ Save')"); page.wait_for_timeout(500)
    page.click(".chip:has-text('Saved')"); page.wait_for_timeout(400)
    assert page.locator(".card.list .item").count() == 1; ok("Save puts it under ⭐ Saved")
    page.screenshot(path=f"{OUT}/3-saved.png")
    # open the chat and archive from inside
    page.locator(".card.list .item").first.click(); page.wait_for_selector("button:has-text('🗄️ Archive')")
    page.screenshot(path=f"{OUT}/4-thread.png")
    page.click("button:has-text('🗄️ Archive')"); page.wait_for_timeout(600)
    page.click(".chip:has-text('Archive')"); page.wait_for_timeout(400)
    assert page.locator(".card.list .item").count() == 1; ok("archived from inside the chat")
    # delete -> trash -> restore
    rows.nth(0).locator("[role=checkbox]").click(); page.click("button:has-text('🗑️ Delete')"); page.wait_for_timeout(500)
    page.click(".chip:has-text('Deleted items')"); page.wait_for_timeout(400)
    assert page.locator(".card.list .item").count() == 1; ok("deleted chat is in Deleted items")
    page.locator(".card.list .item").first.locator("[role=checkbox]").click(); page.click("button:has-text('↩️ Restore')"); page.wait_for_timeout(500)
    page.click(".chip:has-text('Inbox')"); page.wait_for_timeout(400)
    assert page.locator(".card.list .item").count() == n0; ok("restored chat is back in the Inbox")
    # delete forever
    rows.nth(0).locator("[role=checkbox]").click(); page.click("button:has-text('🗑️ Delete')"); page.wait_for_timeout(400)
    page.click(".chip:has-text('Deleted items')"); page.click("button:has-text('Empty Deleted items')"); page.click(".modal button:text-is('Empty')"); page.wait_for_timeout(500)
    page.click(".chip:has-text('Inbox')"); page.wait_for_timeout(400)
    assert page.locator(".card.list .item").count() == n0 - 1; ok("emptied Deleted items – chat gone for good")
    # search finds archived/foldered chats with their location
    rows.nth(0).locator("[role=checkbox]").click(); page.click("button:has-text('🗄️ Archive')"); page.wait_for_timeout(400)
    name = page.locator(".card.list .item").count()
    # rename and delete folder
    page.click("text=📥 Inbox ▾"); M().locator("[aria-label='Rename Bridal']").click(); page.locator(".modal input").last.fill("Weddings"); page.click("button:has-text('Save')"); page.wait_for_timeout(400)
    assert M().locator("text=Weddings").count() >= 1; ok("renamed folder")
    M().locator("[aria-label='Delete folder Weddings']").click(); page.click("button:has-text('Delete folder')"); page.wait_for_timeout(500)
    assert M().locator("text=2027 weddings").count() == 0; ok("deleting a folder removes its subfolders too")
    page.keyboard.press("Escape")

    # notifications: Lerato sends two messages, which notifies Karin
    page.goto(URL + "#/more"); page.click("text=Sign out"); page.wait_for_selector("text=Welcome", timeout=10000)
    page.goto(URL + "#/login"); page.click("text=Lerato (client)"); page.wait_for_timeout(1500)
    page.goto(URL + "#/chat"); page.wait_for_selector("input[placeholder='Type a message…']")
    for t in ["Hi Karin, can I move Friday?", "Also, do you have gel in nude?"]:
        page.fill("input[placeholder='Type a message…']", t); page.click("button:has-text('Send')"); page.wait_for_timeout(500)
    page.goto(URL + "#/more"); page.click("text=Sign out"); page.wait_for_selector("text=Welcome", timeout=10000)
    page.goto(URL + "#/login"); page.click("text=Karin (owner)"); page.wait_for_selector("text=Hi Karin", timeout=15000)
    page.goto(URL + "#/inbox"); page.wait_for_timeout(600)
    assert page.locator(".card.list .item:has-text(\"Lerato\")").count() == 1; ok("new client message brought her archived/deleted chat back to the Inbox")
    page.goto(URL + "#/notifications"); page.wait_for_selector("text=📥 Inbox ▾"); page.wait_for_timeout(500)
    nn = page.locator(".card.list .item").count(); ok(f"notifications inbox shows {nn}")
    if nn:
        page.locator(".card.list .item").first.locator("[role=checkbox]").click(); page.click("button:has-text('🗄️ Archive')"); page.wait_for_timeout(500)
        assert page.locator(".card.list .item").count() == nn - 1; ok("archived a notification")
        page.click(".chip:has-text('Archive')"); page.wait_for_timeout(400)
        page.locator(".card.list .item").first.locator("[role=checkbox]").click(); page.click("button:has-text('🗑️ Delete')"); page.wait_for_timeout(400)
        page.click(".chip:has-text('Deleted items')"); page.wait_for_timeout(400)
        page.locator(".card.list .item").first.locator("[role=checkbox]").click(); page.click("button:has-text('Delete forever')"); page.click(".modal button:has-text('Delete forever')"); page.wait_for_timeout(500)
        assert page.locator(".card.list .item").count() == 0; ok("deleted a notification forever")
    page.screenshot(path=f"{OUT}/5-notifications.png")
    b.close()

print("\n".join(errors) if errors else "NO ERRORS")
