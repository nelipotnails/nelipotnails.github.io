// Checkout: used when completing an appointment and for walk-in sales at the till.
import { useState } from 'react';
import { api } from '../lib/backend/index.js';
import { useApp, useRows } from '../lib/app.jsx';
import { notifyClient } from '../lib/notify.js';
import { PAY_METHODS, createDocument, downloadDocument } from '../lib/money.js';
import { money, NONE } from '../lib/util.js';
import { Field, Modal } from './ui.jsx';

export default function Checkout({ appointment, client, onClose, title }) {
  const { profile, settings, toast } = useApp();
  const [stock] = useRows('stock_items', { eq: { retail: true, active: true }, order: ['name'] });
  const [pkgs] = useRows('client_packages', { eq: { client_id: client?.id || NONE } }, [client?.id]);
  const [prior] = useRows('payments', { eq: { appointment_id: appointment?.id || NONE } }, [appointment?.id]);
  const paidBefore = prior.filter((p) => ['payment', 'deposit'].includes(p.kind)).reduce((t, p) => t + Number(p.amount), 0);
  const travel = Number(appointment?.travel_fee || 0);
  const [service, setService] = useState(appointment ? Math.max(0, Number(appointment.price || 0) - travel) : 0);
  const [items, setItems] = useState([]); // [{item, qty}]
  const [tip, setTip] = useState('');
  const [method, setMethod] = useState('Card');
  const [code, setCode] = useState('');
  const [pkg, setPkg] = useState('');
  const [receipt, setReceipt] = useState(true);
  const [done, setDone] = useState(null);
  const [busy, setBusy] = useState(false);
  const retail = items.reduce((t, x) => t + x.qty * Number(x.item.sell_price), 0);
  const serviceTotal = appointment ? Number(service) + travel : 0;
  const due = Math.max(0, serviceTotal - paidBefore) + retail;
  const [amount, setAmount] = useState(null);
  const pay = amount === null ? due : Number(amount);
  const usable = pkgs.filter((p) => p.sessions_left > 0 && (!p.expires_on || p.expires_on >= new Date().toISOString().slice(0, 10)) && (!appointment || (appointment.service_ids || []).includes(p.service_id)));

  const addItem = (id) => { const it = stock.find((s) => s.id === id); if (!it) return; const ex = items.find((x) => x.item.id === id); setItems(ex ? items.map((x) => (x === ex ? { ...x, qty: x.qty + 1 } : x)) : [...items, { item: it, qty: 1 }]); };

  async function save() {
    setBusy(true);
    try {
      const base = { client_id: client?.id || null, recorded_by: profile.id };
      let servicePay = Math.min(pay, Math.max(0, serviceTotal - paidBefore)); let retailPay = Math.max(0, pay - servicePay);
      if (method === 'Package' && appointment) {
        if (!pkg) throw new Error('Choose the package to use');
        await api.rpc('use_package_session', { pkg }); servicePay = Math.max(0, serviceTotal - paidBefore); retailPay = 0;
        await api.update('appointments', appointment.id, { client_package_id: pkg });
      }
      if (method === 'Voucher') {
        if (!code.trim()) throw new Error('Enter the voucher code');
        const v = await api.rpc('redeem_voucher', { voucher_code: code.trim().toUpperCase(), amount: pay });
        base.voucher_id = v?.id || null;
      }
      let sale = null;
      if (items.length) {
        sale = await api.insert('sales', { client_id: client?.id || null, appointment_id: appointment?.id || null, items: items.map((x) => ({ item_id: x.item.id, name: x.item.name, qty: x.qty, price: Number(x.item.sell_price) })), total: retail, staff_id: appointment?.staff_id || profile.id });
        for (const x of items) {
          await api.update('stock_items', x.item.id, { qty: Math.max(0, Number(x.item.qty) - x.qty) });
          await api.insert('stock_moves', { item_id: x.item.id, change: -x.qty, reason: 'Sold', by_user: profile.id });
        }
      }
      const rows = [];
      if (appointment && servicePay > 0) rows.push({ ...base, appointment_id: appointment.id, amount: servicePay, method, kind: 'payment' });
      if (sale && (retailPay > 0 || method === 'Package')) rows.push({ ...base, sale_id: sale.id, amount: method === 'Package' ? retail : retailPay, method: method === 'Package' ? 'Card' : method, kind: 'retail' });
      if (Number(tip) > 0) rows.push({ ...base, appointment_id: appointment?.id || null, amount: Number(tip), method: method === 'Voucher' || method === 'Package' ? 'Cash' : method, kind: 'tip' });
      if (rows.length) await api.insert('payments', rows);
      if (appointment && appointment.status !== 'completed') {
        await api.update('appointments', appointment.id, { status: 'completed', price: serviceTotal });
        if (client?.id) { await api.rpc('apply_referral_reward', { referred: client.id }).catch(() => {}); await notifyClient(client.id, 'Thank you! 💖', 'Your loyalty card got a new stamp. Tap to rate your visit.', '/my-bookings'); }
      } else if (appointment) await api.update('appointments', appointment.id, { price: serviceTotal });
      let doc = null;
      if (receipt) {
        const lines = [];
        if (appointment) { lines.push({ text: appointment.service_names, qty: 1, price: Number(service) }); if (travel) lines.push({ text: `Travel fee (${appointment.distance_km} km)`, qty: 1, price: travel }); }
        items.forEach((x) => lines.push({ text: x.item.name, qty: x.qty, price: Number(x.item.sell_price) }));
        if (Number(tip) > 0) lines.push({ text: 'Tip – thank you!', qty: 1, price: Number(tip) });
        const note = `Paid ${money(pay + (Number(tip) || 0))} by ${method}${method === 'Voucher' ? ' ' + code.toUpperCase() : ''}${paidBefore ? ` · previously paid ${money(paidBefore)}` : ''}${due - pay > 0.01 ? ` · balance owing ${money(due - pay)}` : ''}`;
        doc = await createDocument({ type: 'receipt', client, lines, appointment_id: appointment?.id || null, sale_id: sale?.id || null, note, settings, profile });
      }
      toast(appointment ? 'Appointment completed' : 'Sale recorded');
      setDone(doc || true);
    } catch (e) { toast(e.message); }
    setBusy(false);
  }

  if (done) {
    return (
      <Modal title="Done ✓" onClose={onClose}>
        <div className="col center">
          <div style={{ fontSize: '2.4rem' }}>✅</div>
          <div>{appointment ? 'Appointment completed and paid.' : 'Sale recorded.'}</div>
          {done !== true && <button className="btn teal" onClick={async () => toast(await downloadDocument(done, { client, settings }))}>⬇ Receipt {done.number} (PDF)</button>}
          {done !== true && client?.phone && <div className="tiny muted">On Android you can share the PDF straight to WhatsApp.</div>}
          <button className="btn" onClick={onClose}>Close</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={title || (appointment ? 'Complete & take payment' : 'New sale')} onClose={onClose}>
      <div className="col">
        {appointment && <>
          <Field label={`Services: ${appointment.service_names}`}><input type="number" value={service} onChange={(e) => { setService(e.target.value); setAmount(null); }} /></Field>
          {travel > 0 && <div className="small muted">+ travel fee {money(travel)}</div>}
          {paidBefore > 0 && <div className="small muted">Already paid (deposit): {money(paidBefore)}</div>}
        </>}
        <Field label="Add products sold">
          <select value="" onChange={(e) => { addItem(e.target.value); setAmount(null); }}><option value="">＋ Add a product…</option>{stock.map((s) => <option key={s.id} value={s.id} disabled={Number(s.qty) <= 0}>{s.name} – {money(s.sell_price)} ({s.qty} in stock)</option>)}</select>
        </Field>
        {items.map((x) => (
          <div key={x.item.id} className="row small"><span className="grow">{x.item.name}</span>
            <span className="qty"><button onClick={() => { setItems(items.map((y) => (y === x ? { ...y, qty: Math.max(1, y.qty - 1) } : y))); setAmount(null); }}>−</button><b>{x.qty}</b><button onClick={() => { setItems(items.map((y) => (y === x ? { ...y, qty: y.qty + 1 } : y))); setAmount(null); }}>＋</button></span>
            <b style={{ width: 70, textAlign: 'right' }}>{money(x.qty * x.item.sell_price)}</b><button className="btn sm danger" onClick={() => setItems(items.filter((y) => y !== x))}>✕</button></div>
        ))}
        <div className="row between"><b>To pay</b><b className="gold-text" style={{ fontSize: '1.3rem' }}>{money(due)}</b></div>
        <Field label="Payment method"><div className="chips" style={{ flexWrap: 'wrap' }}>{PAY_METHODS.filter((m) => m !== 'Package' || (appointment && usable.length)).map((m) => <span key={m} className={'chip' + (method === m ? ' on' : '')} onClick={() => setMethod(m)}>{m}</span>)}</div></Field>
        {method === 'Voucher' && <Field label="Voucher code"><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. GIFT7K2M" /></Field>}
        {method === 'Package' && <Field label="Use a session from"><select value={pkg} onChange={(e) => setPkg(e.target.value)}><option value="">— choose —</option>{usable.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sessions_left} left)</option>)}</select></Field>}
        {method !== 'Package' && <Field label="Amount paid now (R)"><input type="number" value={amount === null ? due : amount} onChange={(e) => setAmount(e.target.value)} /></Field>}
        <Field label="Tip (R, optional)"><input type="number" value={tip} onChange={(e) => setTip(e.target.value)} /></Field>
        {method !== 'Package' && due - pay > 0.01 && <div className="small st-wait">Balance owing: {money(due - pay)}</div>}
        <label className="check"><input type="checkbox" checked={receipt} onChange={(e) => setReceipt(e.target.checked)} />Make a receipt (PDF)</label>
        <button className="btn gold" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </Modal>
  );
}
