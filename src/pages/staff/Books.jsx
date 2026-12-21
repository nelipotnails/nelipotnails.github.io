// Bookkeeping for a small home-based business.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/backend/index.js';
import { useApp, useRows, useUrl } from '../../lib/app.jsx';
import { INCOME_KINDS, NON_CASH, createDocument, downloadDocument, homeOfficeShare, inRange, incomeTotal, isIncome, periodPresets, signed, sumBy } from '../../lib/money.js';
import { HOME_OFFICE_CATEGORIES } from '../../lib/defaults.js';
import { thumbnail } from '../../lib/media.js';
import { fmtDate, money, rand, ymd } from '../../lib/util.js';
import { Empty, Field, FilePick, Modal, Page, Section } from '../../components/ui.jsx';

const TABS = [['overview', 'Overview'], ['income', 'Income'], ['expenses', 'Expenses'], ['purchases', 'Stock purchases'], ['cashup', 'Cash-up'], ['logbook', 'Logbook'], ['documents', 'Invoices & quotes'], ['owing', 'Owed & owing'], ['commission', 'Commission']];

export function PeriodPicker({ from, to, setFrom, setTo }) {
  const { settings } = useApp();
  return (
    <div className="card mb col gap-s">
      <div className="chips">{periodPresets(settings.financial_year_start_month || 3).map(([l, f, t]) => <span key={l} className={'chip' + (from === f && to === t ? ' on' : '')} onClick={() => { setFrom(f); setTo(t); }}>{l}</span>)}</div>
      <div className="row gap-s"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><span>to</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
    </div>
  );
}

export function usePeriod() {
  const { settings } = useApp();
  const p = periodPresets(settings.financial_year_start_month || 3)[0];
  const [from, setFrom] = useState(p[1]); const [to, setTo] = useState(p[2]);
  return { from, to, setFrom, setTo };
}

export default function Books() {
  const { can } = useApp();
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') || 'overview');
  useEffect(() => { if (params.get('tab')) setTab(params.get('tab')); }, [params]);
  const period = usePeriod();
  const tabs = TABS.filter(([k]) => k !== 'commission' || can('commission_all') || can('commission_own'));
  const ro = !can('books_edit');
  return (
    <Page title="Bookkeeping" back>
      <div className="chips mb">{tabs.map(([k, l]) => <span key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</span>)}</div>
      {!['documents', 'owing'].includes(tab) && <PeriodPicker {...period} />}
      {tab === 'overview' && <Overview {...period} go={setTab} />}
      {tab === 'income' && <Income {...period} ro={ro} />}
      {tab === 'expenses' && <Expenses {...period} ro={ro} />}
      {tab === 'purchases' && <Purchases {...period} ro={ro && !can('stock_manage')} />}
      {tab === 'cashup' && <Cashup {...period} />}
      {tab === 'logbook' && <Logbook {...period} />}
      {tab === 'documents' && <Documents />}
      {tab === 'owing' && <Owing />}
      {tab === 'commission' && <Commission {...period} />}
    </Page>
  );
}

