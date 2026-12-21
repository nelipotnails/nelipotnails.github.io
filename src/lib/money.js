// Bookkeeping helpers shared by the till, books and reports.
import { api } from './backend/index.js';
import { saveFile, loadImage } from './media.js';
import { fmtDate, money } from './util.js';
import { HOME_OFFICE_CATEGORIES } from './defaults.js';

export const PAY_METHODS = ['Cash', 'Card', 'EFT', 'SnapScan / Zapper', 'Voucher', 'Package'];
export const NON_CASH = ['Voucher', 'Package']; // paid earlier (voucher or package sale) – not new income
export const INCOME_KINDS = { payment: 'Services', deposit: 'Deposits', tip: 'Tips', retail: 'Retail sales', voucher_sale: 'Voucher sales', package_sale: 'Package sales', other_income: 'Other income', refund: 'Refunds' };

const sign = (p) => Number(p.amount) * (p.kind === 'refund' ? -1 : 1);
// income that counts for the books (excludes tips, which belong to staff, and voucher/package redemptions)
export const isIncome = (p) => p.kind !== 'tip' && !NON_CASH.includes(p.method);
export const incomeTotal = (pays) => pays.filter(isIncome).reduce((t, p) => t + sign(p), 0);
export const sumBy = (rows, key, val = (r) => Number(r.amount)) => rows.reduce((m, r) => { const k = typeof key === 'function' ? key(r) : r[key] || 'Other'; m[k] = (m[k] || 0) + val(r); return m; }, {});
export const inRange = (d, from, to) => { const x = String(d || '').slice(0, 10); return x >= from && x <= to; };
export const homeOfficeShare = (expenses, pct) => expenses.filter((e) => HOME_OFFICE_CATEGORIES.includes(e.category)).reduce((t, e) => t + Number(e.amount), 0) * (Number(pct) || 0) / 100;
export const signed = sign;

export function periodPresets(fyStartMonth = 3) {
  const now = new Date(); const y = now.getFullYear(); const m = now.getMonth();
  const d = (x) => x.toISOString().slice(0, 10);
  const fyStartYear = m + 1 >= fyStartMonth ? y : y - 1;
  return [
    ['This month', d(new Date(y, m, 1, 12)), d(new Date(y, m + 1, 0, 12))],
    ['Last month', d(new Date(y, m - 1, 1, 12)), d(new Date(y, m, 0, 12))],
    ['Last 3 months', d(new Date(y, m - 2, 1, 12)), d(new Date(y, m + 1, 0, 12))],
    ['This tax year', d(new Date(fyStartYear, fyStartMonth - 1, 1, 12)), d(new Date(fyStartYear + 1, fyStartMonth - 1, 0, 12))],
    ['This calendar year', `${y}-01-01`, `${y}-12-31`],
  ];
}

// ---------- documents (receipt / invoice / quote) ----------
export async function createDocument({ type, client, lines, appointment_id = null, group_id = null, sale_id = null, status, note = '', settings, profile, valid_days = 14 }) {
  const number = await api.rpc('next_doc_number', { doc: type });
  const subtotal = lines.reduce((t, l) => t + Number(l.qty || 1) * Number(l.price || 0), 0);
  const vat = settings.vat_registered ? Math.round(subtotal * Number(settings.vat_rate || 15) / (100 + Number(settings.vat_rate || 15)) * 100) / 100 : 0;
  return api.insert('documents', {
    type, number, client_id: client?.id || null, appointment_id, group_id, sale_id, lines, subtotal, vat_amount: vat, total: subtotal,
    status: status || (type === 'receipt' ? 'paid' : 'issued'), valid_until: type === 'quote' ? new Date(Date.now() + valid_days * 864e5).toISOString().slice(0, 10) : null,
    note, created_by: profile.id,
  });
}

