"""Backup → delete a client → restore → client is back (demo mode)."""
import zipfile, json
from playwright.sync_api import sync_playwright
URL = "http://localhost:4173/"; errors = []
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 412, "height": 900}, accept_downloads=True); page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL); page.wait_for_selector("text=Welcome", timeout=60000)
    page.goto(URL + "#/login"); page.click("text=Karin (owner)"); page.wait_for_selector("text=Hi Karin")
    page.goto(URL + "#/settings"); page.wait_for_selector("text=Backup & restore")
    page.check("text=Include photos and files")
    with page.expect_download(timeout=60000) as d: page.click("text=Make a backup now")
    d.value.save_as("/tmp/backup.zip"); print("✓ backup downloaded:", d.value.suggested_filename)
    z = zipfile.ZipFile("/tmp/backup.zip"); meta = json.loads(z.read("backup.json"))["meta"]
    print(f"✓ zip has {meta['rows']} records, {meta['files']} files, {len(z.namelist())} entries")
    page.goto(URL + "#/clients"); page.click("text=Michelle Botha"); page.click("text=Delete client"); page.locator(".modal button:has-text('Delete')").click(); page.wait_for_timeout(500)
    page.goto(URL + "#/clients"); page.wait_for_timeout(400); assert page.locator("text=Michelle Botha").count() == 0; print("✓ client deleted")
    page.goto(URL + "#/settings"); page.wait_for_selector("text=Backup & restore")
    page.locator("#backup input[type=file]").set_input_files("/tmp/backup.zip"); page.wait_for_selector("text=Restore this backup")
    page.click("text=Restore this backup"); page.locator(".modal button:has-text('Restore')").click()
    page.wait_for_selector("text=Restored", timeout=60000); print("✓", page.locator(".toast").inner_text())
    page.goto(URL + "#/clients"); page.wait_for_timeout(500); assert page.locator("text=Michelle Botha").count() == 1; print("✓ client is back after restore")
    page.goto(URL + "#/settings"); page.wait_for_timeout(300); page.locator("#backup").scroll_into_view_if_needed(); page.screenshot(path="/tmp/backup_panel.jpg")
    b.close()
print("ERRORS:", errors) if errors else print("NO ERRORS")
