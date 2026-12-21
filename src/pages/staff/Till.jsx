// Till: walk-in product sales, gift vouchers and packages.
import { useState } from 'react';
import { api } from '../../lib/backend/index.js';
import { useApp, useRows } from '../../lib/app.jsx';
import { notifyClient } from '../../lib/notify.js';
import { createDocument, downloadDocument } from '../../lib/money.js';
import { fmtDate, money, ymd } from '../../lib/util.js';
import { Empty, Field, Modal, Page, Section } from '../../components/ui.jsx';
import Checkout from '../../components/Checkout.jsx';

const code = (p = 'GIFT') => p + Math.random().toString(36).slice(2, 6).toUpperCase();

export default function Till() {
  const { can } = useApp();
  const [tab, setTab] = useState(can('till') ? 'till' : 'vouchers');
  return (
    <Page title="Till & vouchers" back>
      <div className="chips mb">
        {can('till') && <span className={'chip' + (tab === 'till' ? ' on' : '')} onClick={() => setTab('till')}>🛍 Sell products</span>}
        <span className={'chip' + (tab === 'vouchers' ? ' on' : '')} onClick={() => setTab('vouchers')}>🎁 Gift vouchers</span>
        <span className={'chip' + (tab === 'packages' ? ' on' : '')} onClick={() => setTab('packages')}>📦 Packages</span>
      </div>
      {tab === 'till' && <TillTab />}
      {tab === 'vouchers' && <Vouchers />}
      {tab === 'packages' && <Packages />}
    </Page>
  );
}

function TillTab() {
  const [clients] = useRows('clients', { order: ['full_name'] });
  const [stock] = useRows('stock_items', { eq: { retail: true, active: true }, order: ['name'] });
  const [clientId, setClientId] = useState('');
  const [open, setOpen] = useState(false);
  return (
    <div className="stack">
      <Section title="Walk-in sale">
        <div className="col">
          <Field label="Client (optional)"><select value={clientId} onChange={(e) => setClientId(e.target.value)}><option value="">Walk-in / not on file</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select></Field>
          <button className="btn gold" onClick={() => setOpen(true)}>Start sale</button>
        </div>
      </Section>
      <Section title="Retail products">
        {stock.length === 0 ? <div className="muted small">No retail products yet – tick “Sold to clients” on a product in Stock.</div> : stock.map((s) => <div key={s.id} className="row between small" style={{ padding: '5px 0' }}><span>{s.name}</span><span>{money(s.sell_price)} · <span className={Number(s.qty) <= Number(s.min_qty) ? 'low' : 'muted'}>{s.qty} in stock</span></span></div>)}
      </Section>
      {open && <Checkout client={clients.find((c) => c.id === clientId) || null} title="New sale" onClose={() => setOpen(false)} />}
    </div>
  );
}

function Vouchers() {
  const { can } = useApp();
  const [vouchers] = useRows('vouchers', { order: ['created_at', 'desc'] });
  const [clients] = useRows('clients', { order: ['full_name'] });
  const [sell, setSell] = useState(false);
  const [q, setQ] = useState('');
  const list = vouchers.filter((v) => !q || (v.code + v.recipient_name).toLowerCase().includes(q.toLowerCase()));
  const outstanding = vouchers.filter((v) => !v.expires_on || v.expires_on >= ymd(new Date())).reduce((t, v) => t + Number(v.balance), 0);
  return (
    <div className="stack">
      <div className="stats"><div className="stat"><div className="v">{vouchers.length}</div><div className="l">Vouchers</div></div><div className="stat"><div className="v gold-text">{money(outstanding)}</div><div className="l">Still to be used</div></div></div>
      <div className="row">{can('vouchers') && <button className="btn gold sm" onClick={() => setSell(true)}>＋ Sell a voucher</button>}<input placeholder="Search code or name" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="card list">
        {list.length === 0 && <Empty icon="🎁">No vouchers yet.</Empty>}
        {list.map((v) => (
          <div key={v.id} className="item" style={{ cursor: 'default' }}>
            <div className="grow"><div className="t" style={{ letterSpacing: '.06em' }}>{v.code} <span className="tiny muted">· {v.source}</span></div><div className="s">{v.recipient_name || clients.find((c) => c.id === v.client_id)?.full_name || '—'}{v.expires_on ? ` · expires ${fmtDate(v.expires_on)}` : ''}</div></div>
            <div className="col" style={{ alignItems: 'flex-end' }}><b>{money(v.balance)}</b><span className="tiny muted">of {money(v.value)}</span></div>
          </div>
        ))}
      </div>
      <div className="tiny muted">To use a voucher, choose “Voucher” as the payment method at checkout and type the code.</div>
      {sell && <SellVoucher clients={clients} onClose={() => setSell(false)} />}
    </div>
  );
}