export async function documentPdf(doc, { client, settings }) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const title = { receipt: 'RECEIPT', invoice: settings.vat_registered ? 'TAX INVOICE' : 'INVOICE', quote: 'QUOTATION' }[doc.type];
  try {
    const img = await loadImage(import.meta.env.BASE_URL + 'logo.jpg');
    const c = document.createElement('canvas'); c.width = 540; c.height = 516; c.getContext('2d').drawImage(img, 0, 0, 540, 516);
    pdf.addImage(c.toDataURL('image/jpeg', 0.85), 'JPEG', 15, 12, 42, 40);
  } catch { /* logo optional */ }
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(20); pdf.text(title, 195, 22, { align: 'right' });
  pdf.setFontSize(10); pdf.setFont('helvetica', 'normal');
  const right = [doc.number, `Date: ${fmtDate(doc.created_at)}`, doc.valid_until ? `Valid until: ${fmtDate(doc.valid_until)}` : '', doc.status === 'paid' && doc.type !== 'receipt' ? 'PAID' : ''].filter(Boolean);
  right.forEach((t, i) => pdf.text(t, 195, 30 + i * 5, { align: 'right' }));
  const biz = [settings.trading_name || settings.business_name, settings.address, settings.phone && `Tel ${settings.phone}`, settings.email, settings.vat_registered && settings.vat_number && `VAT no. ${settings.vat_number}`].filter(Boolean);
  pdf.setFont('helvetica', 'bold'); pdf.text(biz[0], 62, 22); pdf.setFont('helvetica', 'normal');
  let by = 27;
  biz.slice(1).forEach((t) => { const ls = pdf.splitTextToSize(String(t), 75); pdf.text(ls, 62, by); by += 5 * ls.length; });
  pdf.setDrawColor(214, 166, 58); pdf.setLineWidth(0.8); pdf.line(15, 58, 195, 58);
  pdf.setFont('helvetica', 'bold'); pdf.text(doc.type === 'quote' ? 'Quote for' : 'Bill to', 15, 66); pdf.setFont('helvetica', 'normal');
  [client?.full_name || 'Walk-in client', client?.phone, client?.email].filter(Boolean).forEach((t, i) => pdf.text(String(t), 15, 71 + i * 5));
  let y = 92;
  pdf.setFillColor(23, 28, 28); pdf.setTextColor(255); pdf.rect(15, y - 6, 180, 9, 'F');
  pdf.text('Description', 18, y); pdf.text('Qty', 130, y, { align: 'right' }); pdf.text('Price', 160, y, { align: 'right' }); pdf.text('Amount', 192, y, { align: 'right' });
  pdf.setTextColor(20); y += 9;
  for (const l of doc.lines) {
    const lines = pdf.splitTextToSize(String(l.text), 100);
    pdf.text(lines, 18, y); pdf.text(String(l.qty || 1), 130, y, { align: 'right' }); pdf.text(money(l.price), 160, y, { align: 'right' }); pdf.text(money(Number(l.qty || 1) * Number(l.price)), 192, y, { align: 'right' });
    y += 6 * lines.length + 2; pdf.setDrawColor(220); pdf.setLineWidth(0.2); pdf.line(15, y - 4, 195, y - 4);
  }
  y += 4;
  if (Number(doc.vat_amount) > 0) { pdf.text(`Includes VAT (${settings.vat_rate}%)`, 160, y, { align: 'right' }); pdf.text(money(doc.vat_amount), 192, y, { align: 'right' }); y += 6; }
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(13); pdf.text('Total', 160, y + 2, { align: 'right' }); pdf.text(money(doc.total), 192, y + 2, { align: 'right' });
  pdf.setFontSize(10); pdf.setFont('helvetica', 'normal'); y += 14;
  if (doc.note) { pdf.text(pdf.splitTextToSize(doc.note, 180), 15, y); y += 12; }
  if (doc.type !== 'receipt' && settings.bank_details) { pdf.setFont('helvetica', 'bold'); pdf.text('Payment details', 15, y); pdf.setFont('helvetica', 'normal'); pdf.text(pdf.splitTextToSize(settings.bank_details, 180), 15, y + 5); y += 22; }
  pdf.setTextColor(120); pdf.text(settings.invoice_footer || '', 105, 282, { align: 'center' });
  pdf.setFontSize(8); pdf.text('Made with the Nelipot Nails and Beauty app · The Butcher Apps', 105, 288, { align: 'center' });
  return pdf.output('blob');
}

export async function downloadDocument(doc, ctx) {
  const blob = await documentPdf(doc, ctx);
  return saveFile(blob, `${doc.number} ${ctx.client?.full_name || 'Walk-in'}.pdf`.replace(/[^\p{L}\p{N} ._-]/gu, ''));
}

// ---------- Excel export ----------
export async function exportExcel(filename, sheets) {
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  const cell = (v) => (v === null || v === undefined || v === '' ? null : typeof v === 'number' ? { value: v, type: Number } : { value: String(v), type: String });
  const book = sheets.map((s) => ({
    sheet: s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31),
    data: [s.columns.map((c) => ({ value: c, fontWeight: 'bold' })), ...s.rows.map((r) => r.map(cell))],
    columns: s.columns.map(() => ({ width: 22 })), stickyRowsCount: 1,
  }));
  const blob = await writeExcelFile(book, { worker: false }).toBlob();
  return saveFile(blob, filename);
}

export const travelFee = (settings, km) => {
  const k = Number(km) || 0; if (!k) return 0;
  return Math.round(Number(settings.travel_fee_base || 0) + Math.max(0, k - Number(settings.travel_free_km || 0)) * Number(settings.travel_fee_per_km || 0));
};
export const fmtMoney = money;
