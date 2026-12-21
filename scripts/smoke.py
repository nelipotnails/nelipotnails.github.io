"""Smoke test: every screen as each role; reports console errors."""
import sys, os
from playwright.sync_api import sync_playwright

URL = "http://localhost:4173/"
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/shots"
os.makedirs(OUT, exist_ok=True)
errors = []
ROLES = [
    ("Lerato (client)", "Hi Lerato", "c", ["gallery", "book", "my-bookings", "chat", "more", "loyalty", "specials", "prices", "aftercare", "qualifications", "profile", "notifications", "about", "wallet", "group-booking", "team", "reviews", "indemnity"]),
    ("Karin (owner)", "Hi Karin", "k", ["calendar", "bookings", "bookings?tab=groups", "bookings?tab=waitlist", "clients", "inbox", "more", "gallery", "moderation", "availability", "stock", "reports", "staff", "settings", "permissions", "prices", "specials", "qualifications", "till", "books", "books?tab=expenses", "books?tab=commission", "broadcasts", "team", "reviews"]),
    ("Thandi (nail tech)", "Hi Thandi", "t", ["calendar", "bookings", "more", "books", "till", "stock"]),
    ("Mia (make-up)", "Hi Mia", "m", ["calendar", "more"]),
    ("Precious (secretary)", "Hi Precious", "p", ["calendar", "bookings", "more", "till"]),
    ("Sonja (accountant)", "Hi Sonja", "s", ["books", "reports", "more"]),
]

def shot(page, name):
    page.wait_for_timeout(600)
    page.screenshot(path=f"{OUT}/{name}.jpg", type="jpeg", quality=70, full_page=True)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 412, "height": 900})
    page = ctx.new_page()
    page.on("console", lambda m: m.type == "error" and errors.append(f"[{page.url}] {m.text}"))
    page.on("pageerror", lambda e: errors.append(f"[{page.url}] PAGEERROR {e}"))
    page.goto(URL); page.wait_for_selector("text=Welcome", timeout=60000)
    shot(page, "g01-guest-home")
    for r in ["gallery", "prices", "specials", "qualifications", "about", "team", "reviews"]:
        page.goto(URL + "#/" + r); shot(page, "g-" + r)
    for who, hi, pre, routes in ROLES:
        page.goto(URL + "#/login"); page.click(f"text={who}"); page.wait_for_selector(f"text={hi}", timeout=15000)
        shot(page, f"{pre}01-home")
        for r in routes:
            page.goto(URL + "#/" + r); shot(page, f"{pre}-" + r.replace("?", "_").replace("=", "-"))
        page.goto(URL + "#/more"); page.click("text=Sign out"); page.wait_for_selector("text=Welcome", timeout=10000)
    b.close()
print("\n".join(errors) if errors else "NO ERRORS")
