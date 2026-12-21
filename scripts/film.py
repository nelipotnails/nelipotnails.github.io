"""Films the walkthrough: drives the demo app and saves phone screenshots with tap positions per scene."""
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
        self.d = {"title": title, "kicker": kicker, "bullets": bullets, "narration": narration, "shots": self.shots}
        scenes.append(self.d)
        self.n = len(scenes)

    def snap(self, tap=None, w=1.0, full=False):
        self.page.wait_for_timeout(450)
        f = f"{OUT}/s{self.n:02d}_{len(self.shots):02d}.jpg"
        self.page.screenshot(path=f, type="jpeg", quality=92)
        self.shots.append({"file": f, "tap": tap, "w": w})

    def tap(self, target, w=0.8, then=0.9, force=False):
        loc = self.page.locator(target).first if isinstance(target, str) else target
        loc.scroll_into_view_if_needed()
        b = loc.bounding_box()
        self.snap(tap=[(b["x"] + b["width"] / 2) * DSF, (b["y"] + b["height"] / 2) * DSF], w=w)
        loc.click(force=force)
        self.page.wait_for_timeout(500)
        if then: self.snap(w=then)

    def scroll(self, px, w=0.9):
        self.page.mouse.move(VW / 2, VH / 2)
        self.page.mouse.wheel(0, px)
        self.page.wait_for_timeout(400)
        self.snap(w=w)


def go(page, hashpath):
    page.goto(URL + "#/" + hashpath); page.wait_for_timeout(600)


