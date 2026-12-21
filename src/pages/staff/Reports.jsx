// Full set of business reports. Each report builds rows once; the same rows are shown and exported to Excel.
import { useMemo, useState } from 'react';
import { useApp, useRows } from '../../lib/app.jsx';
import { INCOME_KINDS, NON_CASH, exportExcel, inRange, isIncome, signed, sumBy } from '../../lib/money.js';
import { HOME_OFFICE_CATEGORIES } from '../../lib/defaults.js';
import { windowsFor } from '../../lib/slots.js';
import { addDays, fmtDate, money, ymd } from '../../lib/util.js';
import { Page } from '../../components/ui.jsx';
import { PeriodPicker, usePeriod, Bar } from './Books.jsx';

const R = (n) => Math.round(n * 100) / 100;
export const REPORTS = [
  ['pl', '📈', 'Income statement (profit & loss)'], ['cash', '💵', 'Cash flow'], ['daily', '🧾', 'Daily takings'],
  ['services', '💅', 'Sales by service & department'], ['staff', '👩‍🎨', 'Staff performance'], ['retail', '🛍', 'Retail sales'],
  ['expenses', '💸', 'Expenses by category & supplier'], ['stock', '📦', 'Stock value & movement'], ['owing', '⏳', 'Debtors & creditors'],
  ['vouchers', '🎁', 'Vouchers & packages'], ['vat', '🏛', 'VAT'], ['tax', '📑', 'Tax summary (SARS)'],
  ['clients', '👥', 'Clients'], ['bookings', '📅', 'Bookings & utilisation'], ['marketing', '⭐', 'Reviews, referrals & marketing'],
];

function useData() {
  const t = (n, q) => useRows(n, q)[0]; // eslint-disable-line react-hooks/rules-of-hooks
  return {
    pays: t('payments'), exps: t('expenses'), appts: t('appointments'), clients: t('clients'), staff: t('profiles', { in: { role: ['owner', 'staff'] } }),
    services: t('services'), sales: t('sales'), stock: t('stock_items'), moves: t('stock_moves'), purchases: t('purchases'), docs: t('documents'),
    vouchers: t('vouchers'), pkgs: t('client_packages'), reviews: t('reviews'), referrals: t('referrals'), broadcasts: t('broadcasts'), logbook: t('logbook'),
    rules: t('availability_rules'), exceptions: t('availability_exceptions'), groups: t('group_bookings'), specials: t('specials'),
  };
}

