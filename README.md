# Nelipot Nails and Beauty app

Android app and web app for **Nelipot Nails and Beauty** (Karin). Built by **The Butcher Apps** · support: thebutchers.apps@gmail.com

One codebase (React + Vite) runs in the browser and is packaged for Android with Capacitor
(package `za.co.butcher.nelipotnails`). Data, sign-in and photos live in **Supabase**; photo backup goes to
Karin's **OneDrive**; phone notifications use **Firebase**.

---

## What's in it

**Visitors (no sign-in)** – whatever Karin makes public under *Permissions*: gallery, price list, specials, meet the team
(each worker's portfolio and qualifications), reviews, about & contact.

**Clients**
- Register (POPIA consent, marketing opt-in, friend's referral code), then sign the **indemnity + health questionnaire** with a finger signature – required before the first booking and again whenever Karin publishes a new version.
- Book nails, make-up, lashes & brows, waxing… (any department Karin adds): choose services, who they'd like, a day and open time, **at the salon or at their place** (travel fee by distance). Fully booked? **Join the waiting list** – they're notified when a spot opens.
- **Group & bridal bookings** – the whole party, at a venue, with a quote.
- Gallery (filter by artist, before & after slider), download photos, comment (approved first), **rate visits** (approved first).
- **Wallet** – gift vouchers, packages (sessions left), receipts/invoices/quotes as PDF, refer-a-friend code.
- Ask Karin chat, loyalty card, specials, aftercare, notifications (bell + phone push).

**Staff – each role sees only what Karin allows** (Team & roles → tick boxes per role). Ready-made roles:
co-owner, secretary/receptionist, accountant/bookkeeper, nail technician, make-up artist, beautician – add your own.
- **Calendar** – a column per nail tech / make-up artist / beautician, or one person's week; tap a gap to book.
- Bookings: confirm/decline (only roles allowed), move, deposits, no-shows, group planner with quotes, waiting list.
- **Till**: complete appointments with products, tips, voucher codes or package sessions; walk-in product sales; sell **gift vouchers** and **packages**; every payment gets a **PDF receipt**.
- **Bookkeeping**: income, expenses (with slip photos, monthly repeats, unpaid bills), **stock purchases** (update stock and cost), daily **cash-up**, **vehicle logbook**, invoices and quotes, debtors & creditors, **staff commission** (own view for staff, pay-out for Karin/accountant), home-office share, VAT switch.
- **Reports (15)** with period picker and Excel export (or everything in one workbook): income statement, cash flow, daily takings, sales by service & department, staff performance, retail, expenses, stock value & movement, debtors & creditors, vouchers & packages, VAT, **SARS tax summary**, clients, bookings & utilisation, reviews/referrals/marketing.
- Client database: details, allergies, patch-test date, indemnity status and health answers (restricted), private notes, history, payments, wallet, photos, loyalty; sign indemnities with walk-ins on the salon's device.
- Gallery uploads (photo & video, **watermarked**, linked to the client **and the worker who did it** – builds their portfolio), before/after, OneDrive backup in album folders.
- Stock & order list, moderation of comments/reviews, **broadcasts** to opted-in clients, specials, qualifications per worker, aftercare, price list with departments and on/off switch, permissions, settings.

The 2023 price list is loaded as the starting price list. Example beauty services, staff, clients, qualifications and
stock exist only in the demo.

## Try it now (demo mode)

No Supabase details set, or `?demo` in the address → demo mode with sample data on that device only, and one-tap logins:
Karin (owner), Thandi (nail tech), Mia (make-up artist), Precious (secretary), Sonja (accountant), Lerato (client).

```bash
npm install
npm run dev        # http://localhost:5173
```

---

## Going live – step by step

### 1. Supabase (free plan is fine to start)
1. Create a project at supabase.com.
2. **SQL Editor** → run `supabase/schema.sql`, then `supabase/seed.sql` (price list, settings, roles, albums).
3. **Authentication → URL configuration**: *Site URL* = the web app address (step 3), e.g. `https://nelipot-nails.github.io/`, and add the same address under *Redirect URLs*. Sign-up and password emails always link there – on an Android phone with the app installed, the link opens in the app.
4. **Project Settings → API**: copy the *Project URL* and *anon public key*.
5. Deploy the Edge Function for adding staff: `supabase functions deploy create-staff`.

### 2. Make Karin the owner
Karin registers in the app, then in the SQL Editor:
```sql
update profiles set role = 'owner' where email = 'KARIN-EMAIL-HERE';
```
Karin then adds her team in the app (More → Team & roles → ＋ Person).

### 3. GitHub: web app + Android build
1. Create a free GitHub **organisation** called `nelipot-nails` (keeps your own username out of the address), and in it a repository named exactly **`nelipot-nails.github.io`**. Push this folder to it. The web app's address is then **https://nelipot-nails.github.io/** – the root of the address is needed for app links (section 9).
2. **Settings → Secrets and variables → Actions**
   - *Secrets*: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_MS_CLIENT_ID`.
   - *Variables*: `WEB_URL` = `https://nelipot-nails.github.io/` and `WEB_HOST` = `nelipot-nails.github.io` (only needed if you use another name).
3. **Settings → Pages → Source: GitHub Actions.**
4. Every push to `main` publishes the web app and builds the Android **APK** (testing) and **AAB** (Play Store) – see the run's *Artifacts*.

### 4. OneDrive backup
1. portal.azure.com → **App registrations → New** – accounts: *any organisational directory and personal Microsoft accounts*; redirect URI: **Single-page application**, the web app address.
2. **API permissions** → Microsoft Graph → Delegated → `Files.ReadWrite`.
3. Put the **Application (client) ID** in the `VITE_MS_CLIENT_ID` secret.
4. In the app (web version): Settings → OneDrive backup → Connect. Photos go to `OneDrive/Nelipot Nails and Beauty/Albums/<album>/`.

### 5. Google Play
1. `keytool -genkey -v -keystore upload.jks -alias nelipot -keyalg RSA -keysize 2048 -validity 10000`
2. Secrets: `ANDROID_KEYSTORE_BASE64` (`base64 -w0 upload.jks`), `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`.
3. Play Console → create *Nelipot Nails and Beauty* → upload the AAB to Internal testing.
4. Play Console → **Test and release → App integrity → App signing**: copy the *App signing key certificate* **SHA-256** into the secret `ANDROID_CERT_SHA256` (section 9).
5. When the app is public on Google Play, add the variable `PLAY_STORE_LIVE` = `1`: the web app then shows *Get it on Google Play* buttons.

### 6. Phone notifications and reminders (optional)
1. console.firebase.google.com → new project → add an **Android app** with package `za.co.butcher.nelipotnails` → download `google-services.json` → secret `GOOGLE_SERVICES_JSON_BASE64` (`base64 -w0 google-services.json`).
2. Firebase → Project settings → Service accounts → *Generate new private key* →
   `supabase secrets set FCM_SERVICE_ACCOUNT='<the JSON on one line>' PUSH_HOOK_SECRET='<long random text>'`
3. `supabase functions deploy send-push --no-verify-jwt`
4. Supabase → Database → Extensions: enable **pg_net** and **pg_cron**; edit and run `supabase/push.sql`.
   Every in-app notification now also arrives on the phone. The schedule also sends:
   - **Appointment reminders** every hour for confirmed bookings – first reminder (default 24 h before) and second (default 2 h before), set in *Settings → Appointment reminders*. Each goes once.
   - **Each morning at 06:30**: every working staff member gets a summary of their day, and clients due for a fill get a nudge.

   Without this step, reminders still go out from the app: whenever Karin (or anyone who manages bookings) opens the dashboard, any due reminders are sent. *Bookings → Reminders* shows tomorrow's clients, which ones got an app reminder, and a WhatsApp button with the reminder text for clients without the app.

### 7. Backup and restore
*Settings → Backup & restore* (owner only):
- **Make a backup now** – one `.zip` with every table (clients, bookings, money, stock, settings…) and, if ticked, all photos, slips and signatures. It downloads, and is also saved to OneDrive under `Backups` when OneDrive is connected.
- **Weekly automatic backup** (data only) runs when Karin opens the dashboard and the last one is older than 7 days.
- **Restore** – choose a backup zip; the app shows what is in it and puts it back (records are updated or re-added; nothing newer is deleted).

### 8. Team photos and bios
*Team & roles* → a person → photo and bio, or each staff member under *My profile*. They show on *Meet the team* (office staff too; the Book button only for people who do services). The demo team pictures are illustrated placeholders.


### 9. Linking the web app and the Android app
They are one app on one database, like Prodigy Fitness:
- **One account** – clients and staff sign in with the same email and password on the phone app and the website, and see the same bookings, chats, photos, wallet and notifications.
- **Links open in the app** – a link to `nelipot-nails.github.io` (shared from the app, in a WhatsApp, or in a sign-up / password email) opens straight in the Android app when it is installed, on the right screen; otherwise in the browser. For this the build publishes `/.well-known/assetlinks.json` with the app's signing fingerprints: the Play signing key from `ANDROID_CERT_SHA256` plus your upload key (worked out from the keystore). Check it at `https://nelipot-nails.github.io/.well-known/assetlinks.json`.
- **About → Use it anywhere** – Android app: web address, *Share the app* and *Rate us*. Android browser: *Get it on Google Play* (plus a small banner on the welcome page). iPhone: how to *Add to Home Screen* (the web app is the iPhone version). Computer: a QR code to open it on a phone.
- **Forgot password** works from both: the email link opens the app (or the website) and asks for a new password.

---

## Checking it
- `supabase/test/` – 52 security tests on plain Postgres (`stub.sql`, `schema.sql`, `seed.sql`, `grants.sql`, `rls_test.sql`).
- `scripts/smoke.py`, `scripts/flows2.py` – every screen for every role, and the main journeys, in demo mode (Playwright).

## Notes
- The indemnity text is a **template** – have it checked by a legal adviser. Reports and the tax summary are bookkeeping aids, not tax advice; check the SARS per-km rate and home-office rules.
- POPIA: clients consent at registration; marketing only goes to opted-in clients; health answers are visible only to roles with “private notes”. Clients can ask for deletion from *My profile*.
- WhatsApp does not allow bulk sending from apps; broadcasts go in-app/push, and the app can copy numbers for a WhatsApp Business broadcast list.
