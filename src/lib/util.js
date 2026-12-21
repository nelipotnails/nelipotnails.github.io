export const rand = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

export const money = (n) => (n === null || n === undefined || n === '' || isNaN(n) ? '' : 'R' + Number(n).toLocaleString('en-ZA', { minimumFractionDigits: 0, maximumFractionDigits: 2 }));

export function priceLabel(s) {
  if (s.price_text) return s.price_text;
  if (s.price_from != null && s.price_to != null && s.price_to !== s.price_from) return `${money(s.price_from)} – ${money(s.price_to)}`;
  if (s.price_from != null) return money(s.price_from);
  return 'POA';
}

const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const fmtShort = (iso) => (iso ? new Date(iso).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' }) : '');
export const fmtTime = (iso) => (iso ? hm(new Date(iso)) : '');
export const fmtDateTime = (iso) => (iso ? `${fmtDate(iso)} · ${fmtTime(iso)}` : '');
export function timeAgo(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  if (s < 86400) return Math.floor(s / 3600) + ' h ago';
  if (s < 86400 * 7) return Math.floor(s / 86400) + ' d ago';
  return fmtShort(iso);
}
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

// South African numbers -> wa.me format
export function waNumber(phone = '') {
  let p = String(phone).replace(/[^0-9+]/g, '');
  if (p.startsWith('+')) p = p.slice(1);
  if (p.startsWith('0')) p = '27' + p.slice(1);
  return p;
}
export const waLink = (phone, text) => `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text || '')}`;

export function icsFile({ title, start, end, location, description }) {
  const f = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nelipot Nails//EN', 'BEGIN:VEVENT', `UID:${rand()}@nelipotnails`, `DTSTAMP:${f(new Date().toISOString())}`, `DTSTART:${f(start)}`, `DTEND:${f(end)}`, `SUMMARY:${title}`, `LOCATION:${location || ''}`, `DESCRIPTION:${(description || '').replace(/\n/g, '\\n')}`, 'BEGIN:VALARM', 'TRIGGER:-PT24H', 'ACTION:DISPLAY', 'DESCRIPTION:Nail appointment tomorrow', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  return new Blob([body], { type: 'text/calendar' });
}

export const STATUS = {
  requested: { label: 'Awaiting Karin', cls: 'st-wait' },
  confirmed: { label: 'Confirmed', cls: 'st-ok' },
  declined: { label: 'Declined', cls: 'st-bad' },
  cancelled: { label: 'Cancelled', cls: 'st-bad' },
  completed: { label: 'Completed', cls: 'st-done' },
  no_show: { label: 'No-show', cls: 'st-bad' },
};

export const PAY_METHODS = ['Cash', 'Card', 'EFT', 'SnapScan / Zapper', 'Voucher'];

export function safeName(s) { return String(s || '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'file'; }
export const NONE = '00000000-0000-0000-0000-000000000000';