function Overview({ from, to, go }) {
  const { settings, can } = useApp();
  const nav = useNavigate();
  const [pays] = useRows('payments'); const [exps] = useRows('expenses');
  const p = pays.filter((x) => inRange(x.created_at, from, to)); const e = exps.filter((x) => inRange(x.date, from, to));
  const income = incomeTotal(p); const expenses = e.reduce((t, x) => t + Number(x.amount), 0);
  const home = e.filter((x) => HOME_OFFICE_CATEGORIES.includes(x.category)).reduce((t, x) => t + Number(x.amount), 0);
  const deductibleExp = expenses - home + homeOfficeShare(e, settings.home_office_pct);
  const byKind = sumBy(p.filter(isIncome), (x) => INCOME_KINDS[x.kind], signed);
  const byMethod = sumBy(p.filter((x) => !NON_CASH.includes(x.method)), 'method', signed);
  const unpaid = exps.filter((x) => !x.paid);
  return (
    <div className="stack">
      <div className="stats">
        <div className="stat"><div className="v gold-text">{money(income)}</div><div className="l">Income</div></div>
        <div className="stat"><div className="v">{money(expenses)}</div><div className="l">Expenses paid out</div></div>
        <div className="stat"><div className="v" style={{ color: income - deductibleExp >= 0 ? 'var(--ok)' : 'var(--bad)' }}>{money(income - deductibleExp)}</div><div className="l">Profit (home costs at {settings.home_office_pct}%)</div></div>
        <div className="stat"><div className="v">{money(p.filter((x) => x.kind === 'tip').reduce((t, x) => t + Number(x.amount), 0))}</div><div className="l">Tips (not income)</div></div>
      </div>
      {can('books_edit') && <div className="row wrap"><button className="btn gold sm" onClick={() => go('expenses')}>＋ Expense</button><button className="btn sm" onClick={() => go('purchases')}>＋ Stock purchase</button><button className="btn sm" onClick={() => go('cashup')}>Cash-up</button><button className="btn sm" onClick={() => go('logbook')}>＋ Trip</button><button className="btn sm" onClick={() => nav('/reports')}>📊 Reports</button></div>}
      <div className="grid two">
        <Section title="Income by type">{Object.entries(byKind).map(([k, v]) => <Bar key={k} label={k} v={v} max={income} />)}{!income && <div className="muted small">No income in this period.</div>}</Section>
        <Section title="Money in by method">{Object.entries(byMethod).map(([k, v]) => <Bar key={k} label={k} v={v} max={Math.max(...Object.values(byMethod), 1)} />)}</Section>
        <Section title="Expenses by category">{Object.entries(sumBy(e, 'category')).sort((a, b) => b[1] - a[1]).map(([k, v]) => <Bar key={k} label={k} v={v} max={expenses} />)}</Section>
        <Section title="Bills not paid yet">{unpaid.length === 0 ? <div className="muted small">All bills are paid.</div> : unpaid.map((x) => <div key={x.id} className="row between small" style={{ padding: '4px 0' }}><span>{x.supplier} · {x.description}{x.due_date ? ` · due ${fmtDate(x.due_date)}` : ''}</span><b>{money(x.amount)}</b></div>)}</Section>
      </div>
    </div>
  );
}
export const Bar = ({ label, v, max }) => (
  <div style={{ marginBottom: 8 }}><div className="row between small"><span>{label}</span><b>{money(v)}</b></div><div className="progress"><div style={{ width: `${Math.max(2, (v / (max || 1)) * 100)}%` }} /></div></div>
);

function Income({ from, to, ro }) {
  const { profile, toast } = useApp();
  const [pays] = useRows('payments', { order: ['created_at', 'desc'] }); const [clients] = useRows('clients');
  const [add, setAdd] = useState(false); const [f, setF] = useState({ amount: '', method: 'EFT', note: '' });
  const list = pays.filter((x) => inRange(x.created_at, from, to));
  return (
    <div className="stack">
      {!ro && <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => setAdd(true)}>＋ Other income</button>}
      <div className="card" style={{ overflowX: 'auto' }}>
        <table className="table"><thead><tr><th>Date</th><th>From</th><th>Type</th><th>Method</th><th className="right">Amount</th></tr></thead>
          <tbody>{list.map((p) => <tr key={p.id} style={{ opacity: isIncome(p) ? 1 : 0.5 }}><td>{fmtDate(p.created_at)}</td><td>{clients.find((c) => c.id === p.client_id)?.full_name || p.note || '–'}</td><td>{INCOME_KINDS[p.kind]}</td><td>{p.method}</td><td className="right">{money(signed(p))}</td></tr>)}</tbody></table>
        {list.length === 0 && <Empty>No money received in this period.</Empty>}
        <div className="tiny muted">Faded rows are not counted as income: tips belong to staff, and voucher or package redemptions were counted when the voucher or package was sold.</div>
      </div>
      {add && <Modal title="Other income" onClose={() => setAdd(false)}><div className="col">
        <Field label="Amount (R)"><input type="number" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        <Field label="Method"><select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>{['EFT', 'Cash', 'Card', 'SnapScan / Zapper'].map((m) => <option key={m}>{m}</option>)}</select></Field>
        <Field label="What for"><input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="e.g. Nail course I taught" /></Field>
        <button className="btn gold" onClick={async () => { await api.insert('payments', { amount: Number(f.amount), method: f.method, kind: 'other_income', note: f.note, recorded_by: profile.id, client_id: null }); toast('Income added'); setAdd(false); }}>Save</button>
      </div></Modal>}
    </div>
  );
}