function SellVoucher({ clients, onClose }) {
  const { profile, settings, toast } = useApp();
  const [f, setF] = useState({ value: 300, client_id: '', recipient_name: '', method: 'Card', months: 12, note: '' });
  async function save() {
    const v = await api.insert('vouchers', { code: code(), value: Number(f.value), balance: Number(f.value), client_id: f.client_id || null, recipient_name: f.recipient_name, source: 'sold', expires_on: ymd(new Date(Date.now() + f.months * 30.4 * 864e5)), note: f.note });
    await api.insert('payments', { voucher_id: v.id, client_id: f.client_id || null, amount: Number(f.value), method: f.method, kind: 'voucher_sale', recorded_by: profile.id });
    const client = clients.find((c) => c.id === f.client_id);
    const d = await createDocument({ type: 'receipt', client, lines: [{ text: `Gift voucher ${v.code}${f.recipient_name ? ' for ' + f.recipient_name : ''} (valid until ${fmtDate(v.expires_on)})`, qty: 1, price: Number(f.value) }], note: `Paid by ${f.method}`, settings, profile });
    if (client) await notifyClient(client.id, 'Gift voucher 🎁', `Voucher ${v.code} for ${money(v.value)} is in your wallet.`, '/wallet');
    toast(await downloadDocument(d, { client, settings })); onClose();
  }
  return (
    <Modal title="Sell a gift voucher" onClose={onClose}>
      <div className="col">
        <Field label="Value (R)"><input type="number" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
        <Field label="Bought by (client)"><select value={f.client_id} onChange={(e) => setF({ ...f, client_id: e.target.value })}><option value="">Not on file</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select></Field>
        <Field label="For (name on the voucher)"><input value={f.recipient_name} onChange={(e) => setF({ ...f, recipient_name: e.target.value })} /></Field>
        <div className="form-grid">
          <Field label="Valid for (months)"><input type="number" value={f.months} onChange={(e) => setF({ ...f, months: e.target.value })} /></Field>
          <Field label="Paid by"><select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>{['Card', 'Cash', 'EFT', 'SnapScan / Zapper'].map((m) => <option key={m}>{m}</option>)}</select></Field>
        </div>
        <button className="btn gold" onClick={save}>Sell voucher + receipt</button>
      </div>
    </Modal>
  );
}

