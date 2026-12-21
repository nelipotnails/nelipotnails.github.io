import { useApp } from '../lib/app.jsx';
import { CONFIG, DEMO } from '../config.js';
import { waLink } from '../lib/util.js';
import { Page } from '../components/ui.jsx';
import { GetTheApp } from '../components/GetTheApp.jsx';

const BASE = import.meta.env.BASE_URL;

// Accepts a TikTok link, "@name" or "name" and returns a clean link plus "@name" to show.
// Anything else (like "Coming soon!") is shown as plain text.
function tiktokLink(v) {
  const s = String(v || '').trim();
  const m = s.match(/tiktok\.com\/@([A-Za-z0-9._]+)/i) || s.match(/^@?([A-Za-z0-9._]{2,24})$/);
  if (!m) return { url: s.startsWith('http') ? s : null, label: s };
  return { url: 'https://www.tiktok.com/@' + m[1], label: '@' + m[1] };
}

export default function About() {
  const { settings, isStaff } = useApp();
  return (
    <Page title="About" back>
      <img src={BASE + 'logo.jpg'} alt="Nelipot Nails" style={{ width: '100%', maxWidth: 520, borderRadius: 20, display: 'block', margin: '0 auto 14px' }} />
      <div className="card col">
        <h2>{settings.business_name}</h2>
        <div className="muted">{settings.tagline}</div>
        <div className="list">
          {settings.phone && <a className="item" href={'tel:' + settings.phone.replace(/\s/g, '')}><span>📞</span><div className="grow">Call {settings.phone}</div></a>}
          {settings.whatsapp && <a className="item" href={waLink(settings.whatsapp, 'Hi Karin!')} target="_blank" rel="noreferrer"><span>🟢</span><div className="grow">WhatsApp {settings.whatsapp}</div></a>}
          {settings.instagram && <a className="item" href={settings.instagram_url || '#'} target="_blank" rel="noreferrer"><span>📸</span><div className="grow">Instagram: {settings.instagram}</div></a>}
          {settings.tiktok && (() => {
            const t = tiktokLink(settings.tiktok);
            return t.url
              ? <a className="item" href={t.url} target="_blank" rel="noreferrer"><span>🎵</span><div className="grow">TikTok: {t.label}</div></a>
              : <div className="item"><span>🎵</span><div className="grow">TikTok: {t.label}</div></div>;
          })()}
          {settings.email && <a className="item" href={'mailto:' + settings.email}><span>✉️</span><div className="grow">{settings.email}</div></a>}
          {settings.address && <div className="item"><span>📍</span><div className="grow">{settings.address}</div></div>}
        </div>
      </div>

      <GetTheApp />

      <div className="card mt col">
        <h2>How to use the app</h2>
        {isStaff ? (
          <ol className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
            <li><b>Home</b> shows today’s clients, booking requests, comments waiting and stock running low.</li>
            <li><b>Bookings</b> – confirm or decline requests, add bookings yourself, complete appointments and take payment.</li>
            <li><b>Availability</b> (More) – set your weekly hours and days off. Clients can only book open times.</li>
            <li><b>Clients</b> – the client database: details, allergies, private notes, history, photos and loyalty.</li>
            <li><b>Gallery</b> – upload photos and videos; they get the watermark and are backed up to OneDrive in album folders.</li>
            <li><b>Comments</b> – approve or reject client comments before anyone else sees them.</li>
            <li><b>Stock & orders</b> – track products, get low-stock warnings and send the order list to suppliers.</li>
            <li><b>Calendar</b> – a column per nail tech, make-up artist and beautician; tap an open space to book.</li>
            <li><b>Till, vouchers & packages</b> – sell products, gift vouchers and packages; every payment gets a receipt.</li>
            <li><b>Bookkeeping & reports</b> – income, expenses, stock purchases, cash-ups, logbook, invoices, commission and 15 reports with Excel export.</li>
            <li><b>Team & roles / Permissions</b> – decide what each role (co-owner, secretary, accountant, nail tech, make-up artist, beautician) can see and do.</li>
            <li><b>Price list, Specials, Qualifications</b> – edit them any time. The price list can be switched on or off.</li>
          </ol>
        ) : (
          <ol className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
            <li><b>Book</b> – sign the indemnity once, then choose your services (nails, make-up, lashes…), who you’d like, a day and an open time – at the salon or at your place. Every booking is confirmed and you get a notification. Fully booked? Join the waiting list.</li>
            <li><b>Gallery</b> – see our work and your own photos, filter by artist, compare before and after. Download photos and leave a comment (approved first).</li>
            <li><b>Group & bridal</b> – book the whole party, at the salon or at your venue, and get a quote.</li>
            <li><b>My wallet</b> – gift vouchers, packages, receipts and your refer-a-friend code.</li>
            <li><b>Ask Karin</b> – chat to Karin directly, and send a picture of the design you want.</li>
            <li><b>Specials, Price list, Loyalty card and Aftercare</b> are under More.</li>
          </ol>
        )}
      </div>

      <div className="card mt col center goldline">
        <div className="script gold-text" style={{ fontSize: '2rem' }}>The Butcher Apps</div>
        <div className="small">This app was built for {settings.business_name} by {CONFIG.builder}.</div>
        <div className="small">App support: <a href={'mailto:' + CONFIG.supportEmail}>{CONFIG.supportEmail}</a></div>
        <div className="small"><a href={BASE + 'privacy.html'} target="_blank" rel="noreferrer">Privacy policy</a></div>
        <div className="tiny muted">Version {CONFIG.version}{DEMO ? ' · demo mode' : ''}</div>
      </div>
    </Page>
  );
}