function build(key, d, from, to, settings) {
  const P = d.pays.filter((p) => inRange(p.created_at, from, to));
  const E = d.exps.filter((e) => inRange(e.date, from, to));
  const A = d.appts.filter((a) => inRange(a.start_at, from, to));
  const done = A.filter((a) => a.status === 'completed');
  const sName = (id) => d.staff.find((s) => s.id === id)?.full_name || '—';
  const cName = (id) => d.clients.find((c) => c.id === id)?.full_name || 'Walk-in';
  const income = P.filter(isIncome).reduce((t, p) => t + signed(p), 0);
  const cos = E.filter((e) => e.category === 'Stock purchases').reduce((t, e) => t + Number(e.amount), 0);
  const pct = Number(settings.home_office_pct || 0);
  const expRows = Object.entries(sumBy(E.filter((e) => e.category !== 'Stock purchases'), 'category')).map(([k, v]) => [k, R(v), HOME_OFFICE_CATEGORIES.includes(k) ? R(v * pct / 100) : R(v)]);
  const opex = expRows.reduce((t, r) => t + r[2], 0);
  const km = d.logbook.filter((l) => l.business && inRange(l.date, from, to)).reduce((t, l) => t + Number(l.km), 0);
  const vehicle = R(km * Number(settings.vehicle_rate_per_km || 0));

  switch (key) {
    case 'pl': {
      const inc = Object.entries(sumBy(P.filter(isIncome), (p) => INCOME_KINDS[p.kind], signed));
      const gross = income - cos; const net = gross - opex;
      return {
        stats: [['Income', income], ['Cost of stock', cos], ['Gross profit', gross], ['Net profit', net, net >= 0 ? 'ok' : 'bad']],
        sheets: [{ name: 'Income statement', columns: ['Line', 'Amount (R)', 'Business share (R)'], rows: [
          ['INCOME', null, null], ...inc.map(([k, v]) => [k, R(v), R(v)]), ['Total income', R(income), R(income)], ['', null, null],
          ['Cost of sales – stock purchases', R(cos), R(cos)], ['Gross profit', R(gross), R(gross)], ['', null, null],
          ['EXPENSES', null, null], ...expRows, ['Total expenses (business share)', null, R(opex)], ['', null, null], ['NET PROFIT', null, R(net)],
        ] }],
        note: `Home-office costs (${HOME_OFFICE_CATEGORIES.join(', ')}) are counted at ${pct}% – change this in Settings. Tips are not income.`,
      };
    }
    case 'cash': {
      const months = [...new Set([...P.map((p) => p.created_at.slice(0, 7)), ...E.map((e) => e.date.slice(0, 7))])].sort();
      const rows = months.map((m) => { const i = P.filter((p) => p.created_at.slice(0, 7) === m && !NON_CASH.includes(p.method)).reduce((t, p) => t + signed(p), 0); const o = E.filter((e) => e.date.slice(0, 7) === m && e.paid).reduce((t, e) => t + Number(e.amount), 0); return [m, R(i), R(o), R(i - o)]; });
      const byM = Object.entries(sumBy(P.filter((p) => !NON_CASH.includes(p.method)), 'method', signed)).map(([k, v]) => [k, R(v)]);
      return { bars: byM, sheets: [{ name: 'Cash flow by month', columns: ['Month', 'Money in (incl. tips)', 'Money out', 'Net'], rows }, { name: 'Money in by method', columns: ['Method', 'Amount'], rows: byM }] };
    }
    case 'daily': {
      const days = [...new Set(P.map((p) => p.created_at.slice(0, 10)))].sort().reverse();
      const methods = [...new Set(P.map((p) => p.method))];
      return { sheets: [{ name: 'Daily takings', columns: ['Date', ...methods, 'Tips', 'Total'], rows: days.map((dd) => { const x = P.filter((p) => p.created_at.slice(0, 10) === dd); return [dd, ...methods.map((m) => R(x.filter((p) => p.method === m && p.kind !== 'tip').reduce((t, p) => t + signed(p), 0))), R(x.filter((p) => p.kind === 'tip').reduce((t, p) => t + Number(p.amount), 0)), R(x.reduce((t, p) => t + signed(p), 0))]; }) }] };
    }
    case 'services': {
      const by = {}; const dept = {};
      done.forEach((a) => { const ids = a.service_ids || []; const share = Number(a.price || 0) / Math.max(1, ids.length); ids.forEach((id) => { const s = d.services.find((x) => x.id === id); const n = s?.name || 'Other'; by[n] ||= [0, 0]; by[n][0]++; by[n][1] += share; const dp = s?.department || 'Nails'; dept[dp] ||= [0, 0]; dept[dp][0]++; dept[dp][1] += share; }); });
      const rows = Object.entries(by).sort((a, b) => b[1][1] - a[1][1]).map(([k, [n, v]]) => [k, n, R(v)]);
      return { bars: Object.entries(dept).map(([k, [, v]]) => [k, R(v)]), sheets: [{ name: 'By service', columns: ['Service', 'Times done', 'Value (R)'], rows }, { name: 'By department', columns: ['Department', 'Services done', 'Value (R)'], rows: Object.entries(dept).map(([k, [n, v]]) => [k, n, R(v)]) }] };
    }
    case 'staff': {
      const rows = d.staff.filter((s) => s.role === 'owner' || (s.departments || []).length).map((s) => {
        const mine = done.filter((a) => a.staff_id === s.id);
        const val = P.filter((p) => ['payment', 'deposit'].includes(p.kind) && !NON_CASH.includes(p.method) && d.appts.find((a) => a.id === p.appointment_id)?.staff_id === s.id).reduce((t, p) => t + Number(p.amount), 0);
        const retail = P.filter((p) => p.kind === 'retail' && d.sales.find((x) => x.id === p.sale_id)?.staff_id === s.id).reduce((t, p) => t + Number(p.amount), 0);
        const tips = P.filter((p) => p.kind === 'tip' && d.appts.find((a) => a.id === p.appointment_id)?.staff_id === s.id).reduce((t, p) => t + Number(p.amount), 0);
        const rv = d.reviews.filter((r) => r.staff_id === s.id && r.status === 'approved');
        const avg = rv.length ? R(rv.reduce((t, r) => t + r.rating, 0) / rv.length) : null;
        return [s.full_name, mine.length, R(val), R(retail), R(tips), avg, A.filter((a) => a.staff_id === s.id && a.status === 'no_show').length];
      });
      return { sheets: [{ name: 'Staff performance', columns: ['Staff', 'Appointments done', 'Services taken (R)', 'Retail (R)', 'Tips (R)', 'Average rating', 'No-shows'], rows }] };
    }
    case 'retail': {
      const by = {}; d.sales.filter((s) => inRange(s.created_at, from, to)).forEach((s) => s.items.forEach((i) => { by[i.name] ||= [0, 0]; by[i.name][0] += i.qty; by[i.name][1] += i.qty * i.price; }));
      const rows = Object.entries(by).map(([k, [q, v]]) => { const it = d.stock.find((s) => s.name === k); return [k, q, R(v), it?.cost ? R(v - q * it.cost) : null]; });
      return { bars: rows.map((r) => [r[0], r[2]]), sheets: [{ name: 'Retail sales', columns: ['Product', 'Units', 'Sales (R)', 'Profit (R)'], rows }] };
    }
    case 'expenses': {
      const cat = Object.entries(sumBy(E, 'category')).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, R(v)]);
      return { bars: cat, sheets: [{ name: 'By category', columns: ['Category', 'Amount'], rows: cat }, { name: 'By supplier', columns: ['Supplier', 'Amount'], rows: Object.entries(sumBy(E, 'supplier')).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, R(v)]) }, { name: 'All expenses', columns: ['Date', 'Category', 'Supplier', 'Description', 'Amount', 'VAT', 'Paid'], rows: E.map((e) => [e.date, e.category, e.supplier, e.description, Number(e.amount), Number(e.vat_amount || 0), e.paid ? 'Yes' : 'No']) }] };
    }
    case 'stock': {
      const act = d.stock.filter((s) => s.active !== false);
      const value = act.reduce((t, s) => t + Number(s.qty) * Number(s.cost || 0), 0);
      const mv = d.moves.filter((m) => inRange(m.created_at, from, to));
      return { stats: [['Stock value at cost', value], ['Products', act.length, '', true], ['Low or out', act.filter((s) => Number(s.qty) <= Number(s.min_qty)).length, 'bad', true]],
        sheets: [{ name: 'Stock on hand', columns: ['Product', 'Category', 'In stock', 'Minimum', 'Cost (R)', 'Value (R)', 'Status'], rows: act.map((s) => [s.name, s.category, Number(s.qty), Number(s.min_qty), Number(s.cost || 0), R(s.qty * (s.cost || 0)), Number(s.qty) <= Number(s.min_qty) ? 'LOW' : 'OK']) },
          { name: 'Movement', columns: ['Product', 'Used / sold', 'Bought / added'], rows: act.map((s) => { const m = mv.filter((x) => x.item_id === s.id); return [s.name, -m.filter((x) => x.change < 0).reduce((t, x) => t + Number(x.change), 0), m.filter((x) => x.change > 0).reduce((t, x) => t + Number(x.change), 0)]; }).filter((r) => r[1] || r[2]) }] };
    }
    case 'owing': {
      const deb = [];
      d.appts.filter((a) => a.status === 'completed' && !a.client_package_id).forEach((a) => { const paid = d.pays.filter((p) => p.appointment_id === a.id && ['payment', 'deposit'].includes(p.kind)).reduce((t, p) => t + Number(p.amount), 0); if (a.price - paid > 0.5) deb.push([cName(a.client_id), `${a.service_names} ${a.start_at.slice(0, 10)}`, R(a.price - paid), Math.floor((Date.now() - new Date(a.start_at)) / 864e5)]); });
      d.docs.filter((x) => x.type === 'invoice' && x.status === 'issued').forEach((x) => deb.push([cName(x.client_id), x.number, Number(x.total), Math.floor((Date.now() - new Date(x.created_at)) / 864e5)]));
      const cred = d.exps.filter((e) => !e.paid).map((e) => [e.supplier, e.description, Number(e.amount), e.due_date || '']);
      return { stats: [['Clients owe us', deb.reduce((t, r) => t + r[2], 0), 'bad'], ['We owe suppliers', cred.reduce((t, r) => t + r[2], 0)]], sheets: [{ name: 'Debtors', columns: ['Client', 'For', 'Amount', 'Days'], rows: deb }, { name: 'Creditors', columns: ['Supplier', 'For', 'Amount', 'Due'], rows: cred }] };
    }
    case 'vouchers': {
      const live = d.vouchers.filter((v) => !v.expires_on || v.expires_on >= ymd(new Date()));
      return { stats: [['Vouchers sold (period)', P.filter((p) => p.kind === 'voucher_sale').reduce((t, p) => t + Number(p.amount), 0)], ['Voucher balances still to use', live.reduce((t, v) => t + Number(v.balance), 0)], ['Packages sold (period)', P.filter((p) => p.kind === 'package_sale').reduce((t, p) => t + Number(p.amount), 0)], ['Package sessions still to use', d.pkgs.reduce((t, p) => t + Number(p.sessions_left), 0), '', true]],
        sheets: [{ name: 'Vouchers', columns: ['Code', 'For', 'Source', 'Value', 'Balance', 'Expires'], rows: d.vouchers.map((v) => [v.code, v.recipient_name || cName(v.client_id), v.source, Number(v.value), Number(v.balance), v.expires_on || '']) }, { name: 'Packages', columns: ['Client', 'Package', 'Sessions', 'Left', 'Price', 'Expires'], rows: d.pkgs.map((p) => [cName(p.client_id), p.name, p.sessions_total, p.sessions_left, Number(p.price), p.expires_on || '']) }] };
    }
    case 'vat': {
      const rate = Number(settings.vat_rate || 15);
      const out = settings.vat_registered ? R(income * rate / (100 + rate)) : 0; const inp = R(E.reduce((t, e) => t + Number(e.vat_amount || 0), 0));
      return { stats: [['Output VAT (on income)', out], ['Input VAT (on expenses)', inp], ['VAT payable', out - inp, out - inp > 0 ? 'bad' : 'ok']], note: settings.vat_registered ? `Income is treated as VAT-inclusive at ${rate}%. Only expenses where you entered the VAT amount are claimed.` : 'Not registered for VAT – switch it on in Settings once registered (compulsory above R1 million turnover in 12 months; check SARS for the current threshold).', sheets: [{ name: 'VAT', columns: ['Line', 'Amount'], rows: [['Income (incl. VAT)', R(income)], ['Output VAT', out], ['Input VAT', inp], ['Payable', R(out - inp)]] }] };
    }
    case 'tax': {
      const net = income - cos - opex - vehicle;
      return { stats: [['Turnover', income], ['Deductible costs', cos + opex + vehicle], ['Estimated taxable profit', net, net >= 0 ? 'ok' : 'bad'], ['Business km', km, '', true]],
        note: 'For your tax practitioner and SARS returns (ITR12 / provisional tax). Not tax advice – confirm the home-office rules and the per-km rate with SARS or your accountant.',
        sheets: [{ name: 'Tax summary', columns: ['Item', 'Amount (R)'], rows: [['Gross income (turnover)', R(income)], ['Cost of stock bought', R(cos)], ...expRows.map((r) => [`${r[0]}${HOME_OFFICE_CATEGORIES.includes(r[0]) ? ` (${pct}% home office)` : ''}`, r[2]]), [`Vehicle: ${km} business km × R${settings.vehicle_rate_per_km}`, vehicle], ['Estimated taxable profit', R(net)]] }] };
    }
    case 'clients': {
      const newC = d.clients.filter((c) => inRange(c.created_at, from, to));
      const spend = {}; P.filter(isIncome).forEach((p) => { if (p.client_id) spend[p.client_id] = (spend[p.client_id] || 0) + signed(p); });
      const visits = {}; done.forEach((a) => { visits[a.client_id] = (visits[a.client_id] || 0) + 1; });
      const returning = Object.keys(visits).filter((id) => d.appts.some((a) => a.client_id === id && a.status === 'completed' && a.start_at.slice(0, 10) < from)).length;
      return { stats: [['New clients', newC.length, '', true], ['Clients seen', Object.keys(visits).length, '', true], ['Returning clients', returning, 'ok', true], ['Cancellations / no-shows', A.filter((a) => ['cancelled', 'no_show'].includes(a.status)).length, 'bad', true]],
        sheets: [{ name: 'Top clients', columns: ['Client', 'Visits', 'Spent (R)', 'Opted in to marketing'], rows: Object.entries(spend).sort((a, b) => b[1] - a[1]).map(([id, v]) => [cName(id), visits[id] || 0, R(v), d.clients.find((c) => c.id === id)?.marketing_opt_in ? 'Yes' : 'No']) }, { name: 'New clients', columns: ['Client', 'Joined', 'Phone'], rows: newC.map((c) => [c.full_name, c.created_at.slice(0, 10), c.phone]) }] };
    }
    case 'bookings': {
      const st = sumBy(A, 'status', () => 1);
      const days = []; for (let x = new Date(from + 'T12:00'); ymd(x) <= to; x = addDays(x, 1)) days.push(new Date(x));
      const util = d.staff.filter((s) => s.role === 'owner' || (s.departments || []).length).map((s) => {
        const avail = days.reduce((t, x) => t + windowsFor(s.id, x, d.rules, d.exceptions).reduce((u, [a, b]) => u + b - a, 0), 0);
        const booked = A.filter((a) => a.staff_id === s.id && ['confirmed', 'completed'].includes(a.status)).reduce((t, a) => t + (new Date(a.end_at) - new Date(a.start_at)) / 60000, 0);
        return [s.full_name, Math.round(avail / 60), Math.round(booked / 60), avail ? Math.round((booked / avail) * 100) : 0];
      });
      const dow = sumBy(A.filter((a) => a.status !== 'cancelled'), (a) => new Date(a.start_at).toLocaleDateString('en-ZA', { weekday: 'long' }), () => 1);
      return { bars: util.map((u) => [`${u[0]} (${u[3]}% booked)`, u[2]]), barUnit: 'h', stats: [['Bookings', A.length, '', true], ['On location', A.filter((a) => a.location === 'client').length, '', true], ['Group events', d.groups.filter((g) => inRange(g.event_date, from, to)).length, '', true]],
        sheets: [{ name: 'Utilisation', columns: ['Staff', 'Hours available', 'Hours booked', '% booked'], rows: util }, { name: 'By status', columns: ['Status', 'Bookings'], rows: Object.entries(st) }, { name: 'By weekday', columns: ['Day', 'Bookings'], rows: Object.entries(dow) }] };
    }
    case 'marketing': {
      const rv = d.reviews.filter((r) => r.status === 'approved');
      const avg = rv.length ? R(rv.reduce((t, r) => t + r.rating, 0) / rv.length) : 0;
      return { stats: [['Average rating', avg, 'ok', true], ['Reviews', rv.length, '', true], ['Referrals rewarded', d.referrals.filter((r) => r.status === 'rewarded').length, '', true], ['Clients opted in', d.clients.filter((c) => c.marketing_opt_in).length, '', true]],
        sheets: [{ name: 'Reviews', columns: ['Date', 'Client', 'Staff', 'Stars', 'Review'], rows: rv.map((r) => [r.created_at.slice(0, 10), r.author_name, sName(r.staff_id), r.rating, r.body]) }, { name: 'Referrals', columns: ['Referred by', 'New client', 'Status'], rows: d.referrals.map((r) => [cName(r.referrer_id), cName(r.referred_id), r.status]) }, { name: 'Specials booked', columns: ['Special', 'Bookings'], rows: d.specials.map((s) => [s.title, d.appts.filter((a) => a.special_id === s.id).length]) }, { name: 'Broadcasts', columns: ['Date', 'Title', 'Sent to'], rows: d.broadcasts.map((b) => [b.created_at.slice(0, 10), b.title, b.sent_count]) }] };
    }
    default: return { sheets: [] };
  }
}