function Packages() {
  const { can, profile, settings, toast } = useApp();
  const [tpls] = useRows('package_templates', { order: ['name'] });
  const [owned] = useRows('client_packages', { order: ['created_at', 'desc'] });
  const [services] = useRows('services', { order: ['sort'] });
  const [clients] = useRows('clients', { order: ['full_name'] });
  const [edit, setEdit] = useState(null); const [sell, setSell] = useState(null);
  return (
    <div className="stack">
      <Section title="Packages on offer" right={can('vouchers') && <button className="btn sm gold" onClick={() => setEdit({ name: '', service_id: '', sessions: 5, price: '', valid_days: 180, description: '', active: true })}>＋ Package</button>}>
        {tpls.length === 0 && <div className="muted small">No packages yet.</div>}
        {tpls.map((t) => (
          <div key={t.id} className="item" style={{ cursor: 'default' }}>
            <div className="grow"><div className="t">{t.name}{!t.active && <span className="tiny st-bad"> · hidden</span>}</div><div className="s">{t.sessions} × {services.find((s) => s.id === t.service_id)?.name} · valid {t.valid_days} days · {t.description}</div></div>
            <b>{money(t.price)}</b>
            {can('vouchers') && <><button className="btn sm" onClick={() => setEdit(t)}>Edit</button><button className="btn sm gold" onClick={() => setSell(t)}>Sell</button></>}
          </div>
        ))}
      </Section>
      <Section title="Clients’ packages">
        {owned.length === 0 && <div className="muted small">None sold yet.</div>}
        {owned.map((p) => <div key={p.id} className="row between small" style={{ padding: '5px 0' }}><span>{clients.find((c) => c.id === p.client_id)?.full_name} · {p.name}<div className="tiny muted">expires {fmtDate(p.expires_on)}</div></span><b>{p.sessions_left}/{p.sessions_total} left</b></div>)}
      </Section>
      {edit && (
        <Modal title={edit.id ? 'Edit package' : 'New package'} onClose={() => setEdit(null)}>
          <div className="col">
            <Field label="Name"><input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="e.g. 5 Fills package" /></Field>
            <Field label="Service"><select value={edit.service_id || ''} onChange={(e) => setEdit({ ...edit, service_id: e.target.value })}><option value="">— choose —</option>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <div className="form-grid">
              <Field label="Sessions"><input type="number" value={edit.sessions} onChange={(e) => setEdit({ ...edit, sessions: e.target.value })} /></Field>
              <Field label="Price (R)"><input type="number" value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} /></Field>
              <Field label="Valid for (days)"><input type="number" value={edit.valid_days} onChange={(e) => setEdit({ ...edit, valid_days: e.target.value })} /></Field>
            </div>
            <Field label="Description"><input value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            <label className="check"><input type="checkbox" checked={!!edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />Offer it to clients</label>
            <button className="btn gold" onClick={async () => { const row = { name: edit.name, service_id: edit.service_id || null, sessions: Number(edit.sessions), price: Number(edit.price), valid_days: Number(edit.valid_days), description: edit.description, active: !!edit.active }; if (edit.id) await api.update('package_templates', edit.id, row); else await api.insert('package_templates', row); setEdit(null); toast('Package saved'); }}>Save</button>
          </div>
        </Modal>
      )}
      {sell && <SellPackage t={sell} clients={clients} onClose={() => setSell(null)} profile={profile} settings={settings} />}
    </div>
  );
}

function SellPackage({ t, clients, onClose, profile, settings }) {
  const { toast } = useApp();
  const [clientId, setClientId] = useState(''); const [method, setMethod] = useState('Card');
  async function save() {
    if (!clientId) return toast('Choose the client');
    const client = clients.find((c) => c.id === clientId);
    const p = await api.insert('client_packages', { client_id: clientId, template_id: t.id, name: t.name, service_id: t.service_id, sessions_total: t.sessions, sessions_left: t.sessions, price: t.price, expires_on: ymd(new Date(Date.now() + t.valid_days * 864e5)) });
    await api.insert('payments', { client_package_id: p.id, client_id: clientId, amount: Number(t.price), method, kind: 'package_sale', recorded_by: profile.id });
    const d = await createDocument({ type: 'receipt', client, lines: [{ text: `${t.name} – ${t.sessions} sessions (valid until ${fmtDate(p.expires_on)})`, qty: 1, price: Number(t.price) }], note: `Paid by ${method}`, settings, profile });
    await notifyClient(clientId, 'Package added 📦', `${t.name}: ${t.sessions} sessions are in your wallet.`, '/wallet');
    toast(await downloadDocument(d, { client, settings })); onClose();
  }
  return (
    <Modal title={`Sell: ${t.name}`} onClose={onClose}>
      <div className="col">
        <Field label="Client"><select value={clientId} onChange={(e) => setClientId(e.target.value)}><option value="">— choose —</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select></Field>
        <Field label="Paid by"><select value={method} onChange={(e) => setMethod(e.target.value)}>{['Card', 'Cash', 'EFT', 'SnapScan / Zapper'].map((m) => <option key={m}>{m}</option>)}</select></Field>
        <div>Price: <b>{money(t.price)}</b></div>
        <button className="btn gold" onClick={save}>Sell package + receipt</button>
      </div>
    </Modal>
  );
}
