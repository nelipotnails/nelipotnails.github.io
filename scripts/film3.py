"""Films the updated (Dec 2026) Nelipot Nails and Beauty walkthrough (demo mode) into /tmp/film: shots + scenes.json."""
import json, os, shutil
from playwright.sync_api import sync_playwright

URL = "http://localhost:4173/"
OUT = "/tmp/film"
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
VW, VH, DSF = 412, 860, 2
scenes = []

class Scene:
    def __init__(self, page, title, kicker, bullets, narration):
        self.page, self.shots = page, []
        scenes.append({"title": title, "kicker": kicker, "bullets": bullets, "narration": narration, "shots": self.shots}); self.n = len(scenes)
    def snap(self, tap=None, w=1.0):
        self.page.wait_for_timeout(450)
        f = f"{OUT}/s{self.n:02d}_{len(self.shots):02d}.jpg"; self.page.screenshot(path=f, type="jpeg", quality=92)
        self.shots.append({"file": f, "tap": tap, "w": w})
    def tap(self, target, w=0.8, then=0.9):
        loc = self.page.locator(target).first if isinstance(target, str) else target
        loc.scroll_into_view_if_needed(); b = loc.bounding_box()
        self.snap(tap=[(b["x"] + b["width"] / 2) * DSF, (b["y"] + b["height"] / 2) * DSF], w=w)
        loc.click(); self.page.wait_for_timeout(500)
        if then: self.snap(w=then)
    def scroll(self, px, w=0.9, el=None):
        if el: self.page.locator(el).last.evaluate(f"e => e.scrollBy(0, {px})")
        else: self.page.mouse.move(VW / 2, VH / 2); self.page.mouse.wheel(0, px)
        self.page.wait_for_timeout(400); self.snap(w=w)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": VW, "height": VH}, device_scale_factor=DSF, accept_downloads=True)
    page = ctx.new_page()
    page.goto(URL); page.wait_for_selector("text=Welcome", timeout=60000); page.wait_for_timeout(1500)
    M = lambda: page.locator(".modal").last
    go = lambda h: (page.goto(URL + "#/" + h), page.wait_for_timeout(700))
    def login(who, hi): go("login"); page.click(f"text={who}"); page.wait_for_selector(f"text={hi}", timeout=15000); page.wait_for_timeout(500)
    def logout(): go("more"); page.click("text=Sign out"); page.wait_for_selector("text=Welcome", timeout=10000)
    def esc(): page.keyboard.press("Escape"); page.wait_for_timeout(300)

    # --- off camera: Karin sets up two services so their new options show in the film ---
    login("Karin (owner)", "Hi Karin"); go("prices")
    page.locator(".price-row:has-text('Day make-up')").first.click(); M().wait_for()
    M().locator("textarea").first.fill("Natural, glowing look with lashes – perfect for photos and daytime events")
    M().locator("label:has-text('Clean-up after') input").fill("15"); M().locator("label:has-text('Deposit') input").fill("150")
    M().locator("button:has-text('Save')").click(); page.wait_for_timeout(600)
    page.locator(".price-row:has-text('Bridal make-up')").first.click(); M().wait_for()
    M().locator("label:has-text('Clients can book this online') input").uncheck(); M().locator("button:has-text('Save')").click(); page.wait_for_timeout(600)
    logout(); page.goto(URL); page.wait_for_selector("text=Welcome", timeout=60000); page.wait_for_timeout(1200)

    s = Scene(page, "Welcome", "Nelipot Nails and Beauty", ["Android app and web app", "Nails, make-up and beauty", "Built by The Butcher Apps"],
        "Welcome to the Nelipot Nails and Beauty app, built for Karin by The Butcher Apps. It runs in any web browser and as an Android app on Google Play, and it updates itself. "
        "It covers every beauty service, a calendar for each artist, roles and permissions for the whole team, Outlook-style folders for messages, and complete bookkeeping and reports. Let's walk through every feature.")
    s.snap(w=1.5)

    s = Scene(page, "Visitors", "Part 1 · Before signing in", ["Karin chooses what is public", "Meet the team and reviews", "Register to book"],
        "Visitors can browse without an account. Karin decides exactly what is public: the gallery, price list, specials, the team with their portfolios, reviews and qualifications.")
    s.snap(); s.tap(".tile:has-text('Meet the team')"); s.tap(".bottomnav a:has-text('Prices')"); s.tap(".bottomnav a:has-text('Home')", then=0)
    go(""); s.tap(".tile:has-text('Reviews')")

    go("login"); page.click("text=New client? Register")
    s = Scene(page, "Register", "Part 2 · New clients", ["POPIA consent", "Specials opt-in", "Email confirmation"],
        "New clients register with their name, cell number and email. They agree to the privacy notice, can choose to receive specials, and can enter a friend's referral code so that friend earns a reward. "
        "A confirmation email then arrives from Nelipot Nails and Beauty, and one tap on its link activates the account.")
    page.fill("input[autocomplete=name]", "Naledi Khumalo"); page.fill("input[autocomplete=tel]", "071 234 5678"); page.fill("input[placeholder='e.g. LERA7X']", "LERA7X")
    page.fill("input[type=email]", "naledi@example.com"); page.fill("input[type=password]", "secret123"); page.locator(".check input").first.check(); s.snap(w=1.4)
    s.tap("button:has-text('Register')", w=0.6, then=0)
    page.wait_for_selector("text=Health questions", timeout=10000)

    s = Scene(page, "Indemnity", "Part 2 · New clients", ["Read the indemnity", "Health questions", "Sign with a finger"],
        "Before the first booking, every client reads the indemnity, answers the health questions, such as allergies, pregnancy or skin conditions, and signs with a finger. "
        "If Karin changes the indemnity, everyone is asked to sign the new version.")
    s.snap()
    for chip in page.locator(".chip:has-text('No')").all(): chip.click()
    page.locator(".chip:has-text('Yes')").first.click(); page.locator("input[placeholder='Please give details']").fill("Sensitive to lash glue")
    s.scroll(500)
    page.locator("input[placeholder='Naledi Khumalo']").fill("Naledi Khumalo"); page.locator("canvas").evaluate("e => e.scrollIntoView({ block: 'center' })"); page.wait_for_timeout(300)
    c = page.locator("canvas").bounding_box(); page.mouse.move(c["x"] + 40, c["y"] + 90); page.mouse.down()
    for i in range(16): page.mouse.move(c["x"] + 50 + i * 16, c["y"] + 70 + ((i * 7) % 40))
    page.mouse.up(); page.check("text=I have read and accept"); s.snap(w=1.2)
    s.tap("button:has-text('Accept and sign')", w=0.5, then=0); page.wait_for_selector("text=1. What would you like?", timeout=10000)

    s = Scene(page, "Services offered", "Part 3 · Booking", ["Descriptions and times", "Deposits shown up front", "Some services: ask Karin to book"],
        "Clients see everything Karin offers, grouped by department and category, with a description, the time it takes and any deposit. "
        "Services that need a chat first, like bridal make-up, show ask Karin to book, and can't be booked online.")
    s.snap(w=0.8); page.locator(".price-row:has-text('Bridal make-up')").first.evaluate("e => e.scrollIntoView({ block: 'center' })"); page.wait_for_timeout(400); s.snap(w=1.3)
    page.locator(".price-row:has-text('Day make-up')").first.evaluate("e => e.scrollIntoView({ block: 'center' })"); page.wait_for_timeout(400); s.snap(w=1.0)

    s = Scene(page, "Book any service", "Part 3 · Booking", ["Nails, make-up, lashes and more", "Come to me: travel fee", "Only people who do the service"],
        "Naledi picks day make-up, and because make-up can be done on location, she chooses come to me. "
        "She types her address and distance, and the travel fee is added automatically. She can pick who she'd like, and only artists who do that service are shown.")
    s.snap(); s.tap(".chip:has-text('Make-up')"); s.tap("text=Day make-up", then=0); s.tap(".chip:has-text('Come to me')", then=0)
    page.fill("input[placeholder='Street, suburb']", "8 Rose Lane, Fourways"); page.locator("input[type=number]").first.fill("20"); s.snap(w=1.2)
    s.tap("button:has-text('Next – choose a time')", then=0.6)

    s = Scene(page, "Time & waiting list", "Part 3 · Booking", ["Only open times", "Fully booked? Join the waiting list", "Confirmed by the salon"],
        "Only days and times when that artist is working and free can be chosen, with the artist's clean-up time kept free after each service. If a day is fully booked, clients can join the waiting list, and they're notified the moment a spot opens. "
        "The request is then confirmed by Karin, or anyone she allows.")
    s.tap(page.locator(".day:not(.closed)").nth(1), then=0.7); s.tap(page.locator(".slot").nth(1), w=0.6, then=0)
    s.tap("button:has-text('Next')", then=0.8); page.check("text=I understand the cancellation policy")
    s.tap("text=Send booking request", w=0.5, then=1.2)

    go("group-booking")
    s = Scene(page, "Group & bridal", "Part 3 · Booking", ["Weddings, matric dances, parties", "Who needs what", "Quote and planned times"],
        "For weddings, matric dances or a girls' day, clients send one group request: the date, when everyone must be ready, the venue, and who needs what. The salon replies with a quote and plans the artists and times.")
    page.locator(".card .chip:has-text('Bridal')").first.click(); page.click("text=＋ Add a person")
    page.locator("input[placeholder='Name (e.g. Thuli – bridesmaid)']").last.fill("Lindi (bridesmaid)"); page.locator(".card").nth(2).locator(".chip:has-text('Evening')").click()
    page.locator(".form-grid input").nth(2).fill("Oakfield Farm"); page.locator("input[type=number]").first.fill("35")
    s.snap(); s.scroll(500); s.tap("button:has-text('Send request')", w=0.5, then=1.0)
    logout()

    login("Lerato (client)", "Hi Lerato")
    s = Scene(page, "Client home", "Part 4 · Clients", ["Next appointment", "Rate your visit", "Wallet, team, reviews"],
        "Here is Lerato, a regular client. Her next appointment is at the top, with a prompt to rate her last visit. Buttons lead to booking, the gallery, her wallet, group bookings, the team and reviews.")
    s.snap(w=1.2); s.scroll(560); s.scroll(600)

    go("gallery")
    s = Scene(page, "Gallery", "Part 4 · Clients", ["Filter by artist", "Before and after slider", "Download and comment"],
        "In the gallery every photo carries the watermark. Clients can filter by artist, and drag the slider on before and after photos. They can download photos and comment, and comments only show once approved.")
    s.snap(); s.tap(".chip:has-text('Before & after')"); s.tap(page.locator(".gallery .g").first, then=0)
    page.locator(".modal input[type=range]").fill("20"); s.snap(w=0.7); page.locator(".modal input[type=range]").fill("75"); s.snap(w=0.7); esc()
    s.tap(".chip:has-text('Mia')")

    go("wallet")
    s = Scene(page, "Wallet", "Part 4 · Clients", ["Gift vouchers and packages", "Refer a friend", "Receipts as PDF"],
        "The wallet holds gift vouchers with their balance, packages with sessions left, and every receipt, invoice and quote as a PDF. Lerato's referral code is here too: share it on WhatsApp, and when a friend finishes a first visit, Lerato gets a voucher.")
    s.snap(); s.scroll(600); s.scroll(700)

    go("my-bookings")
    s = Scene(page, "Rate a visit", "Part 4 · Clients", ["Star rating and review", "Approved before it shows", "Google review link"],
        "After a visit, clients rate it with stars and a short review. Reviews also wait for approval before anyone sees them.")
    s.scroll(450, w=0.6); s.tap(page.locator("button:has-text('Rate this visit')").first, then=0)
    page.locator("textarea").fill("Always perfect, thank you!"); s.snap(w=1.2); s.tap("button:has-text('Send review')", w=0.5, then=0.8)

    go("chat")
    s = Scene(page, "Ask Karin", "Part 4 · Clients", ["Chat straight to the salon", "Send a design picture", "Notified when Karin replies"],
        "Ask Karin is a private chat with the salon. Lerato can ask a question or send a picture of a design she likes, and she gets a notification when Karin answers.")
    s.snap(); page.fill("input[placeholder='Type a message…']", "Hi Karin! Could I add nail art to Friday's fill?"); s.snap(w=0.8)
    s.tap("button:has-text('Send')", w=0.5, then=1.0)
    logout()

    login("Karin (owner)", "Hi Karin")
    s = Scene(page, "Karin's dashboard", "Part 5 · Karin", ["Shortcuts for her role", "Requests, approvals, chats", "Income and expenses this month"],
        "Karin's dashboard shows shortcuts for her role: calendar, till, bookkeeping, reports, stock and approvals. Below are booking and group requests, items to approve, unread chats, and income and expenses for the month.")
    s.snap(w=1.3); s.scroll(600); s.scroll(700)

    go("inbox")
    s = Scene(page, "Chats & folders", "Part 5 · Karin", ["Inbox, Saved, Archive, Deleted items", "Her own folders and subfolders", "Tick, then save, archive, move or delete"],
        "All client chats come into Karin's inbox, just like Outlook. She has Saved, Archive and Deleted items, and can make her own folders with subfolders, for example for brides or regular clients. "
        "She ticks one or more chats, then saves, archives, moves or deletes them. Deleted chats can be restored, or deleted forever. If a client writes again, the chat comes back to the inbox, so nothing is missed.")
    s.snap(w=1.0); s.tap("button:has-text('Inbox ▾')", then=0)
    M().locator("text=New folder").click(); page.locator(".modal input").last.fill("Brides 2027"); page.click("button:has-text('Create')"); page.wait_for_timeout(500); s.snap(w=1.0)
    esc()
    s.tap(page.locator(".card.list .item").first.locator("[role=checkbox]"), then=0.9)
    s.tap("button:has-text('📁 Move')", then=0.8); M().locator("text=Brides 2027").click(); page.wait_for_timeout(600)
    page.click("button:has-text('Inbox ▾')"); page.wait_for_timeout(400); s.snap(w=0.9)
    M().locator(".item:has-text('Brides 2027') .t").first.click(); page.wait_for_timeout(700); s.snap(w=1.3)

    go("calendar")
    s = Scene(page, "Calendar", "Part 5 · Karin", ["A column per artist", "Week view per person", "Tap a gap to book"],
        "The calendar shows a column for each nail technician, make-up artist and beautician, in their own colour. Grey means not working. Karin can switch to one person's week, and tap any open space to add a booking.")
    page.locator("input[type=date]").fill(page.evaluate("() => { const d = new Date(); do { d.setDate(d.getDate() + 1); } while (d.getDay() !== 2); return d.toISOString().slice(0, 10); }"))
    page.wait_for_timeout(600); s.snap(w=1.2)
    page.locator(".card").nth(1).evaluate("e => e.scrollBy(400, 0)"); s.snap()
    s.tap(".chip:has-text('Week – one person')", then=1.0)

    go("bookings?tab=requests")
    s = Scene(page, "Confirm bookings", "Part 5 · Karin", ["Allergy warnings", "Travel details", "Confirm, decline or move"],
        "Requests show everything needed: services, the artist, the address and travel fee for on-location work, and any allergy from the health questions. Karin confirms with a message, and the client is notified.")
    s.snap(); s.tap(page.locator(".card:has-text('Naledi')").first, then=1.0)
    s.tap(".modal button:has-text('Confirm')", w=0.5, then=0.6); esc()

    go("prices")
    s = Scene(page, "Services & prices", "Part 5 · Karin", ["Add, edit, hide and reorder", "Who does it, clean-up, deposit", "Book online or ask Karin"],
        "Karin controls every service. She can add, edit, hide or reorder them, rename a category heading, and turn the price list on or off. "
        "For each service she sets the department, price, description, time needed, clean-up time after it, a deposit, which team members do it, and whether clients can book it online.")
    s.snap(); s.tap(page.locator(".price-row:has-text('Day make-up')").first, then=1.0); s.scroll(500, el=".modal"); s.scroll(500, el=".modal"); esc()

    go("bookings?tab=groups")
    s = Scene(page, "Plan a group", "Part 5 · Karin", ["Artist and time per person", "Quote as PDF", "Everyone into the calendar"],
        "Group requests open in the planner. Karin gives each person an artist and a start time, sends a quote as a PDF, and with one tap puts everyone into the calendar.")
    s.snap(); s.tap(page.locator(".card:has-text('Zanele')").first, then=1.2); s.scroll(400, el=".modal")
    with page.expect_download(): M().locator("button:has-text('Send quote')").click()
    page.wait_for_timeout(400); s.snap(); esc()
    s.tap(".chip:has-text('Waiting list')", then=1.0)

    go("")
    s = Scene(page, "Checkout", "Part 6 · Money", ["Add products and a tip", "Card, cash, EFT, voucher or package", "PDF receipt"],
        "To finish an appointment, Karin taps complete and take payment. She can add products sold, like cuticle oil, and a tip. Payment can be cash, card, EFT, SnapScan, a gift voucher code, or a session from a package. A receipt is created as a PDF.")
    s.tap(page.locator(".item:has-text('Elmarie')").first, then=0.6); s.tap("text=Complete & take payment", then=0)
    M().locator("select").first.select_option(index=1); M().locator(".chip:has-text('Card')").click(); M().locator("input[type=number]").last.fill("40"); s.snap(w=1.2)
    s.tap(M().locator("button:has-text('Save')"), w=0.5, then=1.0); esc(); esc()

    go("till")
    s = Scene(page, "Till & vouchers", "Part 6 · Money", ["Walk-in product sales", "Gift vouchers with codes", "Packages with sessions"],
        "The till handles walk-in product sales, gift vouchers with a code and expiry date, and packages, such as five fills paid upfront and used one session at a time.")
    s.snap(); s.tap(".chip:has-text('Gift vouchers')", then=1.0); s.tap(".chip:has-text('Packages')", then=1.0)

    go("clients"); page.click("text=Anika van Wyk"); page.wait_for_timeout(600)
    s = Scene(page, "Client card", "Part 6 · Clients", ["Indemnity status and health answers", "Sign with walk-ins in the salon", "Wallet, receipts, history"],
        "Every client card shows whether the indemnity is signed, with the health answers for staff who may see them. Walk-in clients can sign on Karin's phone. Below are private notes, wallet, receipts, photos and full history.")
    s.snap(w=1.2); s.tap("button:has-text('Health answers')", then=1.0); s.scroll(600)

    go("gallery?upload=1")
    s = Scene(page, "Portfolios", "Part 7 · Gallery & team", ["Linked to client and artist", "Before photo for a slider", "Watermarked and backed up"],
        "When uploading, each photo or video is linked to the client and to the artist who did the work, which builds that artist's portfolio. A before photo can be added for the slider. Everything is watermarked and backed up to OneDrive in album folders.")
    page.locator(".modal input[type=file]").first.set_input_files(["/home/claude/nelipot/public/demo/lilac-jelly.jpg"])
    page.fill(".modal input[placeholder='e.g. Teal glitter overlay']", "Lilac jelly overlay"); page.locator(".modal select").nth(1).select_option(label="Lerato Mokoena")
    s.snap(w=1.4); s.scroll(400, el=".modal"); esc()

    go("team")
    s = Scene(page, "Meet the team", "Part 7 · Gallery & team", ["A photo and short bio each", "Portfolio, qualifications, reviews", "Staff update their own"],
        "Meet the team shows everyone with a photo and a short bio. Tapping an artist opens their portfolio, built from every photo they are linked to, with their qualifications and reviews. "
        "Each staff member can change their own photo and bio under my profile. The pictures in this demo are illustrated placeholders until the real photos are added.")
    s.snap(w=1.3); s.scroll(500); s.tap(page.locator(".card:has-text('Mia')").first, then=1.0); s.scroll(600)
    go("profile"); s.snap(w=1.2)

    go("books")
    s = Scene(page, "Bookkeeping", "Part 8 · Bookkeeping", ["Income, expenses and profit", "Home office share", "Unpaid bills"],
        "Bookkeeping starts with an overview for any period: income, expenses and profit, with the home office share of rent and electricity worked out automatically. It shows money in by type and method, expenses by category, and bills still to pay.")
    s.snap(w=1.2); s.scroll(650); s.scroll(700)

    s = Scene(page, "Expenses & stock", "Part 8 · Bookkeeping", ["Photo of the slip", "Monthly repeating costs", "Stock purchases update stock"],
        "Expenses are captured with a photo of the slip, and monthly costs like rent and phone can be repeated with one tap. Stock purchases from a supplier invoice add the items to stock, update the cost price and go into the books.")
    s.tap(".chip:has-text('Expenses')", then=0.8); s.tap("text=＋ Expense", then=1.0); esc()
    s.tap(".chip:has-text('Stock purchase')", then=0.8); s.tap("text=＋ Stock purchase", then=0); M().locator("select").first.select_option(label="Acetone 1L"); s.snap(); esc()

    s = Scene(page, "Cash-up, logbook, invoices", "Part 8 · Bookkeeping", ["Daily cash-up", "Vehicle logbook", "Invoices, quotes, owing"],
        "There is a daily cash-up that compares expected and counted cash, a vehicle logbook for business kilometres, invoices and quotes, and a list of clients who owe money and bills the business owes.")
    s.tap(".chip:has-text('Cash-up')", then=0.9); s.tap(".chip:has-text('Logbook')", then=0.9); s.tap(".chip:has-text('Invoices & quotes')", then=0.9); s.tap(".chip:has-text('Owed & owing')", then=0.9)

    s = Scene(page, "Commission", "Part 8 · Bookkeeping", ["Rates per person", "Services, retail and tips", "Pay out as an expense"],
        "Commission is worked out for each person from the services and products they sold, using their own rates. Tips are listed separately, and paying commission records it as an expense.")
    s.tap(".chip:has-text('Commission')", then=1.4)

    go("reports")
    s = Scene(page, "Reports", "Part 9 · Reports", ["Fifteen reports", "Profit, VAT and SARS tax summary", "Everything to Excel"],
        "Reports include the income statement, cash flow, daily takings, sales by service and department, staff performance and utilisation, retail, expenses, stock, debtors and creditors, vouchers, VAT, a tax summary for SARS, clients and marketing. Each one exports to Excel, or all at once.")
    s.snap(w=1.2); s.scroll(700); s.tap(".chip:has-text('Tax summary')", then=0); s.scroll(250); s.tap(".chip:has-text('Bookings & utilisation')", then=0); s.scroll(400)

    go("staff")
    s = Scene(page, "Team & roles", "Part 10 · Team", ["Co-owner, secretary, accountant", "Tick what each role can do", "Karin's main account is protected"],
        "Under team and roles, Karin adds people with their role, the services they do, their commission and a photo. Each role, like co-owner, secretary, accountant, nail technician, make-up artist or beautician, has tick boxes for exactly what it may see and do. "
        "Karin's own business account is the main owner, and nobody can remove or demote it.")
    s.snap(); s.scroll(650); s.tap(page.locator(".item:has-text('Secretary'):has-text('permissions')"), then=1.0); s.scroll(500, el=".modal"); esc()

    go("permissions")
    s = Scene(page, "Permissions", "Part 10 · Team", ["Anyone, clients or staff only", "Role summary table", "Enforced by the server"],
        "Permissions set what is visible to anyone, to signed-in clients, or to staff only, section by section. A summary table shows what each role can do. The same rules are enforced by the database, not just the screens.")
    s.snap(); s.scroll(1500); s.scroll(1300)
    logout()

    login("Sonja (accountant)", "Hi Sonja")
    s = Scene(page, "Each role's view", "Part 10 · Team", ["Accountant: books and reports", "Nail tech: own calendar", "Secretary: bookings and till"],
        "Here is the view for Sonja, the bookkeeper: only bookkeeping, reports and stock. A nail technician sees their own calendar, clients and commission, and the secretary manages bookings and the till.")
    s.snap(w=1.2); logout(); login("Thandi (nail tech)", "Hi Thandi"); s.snap(); logout(); login("Precious (secretary)", "Hi Precious"); s.snap(); logout()

    login("Karin (owner)", "Hi Karin")
    go("moderation")
    s = Scene(page, "Approve & broadcast", "Part 11 · Marketing", ["Approve comments and reviews", "Broadcast to opted-in clients", "Birthdays or lapsed clients"],
        "Comments and reviews wait here for approval. With broadcasts, Karin sends a special to clients who opted in, to this month's birthdays, or to clients who haven't been in for a while, in the app and as a phone notification.")
    s.tap(".chip:has-text('Reviews')", then=1.0); go("broadcasts"); s.snap(); s.tap(page.locator(".chip:has-text('Use special')").first, then=1.0)

    go("settings")
    s = Scene(page, "Settings", "Part 12 · Settings", ["Departments and indemnity versions", "VAT, home office, km rate", "Travel fees and referral reward"],
        "In settings, Karin manages the departments, the indemnity and health questions with version control, expense categories and VAT, the home office percentage, the kilometre rate, banking details for invoices, travel fees, the referral reward, appointment reminders and the OneDrive backup.")
    s.snap(); s.scroll(900); s.scroll(1000); s.scroll(1200)

    page.locator("#backup").evaluate("e => e.scrollIntoView({ block: 'start' })"); page.wait_for_timeout(300)
    s = Scene(page, "Backup & restore", "Part 12 · Settings", ["Everything in one zip file", "Saved to OneDrive too", "Weekly automatic backup"],
        "Backup and restore keeps everything safe. One tap makes a zip file of all clients, bookings, money, stock and settings, with photos and signatures if wanted. It downloads, and is saved to OneDrive as well. "
        "A weekly backup also runs automatically, and restoring shows what is in the backup before putting it back.")
    s.snap(w=1.2); page.check("text=Include photos and files")
    with page.expect_download(timeout=60000): page.click("text=Make a backup now")
    page.wait_for_timeout(500); s.snap()
    page.locator("#backup input[type=file]").set_input_files("/tmp/backup.zip"); page.wait_for_selector("text=Restore this backup"); page.wait_for_timeout(300)
    page.locator("#backup").evaluate("e => e.scrollIntoView({ block: 'center' })"); s.snap(w=1.3)

    go("bookings")
    s = Scene(page, "Reminders", "Part 12 · Settings", ["Automatic: a day and 2 hours before", "WhatsApp for clients without the app", "Staff get their day each morning"],
        "Appointment reminders go out automatically: one a day before and another two hours before, and Karin can change both times in settings. "
        "The reminders tab shows tomorrow's clients and which ones already got an app reminder. For clients without the app, one tap opens WhatsApp with the reminder ready to send. Each morning, staff also get a summary of their day.")
    s.tap(".chip:has-text('Reminders')", then=1.3); s.scroll(400)

    go("notifications")
    s = Scene(page, "Notifications", "Part 12 · Settings", ["In-app bell", "Same folders as chats", "Save, archive or delete"],
        "Notifications arrive under the bell: new bookings, messages, reviews to approve, appointment reminders and a nudge when a fill is due. "
        "They use the same folders as the chats, so Karin can save, archive, file or delete them.")
    s.snap(w=1.0)
    if page.locator(".card.list .item").count():
        s.tap(page.locator(".card.list .item").first.locator("[role=checkbox]"), then=0.9); s.tap("button:has-text('🗄️ Archive')", w=0.5, then=0.8)

    go("about"); page.locator("#get-the-app").evaluate("e => e.scrollIntoView({ block: 'center' })"); page.wait_for_timeout(500)
    s = Scene(page, "Web and Android", "Part 13 · Linked", ["One account on phone and web", "Updates install themselves", "iPhone: add to home screen"],
        "The Android app and the web app are one app on the same database. Clients and staff sign in with the same email and password on the phone or on a computer, and see the same bookings, chats, photos and wallet. "
        "Links to the website, from WhatsApp, a shared special or a password email, open straight in the Android app when it is installed. iPhone users add the web app to their home screen, and on a computer a QR code opens it on the phone. "
        "Both update themselves: the Android app asks Google Play for a newer version each time it opens and installs it, and the website refreshes by itself when a new version is published.")
    s.snap(w=1.5)

    go("about")
    s = Scene(page, "About & contact", "Part 13 · Linked", ["Salon email", "Potchefstroom", "TikTok and Instagram"],
        "The about page shows the salon's details: phone and WhatsApp, the email address nelipot nails and beauty at gmail dot com, Potchefstroom, with the street address shared once a booking is confirmed, and links to TikTok and Instagram.")
    page.locator("text=nelipotnailsandbeauty@gmail.com").first.evaluate("e => e.scrollIntoView({ block: 'center' })"); page.wait_for_timeout(500); s.snap(w=2.3)

    go("about")
    s = Scene(page, "Thank you", "Nelipot Nails and Beauty", ["Web app and Android app", "thebutchers.apps@gmail.com", "Another app by The Butcher Apps"],
        "And that's Nelipot Nails and Beauty, another app by The Butcher Apps. For help, email the butchers dot apps at gmail dot com. Enjoy, Karin!")
    s.scroll(1100, w=1.5)
    b.close()

json.dump(scenes, open(f"{OUT}/scenes.json", "w"), indent=1)
print(len(scenes), "scenes,", sum(len(s["shots"]) for s in scenes), "shots")