export default function Reports() {
  const { settings } = useApp();
  const d = useData();
  const period = usePeriod();
  const [key, setKey] = useState('pl');
  const rep = useMemo(() => build(key, d, period.from, period.to, settings), [key, d, period.from, period.to, settings]);
  const title = REPORTS.find((r) => r[0] === key)[2];
  const all = async () => {
    const seen = new Set();
    const sheets = REPORTS.flatMap(([k]) => build(k, d, period.from, period.to, settings).sheets).map((s) => { let n = s.name.slice(0, 28); let i = 2; while (seen.has(n)) n = `${s.name.slice(0, 26)} ${i++}`; seen.add(n); return { ...s, name: n }; });
    return exportExcel(`Nelipot reports ${period.from} to ${period.to}.xlsx`, sheets);
  };
  return (
    <Page title="Reports" back actions={<button className="btn sm gold" onClick={all}>⬇ All to Excel</button>}>
      <PeriodPicker {...period} />
      <div className="chips mb" style={{ flexWrap: 'wrap' }}>{REPORTS.map(([k, ic, t]) => <span key={k} className={'chip' + (key === k ? ' on' : '')} onClick={() => setKey(k)}>{ic} {t}</span>)}</div>
      <div className="card goldline">
        <div className="row between wrap"><h2 style={{ margin: 0 }}>{title}</h2><button className="btn sm" onClick={() => exportExcel(`${title} ${period.from} to ${period.to}.xlsx`, rep.sheets)}>⬇ Excel</button></div>
        <div className="tiny muted">{fmtDate(period.from)} – {fmtDate(period.to)}</div>
        {rep.stats && <div className="stats mt">{rep.stats.map(([l, v, tone, plain]) => <div className="stat" key={l}><div className="v" style={{ color: tone === 'bad' ? 'var(--bad)' : tone === 'ok' ? 'var(--ok)' : undefined }}>{plain ? v : money(v)}</div><div className="l">{l}</div></div>)}</div>}
        {rep.bars?.length > 0 && <div className="mt">{rep.bars.map(([l, v]) => <Bar key={l} label={l} v={v} max={Math.max(...rep.bars.map((b) => b[1]), 1)} />)}</div>}
        {rep.note && <div className="small muted mt">{rep.note}</div>}
      </div>
      {rep.sheets.map((s) => (
        <div key={s.name} className="card mt" style={{ overflowX: 'auto' }}>
          <h3>{s.name}</h3>
          {s.rows.length === 0 ? <div className="muted small">Nothing in this period.</div> : (
            <table className="table"><thead><tr>{s.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>{s.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className={typeof v === 'number' ? 'right' : ''} style={String(r[0]).toUpperCase() === String(r[0]) && String(r[0]).length > 2 ? { fontWeight: 600 } : null}>{typeof v === 'number' && !/Times|Units|Visits|Appointments|No-shows|Bookings|Sessions|Left|Hours|%|Days|rating|Stars|Sent|In stock|Minimum|done|Used|Bought/i.test(s.columns[j]) ? money(v) : v ?? ''}</td>)}</tr>)}</tbody></table>
          )}
        </div>
      ))}
    </Page>
  );
}