with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": VW, "height": VH}, device_scale_factor=DSF, accept_downloads=True)
    page = ctx.new_page()
    page.goto(URL); page.wait_for_selector("text=Welcome", timeout=30000); page.wait_for_timeout(1500)

    def login(who, hi):
        go(page, "login"); page.click(f"text={who}"); page.wait_for_selector(f"text={hi}", timeout=15000); page.wait_for_timeout(500)

    def logout():
        go(page, "more"); page.click("text=Sign out"); page.wait_for_selector("text=Welcome", timeout=10000)

    # 1 intro
    s = Scene(page, "Welcome", "Nelipot Nails app", ["Android app and web app", "For visitors, clients, nail techs and Karin", "Built by The Butcher Apps"],
              "Welcome to the Nelipot Nails app, built for Karin by The Butcher Apps. It runs as a web app in any browser, and as an Android app from the Play Store. "
              "In this walkthrough we'll look at what visitors, clients, nail technicians and Karin herself can do.")
    s.snap(w=1.5)

    # 2 visitors
    s = Scene(page, "Visitors", "Part 1 · Before signing in", ["Browse without an account", "Gallery, price list, specials, qualifications", "Karin decides what is public"],
              "Anyone can open the app and browse without an account. Karin decides which sections are public. Here visitors can see the gallery of Karin's work, "
              "the price list, the specials and her qualifications. When they want to book, they register.")
    s.snap()
    s.tap(".bottomnav a:has-text('Gallery')")
    s.tap(".bottomnav a:has-text('Prices')")
    s.scroll(500)
    s.tap(".bottomnav a:has-text('Specials')")

    # 3 register
    s = Scene(page, "Register", "Part 2 · New clients", ["Name, cell number and birthday", "POPIA consent built in", "Links to an existing client card by email"],
              "Registering takes a minute: name, cell number, email and an optional birthday, so Karin can send a birthday treat. "
              "Clients agree to the privacy notice under POPIA. If Karin already has a client card with the same email, the new account links to it automatically.")
    go(page, "login"); s.snap()
    s.tap("text=New client? Register", then=0)
    page.fill("input[autocomplete=name]", "Naledi Khumalo"); page.fill("input[autocomplete=tel]", "071 234 5678"); page.fill("input[type=email]", "naledi@example.com")
    page.fill("input[type=password]", "secret123"); page.check(".check input"); s.snap(w=1.6)

    # 4 client home
    login("Lerato (client)", "Hi Lerato")
    s = Scene(page, "Client home", "Part 3 · Clients", ["Next appointment at a glance", "Quick buttons for every section", "Specials and loyalty progress"],
              "This is the home screen for a client, Lerato. Her next appointment is right at the top, with its status. Below are quick buttons for booking, "
              "the gallery, specials, the price list and Ask Karin, then the current specials and her loyalty card progress.")
    s.snap(w=1.3); s.scroll(520); s.scroll(600)

    # 5 booking
    go(page, "book")
    s = Scene(page, "Booking", "Part 3 · Clients", ["Choose services and add-ons", "Only Karin's open times are shown", "Add a note and a design picture"],
              "Booking works in three steps. First Lerato picks her services, here a Biogel overlay with nail art as an add-on. Prices and times come from Karin's price list. "
              "Next she chooses a day. Only days and times when Karin is available, and not already booked, can be chosen. "
              "Finally she adds a note and a picture of the design she wants, accepts the cancellation policy, and sends the request.")
    s.snap()
    s.tap("text=Biogel Clear/Colour Overlay", then=0); s.tap("text=Nailart per nail", w=0.6)
    s.tap("button:has-text('Next – choose a time')", then=0.6)
    s.tap(page.locator(".day:not(.closed)").nth(1), then=0.6)
    s.tap(page.locator(".slot").nth(2), w=0.7, then=0.6)
    s.tap("button:has-text('Next')", then=0.5)
    page.fill("textarea", "Teal glitter like the gallery photo please!")
    page.set_input_files("input[type=file]", "/home/claude/nelipot/public/demo/teal-gold-glitter.jpg")
    page.check("text=I understand the cancellation policy"); s.snap(w=1.2)

    s = Scene(page, "Waiting for Karin", "Part 3 · Clients", ["Every booking is confirmed by Karin", "Add to calendar once confirmed", "Cancel with the policy reminder"],
              "The booking now shows as awaiting Karin. Every booking has to be confirmed by Karin before it's final, and Lerato gets a notification when it is. "
              "Confirmed bookings can be added to her phone's calendar, and if she has to cancel, the app reminds her of the twenty-four hour policy.")
    s.tap("text=Send booking request", w=0.6, then=1.5)
    s.scroll(400)

    # 6 gallery client
    go(page, "gallery")
    s = Scene(page, "Gallery", "Part 3 · Clients", ["Every photo carries Karin's watermark", "Download photos of your nails", "Comments go live only after Karin approves"],
              "In the gallery, every photo and video carries the Nelipot Nails watermark. Lerato can filter to see only her own nails. "
              "She can download any photo to her phone and leave a comment, but comments only appear once Karin approves them.")
    s.snap(); s.tap(".chip:has-text('My nails')")
    s.tap(page.locator(".gallery .g").first, then=1.0)
    page.fill("input[placeholder='Write a comment…']", "My favourite set so far!"); s.snap(w=0.6)
    s.tap("button:has-text('Post')", then=1.2)
    page.keyboard.press("Escape")

    # 7 chat
    go(page, "chat")
    s = Scene(page, "Ask Karin", "Part 3 · Clients", ["Private chat with Karin", "Send a picture of a design", "Read receipts and notifications"],
              "Ask Karin is a private chat between the client and Karin. Clients can ask about colours, aftercare or a quote, and send a picture of a design they like. "
              "They see when Karin has read the message, and get a notification when she replies.")
    s.snap()
    page.fill("input[placeholder='Type a message…']", "Hi Karin, can I bring my own colour?"); s.snap(w=0.6)
    s.tap("button:has-text('Send')", then=1.2)

    # 8 more client
    s = Scene(page, "Loyalty & more", "Part 3 · Clients", ["Loyalty card stamps itself", "Specials, aftercare, qualifications", "Own profile, allergies and privacy"],
              "Under More, clients find the specials, the price list, their bookings and payments, and a loyalty card that gets a stamp automatically after every completed visit. "
              "There are aftercare tips, Karin's qualifications, and their profile, where they can note allergies or ask for their data to be removed.")
    go(page, "more"); s.snap()
    go(page, "loyalty"); s.snap()
    go(page, "aftercare"); s.snap()
    go(page, "qualifications"); s.snap()
    go(page, "profile"); s.snap()
    logout()

    # 9 Karin dashboard
    login("Karin (owner)", "Hi Karin")
    s = Scene(page, "Karin's dashboard", "Part 4 · Karin", ["Requests, comments, chats, takings", "Today's clients", "Fills due, birthdays, low stock"],
              "Now let's sign in as Karin. Her dashboard shows booking requests, comments waiting for approval, unread chats, what she has taken this month, and stock that is running low. "
              "Below that are today's clients, the bookings waiting for her, clients who are due for a fill, and this month's birthdays, each with a WhatsApp button.")
    s.snap(w=1.3); s.scroll(560); s.scroll(650); s.scroll(650)

    # 10 confirm booking
    go(page, "bookings?tab=requests")
    s = Scene(page, "Confirm bookings", "Part 4 · Karin", ["Review the request and design picture", "Allergy warnings from the client card", "Confirm, decline or suggest a new time"],
              "Under Bookings, Karin sees every request. Opening one shows the services, the client's note, the design picture and any allergy warning from the client card. "
              "She can confirm it with a short message, decline it, or move it to another time. The client is notified, and Karin can also send the confirmation on WhatsApp.")
    s.snap()
    s.tap(page.locator(".card:has-text('Lerato Mokoena')").first, then=1.0)
    page.locator(".modal").scroll_into_view_if_needed(); page.locator(".modal").evaluate("e => e.scrollTo(0, 400)"); s.snap()
    page.fill("input[placeholder='e.g. Please bring your colour']", "See you then, Lerato!")
    s.tap(".modal button:has-text('Confirm')", then=1.0)
    page.keyboard.press("Escape")

    s = Scene(page, "Diary", "Part 4 · Karin", ["Week strip with a day list", "Each tech in their own colour", "Add bookings for walk-ins and calls"],
              "The diary shows a week at a time, with each nail technician in their own colour. Karin can add a booking herself for a client who phones or walks in, "
              "and the app warns her if it overlaps another booking.")
    s.tap(".chip:has-text('Diary')", then=1.0)
    s.tap("button:has-text('＋ New')", then=1.2)
    page.keyboard.press("Escape")

    # 11 complete & payment
    go(page, "")
    s = Scene(page, "Payments", "Part 4 · Karin", ["Complete the visit and set the final price", "Cash, card, EFT, SnapScan or voucher", "Deposits, tips and balances owing"],
              "When a client is done, Karin opens the appointment and taps Complete and take payment. She sets the final price, the amount paid and the method, "
              "and can add a tip. Deposits and balances owing are tracked too, and the client's loyalty card gets its stamp.")
    s.tap(page.locator(".item:has-text('Elmarie')").first, then=0.8)
    s.tap("text=Complete & take payment", then=0)
    page.locator(".modal").last.locator(".chip:has-text('Cash')").click(); page.locator(".modal").last.locator("input[type=number]").nth(2).fill("40"); s.snap(w=1.2)
    s.tap(page.locator(".modal").last.locator("button:has-text('Save')"), then=0.8)
    page.keyboard.press("Escape")

    # 12 availability
    go(page, "availability")
    s = Scene(page, "Availability", "Part 4 · Karin", ["Weekly working hours", "Lunch breaks", "Days off and special hours"],
              "Availability is where Karin sets her weekly hours. She can add a lunch break, close a day, or add days off and special hours, for example for a training course. "
              "Clients can only request times inside these hours.")
    s.snap(); s.tap(page.locator("button:has-text('Lunch break')").first, then=0.9); s.scroll(900)

    # 13 clients
    go(page, "clients")
    s = Scene(page, "Client database", "Part 4 · Karin", ["Every client, on the app or not", "Allergies and private notes", "History, payments, photos and loyalty"],
              "The client database holds every client, whether they use the app or not. A client card shows contact details, birthday, allergies and nail preferences, "
              "visits, money paid and any balance owing, private notes that only staff can see, the loyalty card, photos and full history.")
    s.snap(); s.tap("text=Anika van Wyk", then=1.0); s.scroll(600); s.scroll(700)

    # 14 gallery upload
    go(page, "gallery")
    s = Scene(page, "Upload & watermark", "Part 4 · Karin", ["Photos and videos, camera or files", "Watermark added before saving", "Linked to the client, public or private"],
              "To add photos or videos, Karin taps Upload. She picks an album, links the photos to the client, and chooses whether everyone can see them or only that client. "
              "The Nelipot Nails watermark is added to every photo and video before it is saved, and the client gets a notification.")
    s.snap()
    s.tap("text=＋ Upload", then=0)
    page.locator(".modal input[type=file]").first.set_input_files(["/home/claude/nelipot/public/demo/lilac-jelly.jpg"])
    page.fill(".modal input[placeholder='e.g. Teal glitter overlay']", "Lilac jelly for Lerato")
    page.locator(".modal select").nth(1).select_option(label="Lerato Mokoena"); s.snap(w=1.2)
    s.tap(".modal button:has-text('Upload 1')", then=0)
    page.wait_for_selector(".modal", state="detached", timeout=30000); page.wait_for_timeout(600); s.snap()
    s.tap(page.locator(".gallery .g").first, then=1.2)
    page.keyboard.press("Escape")

    s = Scene(page, "OneDrive backup", "Part 4 · Karin", ["Copies to OneDrive automatically", "A sub-folder for every album", "Caption and client printed under each photo"],
              "Every upload is also backed up to Karin's OneDrive, in a Nelipot Nails folder with a sub-folder for each album, just like the Little Moments app. "
              "The backup copy of each photo has the caption, client name and date printed underneath. Albums can be added and renamed here.")
    s.tap("button:has-text('Albums')", then=1.0); page.keyboard.press("Escape")
    go(page, "settings"); s.snap(w=1.2)

    # 15 comments
    go(page, "comments")
    s = Scene(page, "Approve comments", "Part 4 · Karin", ["Nothing shows until Karin approves", "Approve, reject or undo", "Client is told when it goes live"],
              "Client comments wait here until Karin approves them. She can approve, reject, or undo her choice. Approved comments appear under the photo for everyone, "
              "and the client is told their comment is live.")
    s.snap(); s.tap(page.locator(".card:has-text('My favourite set') button:has-text('Approve')"), then=1.0)

    # 16 chats
    go(page, "inbox")
    s = Scene(page, "Chats", "Part 4 · Karin", ["All Ask Karin chats in one place", "Unread counts", "WhatsApp for clients without the app"],
              "All Ask Karin conversations come together in Chats, with unread counts. Karin replies from here, and for clients who don't use the app, the app points her to WhatsApp instead.")
    s.snap(); s.tap("text=Lerato Mokoena", then=0.6)
    page.fill("input[placeholder='Type a message…']", "Of course! Bring it along"); s.tap("button:has-text('Send')", then=1.0)

    # 17 price list
    go(page, "prices")
    s = Scene(page, "Price list", "Part 4 · Karin", ["Loaded from the 2023 price list", "Switch it on or off for clients", "Edit, add and reorder items"],
              "The price list was loaded from Karin's 2023 price list, and she can update it at any time. With one switch she can hide it from clients, who can then still book but won't see prices. "
              "She can edit any item, add new ones, set how long each service takes, and change the order.")
    s.snap(); s.tap(page.locator(".switch").first, then=0.9); s.tap(page.locator(".switch").first, w=0.5, then=0.5)
    s.tap(page.locator(".price-row").first, then=1.2); page.keyboard.press("Escape")

    # 18 specials & qualifications
    go(page, "specials")
    s = Scene(page, "Specials & qualifications", "Part 4 · Karin", ["Specials with picture, price and dates", "Clients are notified of new specials", "Certificates shown on Qualifications"],
              "Specials have their own section. Karin adds a title, a picture, the price or saving, and the dates it runs. Clients are notified, and can book a special with one tap. "
              "Her qualifications, with photos of her certificates, are kept up to date in the same way.")
    s.snap(); s.tap("text=＋ New special", then=1.1); page.keyboard.press("Escape")
    go(page, "qualifications"); s.snap()

    # 19 stock
    go(page, "stock")
    s = Scene(page, "Stock & orders", "Part 4 · Karin", ["Stock levels with minimums", "Low items flagged in red", "Order list by supplier, sent by WhatsApp"],
              "Stock and orders keeps track of every product. Karin taps minus when she uses something, and items turn red when they reach their minimum. "
              "Low items go onto the order list with one tap. The order list is grouped by supplier and can be sent by WhatsApp or email. "
              "When the order arrives, tapping Received adds it back into stock.")
    s.snap(w=1.2); s.scroll(450)
    s.tap("button:has-text('Add to order list')", then=1.0)
    s.scroll(500)

    # 20 reports
    go(page, "reports")
    s = Scene(page, "Reports", "Part 4 · Karin", ["Income, tips and average per visit", "Six-month trend", "By payment method, tech and service"],
              "Reports show the month's income, tips, appointments, average per visit, no-shows and new clients, a six month trend, and a breakdown by payment method, "
              "by nail technician and by service. Payments can be exported for the bookkeeper.")
    s.snap(w=1.2); s.scroll(650); s.scroll(650)

    # 21 permissions
    go(page, "permissions")
    s = Scene(page, "Permissions", "Part 4 · Karin", ["Anyone, clients, nail techs or only Karin", "Set per section", "Summary of who sees what"],
              "Permissions let Karin choose what is visible to anyone, what only signed-in clients can see, what her nail technicians can do, and what is for her alone. "
              "Each section has its own setting, and the summary at the bottom shows exactly who sees what.")
    s.snap(w=1.2); s.scroll(800); s.scroll(1400); s.scroll(1500)

    # 22 team & tech
    go(page, "team")
    s = Scene(page, "Team", "Part 5 · Nail techs", ["Karin adds nail tech accounts", "Techs see their own diary", "Only Karin confirms and approves"],
              "Under Team, Karin adds nail technicians and gives each a diary colour. A nail tech signs in to see their own diary, clients and chats, upload photos and use stock, "
              "but only Karin can confirm bookings, approve comments and change prices or settings.")
    s.snap(); logout()
    login("Thandi (tech)", "Hi Thandi"); s.snap()
    go(page, "more"); s.snap()
    logout()

    # 23 settings & close
    login("Karin (owner)", "Hi Karin")
    go(page, "settings")
    s = Scene(page, "Settings", "Part 6 · Settings", ["Business details and policies", "Booking rules and loyalty reward", "Watermark text and payment link"],
              "In Settings, Karin keeps her business details, the home screen announcement, booking rules, cancellation policy, deposit note, an optional pay online link, "
              "the loyalty reward and the watermark text.")
    s.snap(); s.scroll(900); s.scroll(900)
    go(page, "about")
    s = Scene(page, "Thank you", "Nelipot Nails app", ["Web app and Android app", "thebutchers.apps@gmail.com", "Another app by The Butcher Apps"],
              "And that's the Nelipot Nails app, another app by The Butcher Apps. For help with the app, email the butchers dot apps at gmail dot com. Enjoy, Karin!")
    s.scroll(900, w=1.5)
    b.close()

json.dump(scenes, open(f"{OUT}/scenes.json", "w"), indent=1)
print(len(scenes), "scenes,", sum(len(s["shots"]) for s in scenes), "shots")