function Expenses({ from, to, ro }) {
  const { settings, toast } = useApp();
  const [exps] = useRows('expenses', { order: ['date', 'desc'] });
  const [edit, setEdit] = useState(null);
  const list = exps.filter((x) => inRange(x.date, from, to));
  const monthly = exps.filter((x) => x.recurring === 'monthly');
  async function addRecurring() {
    const thisMonth = ymd(new Date()).slice(0, 7); let n = 0;
    const latest = {}; monthly.forEach((x) => { const k = x.category + '|' + x.supplier; if (!latest[k] || latest[k].date < x.date) latest[k] = x; });
    for (const x of Object.values(latest)) {
      if (x.date.slice(0, 7) === thisMonth) continue;
      const { id, created_at, ...rest } = x; // eslint-disable-line no-unused-vars
      await api.insert('expenses', { ...rest, date: ymd(new Date()), paid: false, due_date: null, receipt_path: '' }); n++;
    }
    toast(n ? `${n} monthly expenses added for this month (marked unpaid)` : 'This month’s monthly expenses are already in');
  }
  return (
    <div className="stack">
      {!ro && <div className="row wrap"><button className="btn gold sm" onClick={() => setEdit({ date: ymd(new Date()), category: (settings.expense_categories || [])[0], supplier: '', description: '', amount: '', vat_amount: 0, method: 'EFT', paid: true, due_date: '', receipt_path: '', recurring: 'none' })}>＋ Expense</button><button className="btn sm" onClick={addRecurring}>↻ Add this month’s monthly expenses</button></div>}
      <div className="card list">
        {list.length === 0 && <Empty>No expenses in this period.</Empty>}
        {list.map((x) => (
          <div key={x.id} className="item" onClick={() => !ro && setEdit(x)}>
            <div className="grow"><div className="t">{x.supplier || x.category} <span className="tiny muted">· {x.category}</span></div><div className="s">{fmtDate(x.date)} · {x.description}{x.recurring === 'monthly' ? ' · monthly' : ''}{HOME_OFFICE_CATEGORIES.includes(x.category) ? ` · home office ${settings.home_office_pct}%` : ''}</div></div>
            <div className="col" style={{ alignItems: 'flex-end', gap: 2 }}><b>{money(x.amount)}</b>{!x.paid && <span className="tiny st-bad">unpaid</span>}{x.receipt_path && <span className="tiny muted">📎 slip</span>}</div>
          </div>
        ))}
      </div>
      {edit && <ExpenseForm x={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function ExpenseForm({ x, onClose }) {
  const { settings, profile, toast, ask } = useApp();
  const [f, setF] = useState({ ...x });
  const [file, setFile] = useState(null);
  const slip = useUrl(f.receipt_path);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  async function save() {
    if (!Number(f.amount)) return toast('Enter the amount');
    let receipt_path = f.receipt_path || '';
    if (file) { receipt_path = `receipts/${rand()}.jpg`; await api.upload(receipt_path, await thumbnail(file, 1800), 'image/jpeg'); }
    const row = { date: f.date, category: f.category, supplier: f.supplier, description: f.description, amount: Number(f.amount), vat_amount: Number(f.vat_amount) || 0, method: f.method, paid: !!f.paid, due_date: f.due_date || null, receipt_path, recurring: f.recurring, created_by: profile.id };
    if (x.id) await api.update('expenses', x.id, row); else await api.insert('expenses', row);
    toast('Expense saved'); onClose();
  }
  return (
    <Modal title={x.id ? 'Edit expense' : 'New expense'} onClose={onClose}>
      <div className="col">
        <div className="form-grid">
          <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
          <Field label="Category"><select value={f.category} onChange={set('category')}>{(settings.expense_categories || []).map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Supplier / paid to"><input value={f.supplier} onChange={set('supplier')} /></Field>
          <Field label="Amount (R, incl. VAT)"><input type="number" value={f.amount} onChange={set('amount')} /></Field>
          {settings.vat_registered && <Field label="VAT included (R)"><input type="number" value={f.vat_amount} onChange={set('vat_amount')} /></Field>}
          <Field label="Paid by"><select value={f.method} onChange={set('method')}>{['EFT', 'Card', 'Cash', 'Debit order'].map((m) => <option key={m}>{m}</option>)}</select></Field>
        </div>
        <Field label="Description"><input value={f.description} onChange={set('description')} /></Field>
        <label className="check"><input type="checkbox" checked={!!f.paid} onChange={set('paid')} />Already paid</label>
        {!f.paid && <Field label="Due date"><input type="date" value={f.due_date || ''} onChange={set('due_date')} /></Field>}
        <Field label="Repeats"><select value={f.recurring} onChange={set('recurring')}><option value="none">Once-off</option><option value="monthly">Every month (rent, phone, debit orders…)</option></select></Field>
        {HOME_OFFICE_CATEGORIES.includes(f.category) && <div className="tiny muted">Home-office cost: reports count {settings.home_office_pct}% of it as business (set in Settings).</div>}
        <div className="row wrap"><FilePick accept="image/*" capture="environment" onFiles={([fl]) => setFile(fl)}>📎 {file ? file.name : f.receipt_path ? 'Replace slip' : 'Photo of the slip'}</FilePick>{slip && !file && <img src={slip} alt="Slip" style={{ height: 60, borderRadius: 6 }} />}</div>
        <div className="row"><button className="btn gold grow" onClick={save}>Save</button>{x.id && <button className="btn danger" onClick={async () => { if (await ask('Delete this expense?', { ok: 'Delete', danger: true })) { await api.remove('expenses', x.id); onClose(); } }}>Delete</button>}</div>
      </div>
    </Modal>
  );
}

function Purchases({ from, to, ro }) {
  const [purchases] = useRows('purchases', { order: ['date', 'desc'] });
  const [add, setAdd] = useState(false);
  const list = purchases.filter((x) => inRange(x.date, from, to));
  return (
    <div className="stack">
      {!ro && <button className="btn gold sm" style={{ alignSelf: 'flex-start' }} onClick={() => setAdd(true)}>＋ Stock purchase (supplier invoice)</button>}
      <div className="card list">
        {list.length === 0 && <Empty icon="📦">No stock bought in this period.</Empty>}
        {list.map((p) => (
          <div key={p.id} className="item" style={{ cursor: 'default' }}>
            <div className="grow"><div className="t">{p.supplier} <span className="tiny muted">{p.invoice_no}</span></div><div className="s">{fmtDate(p.date)} · {p.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</div></div>
            <div className="col" style={{ alignItems: 'flex-end' }}><b>{money(p.total)}</b>{!p.paid && <span className="tiny st-bad">unpaid</span>}</div>
          </div>
        ))}
      </div>
      <div className="tiny muted">A stock purchase adds the items to stock, updates their cost price, and records the expense under “Stock purchases”.</div>
      {add && <PurchaseForm onClose={() => setAdd(false)} />}
    </div>
  );
}

export function PurchaseForm({ onClose, preset = [] }) {
  const { profile, settings, toast } = useApp();
  const [stock] = useRows('stock_items', { eq: { active: true }, order: ['name'] });
  const [f, setF] = useState({ date: ymd(new Date()), supplier: preset[0]?.supplier || '', invoice_no: '', vat_amount: 0, paid: true });
  const [lines, setLines] = useState(preset.length ? preset.map((o) => ({ item_id: o.item_id, name: o.name, qty: Number(o.qty), unit_cost: 0, order_id: o.id })) : []);
  const [file, setFile] = useState(null);
  const total = lines.reduce((t, l) => t + Number(l.qty) * Number(l.unit_cost || 0), 0);
  const addLine = (id) => { const it = stock.find((s) => s.id === id); if (it) setLines([...lines, { item_id: it.id, name: it.name, qty: Number(it.reorder_qty) || 1, unit_cost: Number(it.cost) || 0 }]); if (!f.supplier && it) setF({ ...f, supplier: it.supplier }); };
  const upd = (i, k, v) => setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  async function save() {
    if (!lines.length) return toast('Add at least one item');
    let receipt_path = '';
    if (file) { receipt_path = `receipts/${rand()}.jpg`; await api.upload(receipt_path, await thumbnail(file, 1800), 'image/jpeg'); }
    const items = lines.map((l) => ({ item_id: l.item_id, name: l.name, qty: Number(l.qty), unit_cost: Number(l.unit_cost) || 0 }));
    const purchase = await api.insert('purchases', { ...f, items, total, vat_amount: Number(f.vat_amount) || 0, receipt_path, created_by: profile.id });
    const exp = await api.insert('expenses', { date: f.date, category: 'Stock purchases', supplier: f.supplier, description: `Invoice ${f.invoice_no || ''}`.trim(), amount: total, vat_amount: Number(f.vat_amount) || 0, method: 'EFT', paid: !!f.paid, due_date: f.paid ? null : ymd(new Date(Date.now() + 30 * 864e5)), receipt_path, recurring: 'none', purchase_id: purchase.id, created_by: profile.id });
    await api.update('purchases', purchase.id, { expense_id: exp.id });
    for (const l of lines) {
      const it = stock.find((s) => s.id === l.item_id);
      if (it) {
        await api.update('stock_items', it.id, { qty: Number(it.qty) + Number(l.qty), cost: Number(l.unit_cost) || it.cost });
        await api.insert('stock_moves', { item_id: it.id, change: Number(l.qty), reason: `Bought (${f.supplier})`, by_user: profile.id });
      }
      if (l.order_id) await api.update('order_items', l.order_id, { status: 'received', received_at: new Date().toISOString() });
    }
    toast('Purchase saved – stock and books updated'); onClose();
  }
  return (
    <Modal title="Stock purchase" onClose={onClose} wide>
      <div className="col">
        <div className="form-grid">
          <Field label="Date"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Supplier"><input value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} /></Field>
          <Field label="Their invoice number"><input value={f.invoice_no} onChange={(e) => setF({ ...f, invoice_no: e.target.value })} /></Field>
          {settings.vat_registered && <Field label="VAT on invoice (R)"><input type="number" value={f.vat_amount} onChange={(e) => setF({ ...f, vat_amount: e.target.value })} /></Field>}
        </div>
        <select value="" onChange={(e) => addLine(e.target.value)}><option value="">＋ Add a product…</option>{stock.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        {lines.map((l, i) => (
          <div key={i} className="row gap-s small"><span className="grow">{l.name}</span>
            <input type="number" value={l.qty} onChange={(e) => upd(i, 'qty', e.target.value)} style={{ width: 70 }} aria-label="Quantity" />
            <span>×</span><input type="number" value={l.unit_cost} onChange={(e) => upd(i, 'unit_cost', e.target.value)} style={{ width: 90 }} aria-label="Unit cost" />
            <b style={{ width: 80, textAlign: 'right' }}>{money(l.qty * l.unit_cost)}</b><button className="btn sm danger" onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</button></div>
        ))}
        <div className="row between"><b>Total</b><b className="gold-text">{money(total)}</b></div>
        <label className="check"><input type="checkbox" checked={f.paid} onChange={(e) => setF({ ...f, paid: e.target.checked })} />Paid already (untick if on account – it shows under bills owing)</label>
        <FilePick accept="image/*" capture="environment" onFiles={([fl]) => setFile(fl)}>📎 {file ? file.name : 'Photo of the supplier invoice'}</FilePick>
        <button className="btn gold" onClick={save}>Save purchase</button>
      </div>
    </Modal>
  );
}

function Cashup({ from, to }) {
  const { profile, toast } = useApp();
  const [pays] = useRows('payments'); const [exps] = useRows('expenses'); const [ups] = useRows('cashups', { order: ['date', 'desc'] });
  const [date, setDate] = useState(ymd(new Date()));
  const [counted, setCounted] = useState(''); const [note, setNote] = useState('');
  const cashIn = pays.filter((p) => p.method === 'Cash' && (p.created_at || '').slice(0, 10) === date).reduce((t, p) => t + signed(p), 0);
  const cashOut = exps.filter((e) => e.method === 'Cash' && e.date === date).reduce((t, e) => t + Number(e.amount), 0);
  const expected = cashIn - cashOut;
  return (
    <div className="stack">
      <Section title="Daily cash-up">
        <div className="col">
          <Field label="Day"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <div className="small">Cash taken (incl. tips): <b>{money(cashIn)}</b> · cash paid out: <b>{money(cashOut)}</b></div>
          <div>Expected cash: <b className="gold-text">{money(expected)}</b></div>
          <Field label="Cash counted (R)"><input type="number" value={counted} onChange={(e) => setCounted(e.target.value)} /></Field>
          {counted !== '' && <div className={Math.abs(counted - expected) < 0.01 ? 'st-ok' : 'st-bad'}>{Math.abs(counted - expected) < 0.01 ? 'Balances ✓' : `Difference ${money(counted - expected)}`}</div>}
          <Field label="Note"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <button className="btn gold" disabled={counted === ''} onClick={async () => { await api.insert('cashups', { date, expected, counted: Number(counted), difference: Number(counted) - expected, note, created_by: profile.id }); toast('Cash-up saved'); setCounted(''); setNote(''); }}>Save cash-up</button>
        </div>
      </Section>
      <Section title="Previous cash-ups">
        {ups.filter((u) => inRange(u.date, from, to)).map((u) => <div key={u.id} className="row between small" style={{ padding: '4px 0' }}><span>{fmtDate(u.date)} {u.note && <span className="muted">· {u.note}</span>}</span><span>expected {money(u.expected)} · counted {money(u.counted)} <b className={Math.abs(u.difference) < 0.01 ? 'st-ok' : 'st-bad'}>{money(u.difference)}</b></span></div>)}
      </Section>
    </div>
  );
}

function Logbook({ from, to }) {
  const { profile, settings, toast } = useApp();
  const [trips] = useRows('logbook', { order: ['date', 'desc'] });
  const [f, setF] = useState({ date: ymd(new Date()), from_place: 'Home studio', to_place: '', purpose: '', km: '', business: true });
  const list = trips.filter((t) => inRange(t.date, from, to));
  const bkm = list.filter((t) => t.business).reduce((s, t) => s + Number(t.km), 0);
  return (
    <div className="stack">
      <div className="stats"><div className="stat"><div className="v">{bkm} km</div><div className="l">Business kilometres</div></div><div className="stat"><div className="v gold-text">{money(bkm * Number(settings.vehicle_rate_per_km || 0))}</div><div className="l">At R{settings.vehicle_rate_per_km}/km (check the SARS rate)</div></div></div>
      <Section title="Add a trip">
        <div className="form-grid">
          <Field label="Date"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="From"><input value={f.from_place} onChange={(e) => setF({ ...f, from_place: e.target.value })} /></Field>
          <Field label="To"><input value={f.to_place} onChange={(e) => setF({ ...f, to_place: e.target.value })} /></Field>
          <Field label="Kilometres"><input type="number" value={f.km} onChange={(e) => setF({ ...f, km: e.target.value })} /></Field>
        </div>
        <Field label="Purpose"><input value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} placeholder="e.g. On-location bridal make-up" /></Field>
        <button className="btn gold mt" onClick={async () => { if (!Number(f.km)) return toast('Enter the kilometres'); await api.insert('logbook', { ...f, km: Number(f.km), created_by: profile.id }); setF({ ...f, to_place: '', purpose: '', km: '' }); toast('Trip added'); }}>Add trip</button>
      </Section>
      <div className="card list">{list.map((t) => <div key={t.id} className="item" style={{ cursor: 'default' }}><div className="grow"><div className="t">{t.from_place} → {t.to_place}</div><div className="s">{fmtDate(t.date)} · {t.purpose}</div></div><b>{t.km} km</b></div>)}</div>
    </div>
  );
}

function Documents() {
  const { settings, profile, toast, can } = useApp();
  const [docs] = useRows('documents', { order: ['created_at', 'desc'] }); const [clients] = useRows('clients', { order: ['full_name'] });
  const [type, setType] = useState('all'); const [make, setMake] = useState(null);
  const list = docs.filter((d) => type === 'all' || d.type === type);
  const c = (id) => clients.find((x) => x.id === id);
  async function markPaid(d) {
    await api.insert('payments', { client_id: d.client_id, amount: Number(d.total), method: 'EFT', kind: 'payment', document_id: d.id, group_id: d.group_id || null, note: d.number, recorded_by: profile.id });
    await api.update('documents', d.id, { status: 'paid' }); toast(`${d.number} marked paid`);
  }
  return (
    <div className="stack">
      <div className="row wrap">
        <div className="chips">{[['all', 'All'], ['receipt', 'Receipts'], ['invoice', 'Invoices'], ['quote', 'Quotes']].map(([k, l]) => <span key={k} className={'chip' + (type === k ? ' on' : '')} onClick={() => setType(k)}>{l}</span>)}</div>
        {(can('till') || can('books_edit')) && <><button className="btn sm gold" onClick={() => setMake('invoice')}>＋ Invoice</button><button className="btn sm" onClick={() => setMake('quote')}>＋ Quote</button></>}
      </div>
      <div className="card list">
        {list.length === 0 && <Empty icon="📄">No documents yet.</Empty>}
        {list.map((d) => (
          <div key={d.id} className="item" style={{ cursor: 'default' }}>
            <div className="grow"><div className="t">{d.number} · {c(d.client_id)?.full_name || 'Walk-in'}</div><div className="s">{fmtDate(d.created_at)} · {d.lines.map((l) => l.text).join(', ')}</div></div>
            <div className="col" style={{ alignItems: 'flex-end', gap: 4 }}>
              <b>{money(d.total)}</b>
              <span className={'pill ' + (d.status === 'paid' || d.status === 'accepted' ? 'st-ok' : d.status === 'issued' ? 'st-wait' : 'st-bad')}>{d.status}</span>
              <div className="row gap-s">
                <button className="btn sm" onClick={async () => toast(await downloadDocument(d, { client: c(d.client_id), settings }))}>PDF</button>
                {d.type === 'invoice' && d.status === 'issued' && can('till') && <button className="btn sm teal" onClick={() => markPaid(d)}>Paid</button>}
                {d.type === 'quote' && d.status === 'issued' && <button className="btn sm" onClick={async () => { await api.update('documents', d.id, { status: 'accepted' }); toast('Quote accepted'); }}>Accepted</button>}
              </div>
            </div>
          </div>
        ))}
      </div>
      {make && <DocForm type={make} clients={clients} onClose={() => setMake(null)} />}
    </div>
  );
}

function DocForm({ type, clients, onClose }) {
  const { settings, profile, toast } = useApp();
  const [services] = useRows('services', { eq: { active: true }, order: ['sort'] });
  const [clientId, setClientId] = useState('');
  const [lines, setLines] = useState([{ text: '', qty: 1, price: '' }]);
  const [note, setNote] = useState('');
  const total = lines.reduce((t, l) => t + Number(l.qty || 1) * Number(l.price || 0), 0);
  const upd = (i, k, v) => setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  async function save() {
    const ls = lines.filter((l) => l.text && Number(l.price)).map((l) => ({ text: l.text, qty: Number(l.qty) || 1, price: Number(l.price) }));
    if (!ls.length) return toast('Add at least one line');
    const client = clients.find((c) => c.id === clientId);
    const d = await createDocument({ type, client, lines: ls, note, settings, profile });
    toast(await downloadDocument(d, { client, settings })); onClose();
  }
  return (
    <Modal title={type === 'invoice' ? 'New invoice' : 'New quote'} onClose={onClose} wide>
      <div className="col">
        <Field label="Client"><select value={clientId} onChange={(e) => setClientId(e.target.value)}><option value="">— choose —</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select></Field>
        {lines.map((l, i) => (
          <div key={i} className="row gap-s">
            <input list="svc-list" placeholder="Description" value={l.text} onChange={(e) => { const s = services.find((x) => x.name === e.target.value); upd(i, 'text', e.target.value); if (s && !l.price) upd(i, 'price', s.price_from || ''); }} />
            <input type="number" value={l.qty} onChange={(e) => upd(i, 'qty', e.target.value)} style={{ width: 64 }} aria-label="Quantity" />
            <input type="number" placeholder="R" value={l.price} onChange={(e) => upd(i, 'price', e.target.value)} style={{ width: 100 }} aria-label="Price" />
          </div>
        ))}
        <datalist id="svc-list">{services.map((s) => <option key={s.id} value={s.name} />)}</datalist>
        <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => setLines([...lines, { text: '', qty: 1, price: '' }])}>＋ Line</button>
        <Field label="Note"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder={type === 'quote' ? 'e.g. 50% deposit secures the date' : 'e.g. Payment within 7 days'} /></Field>
        <div className="row between"><b>Total</b><b className="gold-text">{money(total)}</b></div>
        <button className="btn gold" onClick={save}>Create {type} and download PDF</button>
      </div>
    </Modal>
  );
}

function Owing() {
  const { toast, can } = useApp();
  const [appts] = useRows('appointments'); const [pays] = useRows('payments'); const [docs] = useRows('documents'); const [exps] = useRows('expenses'); const [clients] = useRows('clients');
  const debtors = useMemo(() => {
    const out = [];
    appts.filter((a) => a.status === 'completed').forEach((a) => {
      const paid = pays.filter((p) => p.appointment_id === a.id && ['payment', 'deposit'].includes(p.kind)).reduce((t, p) => t + Number(p.amount), 0);
      if (Number(a.price) - paid > 0.5 && !a.client_package_id) out.push({ id: a.id, client: a.client_id, what: `${a.service_names} (${fmtDate(a.start_at)})`, amount: Number(a.price) - paid, since: a.start_at });
    });
    docs.filter((d) => d.type === 'invoice' && d.status === 'issued').forEach((d) => out.push({ id: d.id, client: d.client_id, what: `Invoice ${d.number}`, amount: Number(d.total), since: d.created_at }));
    return out.sort((a, b) => (a.since > b.since ? 1 : -1));
  }, [appts, pays, docs]);
  const bills = exps.filter((x) => !x.paid);
  const age = (d) => Math.floor((Date.now() - new Date(d)) / 864e5);
  return (
    <div className="grid two">
      <Section title={`Clients who owe (${money(debtors.reduce((t, d) => t + d.amount, 0))})`}>
        {debtors.length === 0 ? <div className="muted small">Nobody owes anything. 🎉</div> : debtors.map((d) => <div key={d.id} className="row between small" style={{ padding: '5px 0', borderBottom: '1px dashed var(--line)' }}><span>{clients.find((c) => c.id === d.client)?.full_name}<div className="tiny muted">{d.what} · {age(d.since)} days</div></span><b className="st-bad">{money(d.amount)}</b></div>)}
      </Section>
      <Section title={`Bills we owe (${money(bills.reduce((t, x) => t + Number(x.amount), 0))})`}>
        {bills.length === 0 ? <div className="muted small">All bills are paid.</div> : bills.map((x) => <div key={x.id} className="row between small" style={{ padding: '5px 0', borderBottom: '1px dashed var(--line)' }}><span>{x.supplier}<div className="tiny muted">{x.description}{x.due_date ? ` · due ${fmtDate(x.due_date)}` : ''}</div></span><span className="row gap-s"><b>{money(x.amount)}</b>{can('books_edit') && <button className="btn sm teal" onClick={async () => { await api.update('expenses', x.id, { paid: true }); if (x.purchase_id) await api.update('purchases', x.purchase_id, { paid: true }); toast('Marked paid'); }}>Paid</button>}</span></div>)}
      </Section>
    </div>
  );
}

function Commission({ from, to }) {
  const { can, profile, toast } = useApp();
  const [staff] = useRows('profiles', { in: { role: ['owner', 'staff'] } });
  const [pays] = useRows('payments'); const [appts] = useRows('appointments'); const [sales] = useRows('sales'); const [paid] = useRows('commission_payments');
  const [mine, setMine] = useState(null);
  useEffect(() => { if (!can('commission_all')) api.rpc('my_commission', { from, to }).then((r) => setMine(r?.[0] || null)).catch(() => setMine(null)); }, [from, to]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!can('commission_all')) {
    return <Section title="My commission">{mine ? <div className="stats"><div className="stat"><div className="v">{money(mine.services)}</div><div className="l">My services</div></div><div className="stat"><div className="v">{money(mine.retail)}</div><div className="l">My retail sales</div></div><div className="stat"><div className="v gold-text">{money(mine.commission)}</div><div className="l">Commission ({profile.commission_pct}% / {profile.retail_commission_pct}%)</div></div></div> : <div className="muted">Loading…</div>}</Section>;
  }
  const p = pays.filter((x) => inRange(x.created_at, from, to));
  const rows = staff.filter((s) => Number(s.commission_pct) || Number(s.retail_commission_pct)).map((s) => {
    const services = p.filter((x) => ['payment', 'deposit'].includes(x.kind) && !NON_CASH.includes(x.method) && appts.find((a) => a.id === x.appointment_id)?.staff_id === s.id).reduce((t, x) => t + Number(x.amount), 0);
    const retail = p.filter((x) => x.kind === 'retail' && sales.find((y) => y.id === x.sale_id)?.staff_id === s.id).reduce((t, x) => t + Number(x.amount), 0);
    const tips = p.filter((x) => x.kind === 'tip' && appts.find((a) => a.id === x.appointment_id)?.staff_id === s.id).reduce((t, x) => t + Number(x.amount), 0);
    const commission = Math.round(services * s.commission_pct + retail * s.retail_commission_pct) / 100;
    const already = paid.filter((c) => c.staff_id === s.id && c.period_from === from && c.period_to === to).reduce((t, c) => t + Number(c.amount), 0);
    return { s, services, retail, tips, commission, already };
  });
  async function pay(r) {
    const amount = r.commission - r.already; if (amount <= 0) return;
    const exp = await api.insert('expenses', { date: ymd(new Date()), category: 'Salaries & commission', supplier: r.s.full_name, description: `Commission ${from} to ${to}`, amount, vat_amount: 0, method: 'EFT', paid: true, receipt_path: '', recurring: 'none', commission_staff_id: r.s.id, created_by: profile.id });
    await api.insert('commission_payments', { staff_id: r.s.id, period_from: from, period_to: to, amount, expense_id: exp.id });
    toast(`Commission of ${money(amount)} to ${r.s.full_name} recorded as an expense`);
  }
  return (
    <div className="card" style={{ overflowX: 'auto' }}>
      <table className="table"><thead><tr><th>Staff</th><th className="right">Services</th><th className="right">Retail</th><th className="right">Rate</th><th className="right">Commission</th><th className="right">Tips</th><th /></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.s.id}><td>{r.s.full_name}</td><td className="right">{money(r.services)}</td><td className="right">{money(r.retail)}</td><td className="right">{r.s.commission_pct}% / {r.s.retail_commission_pct}%</td><td className="right"><b>{money(r.commission)}</b>{r.already > 0 && <div className="tiny st-ok">paid {money(r.already)}</div>}</td><td className="right">{money(r.tips)}</td><td>{can('books_edit') || can('commission_all') ? (r.commission - r.already > 0 ? <button className="btn sm gold" onClick={() => pay(r)}>Pay</button> : <span className="tiny st-ok">✓</span>) : null}</td></tr>)}</tbody></table>
      <div className="tiny muted">Rates are set per person under Team. Voucher and package redemptions are not counted again. Tips are listed for paying out to the person who earned them.</div>
    </div>
  );
}
