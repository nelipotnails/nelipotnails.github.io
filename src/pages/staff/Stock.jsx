// Stock levels and the order (shopping) list.
import { useState } from 'react';
import { api } from '../../lib/backend/index.js';
import { useApp, useRows } from '../../lib/app.jsx';
import { fmtDate, money, waLink } from '../../lib/util.js';
import { saveFile } from '../../lib/media.js';
import { Empty, Field, Modal, Page } from '../../components/ui.jsx';
import { PurchaseForm } from './Books.jsx';

const isLow = (s) => Number(s.qty) <= Number(s.min_qty);

export default function Stock() {
  const { profile, toast, settings, can } = useApp();
  const [tab, setTab] = useState('stock');
  const [items, reload] = useRows('stock_items', { order: ['name'] });
  const [orders, reloadOrders] = useRows('order_items', { order: ['created_at'] });
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [edit, setEdit] = useState(null);
  const active = items.filter((s) => s.active !== false);
  const cats = [...new Set(active.map((s) => s.category).filter(Boolean))].sort();
  const list = active.filter((s) => (cat === 'all' || (cat === 'low' ? isLow(s) : s.category === cat)) && (!q || (s.name + s.brand).toLowerCase().includes(q.toLowerCase())));
  const openOrders = orders.filter((o) => o.status !== 'received');
  const onOrder = (id) => openOrders.some((o) => o.item_id === id);
  const lowNotOrdered = active.filter((s) => isLow(s) && !onOrder(s.id));
  const value = active.reduce((t, s) => t + (Number(s.qty) || 0) * (Number(s.cost) || 0), 0);

  async function adjust(s, d) {
    const qty = Math.max(0, Number(s.qty) + d);
    await api.update('stock_items', s.id, { qty });
    await api.insert('stock_moves', { item_id: s.id, change: d, reason: d < 0 ? 'Used' : 'Adjusted', by_user: profile.id });
    reload();
    if (qty <= Number(s.min_qty) && Number(s.qty) > Number(s.min_qty)) toast(`${s.name} is now low – add it to the order list`);
  }
  async function addToOrder(s) {
    await api.insert('order_items', { item_id: s.id, name: s.name, qty: Number(s.reorder_qty) || 1, supplier: s.supplier || '', status: 'to_order', note: '' });
    reloadOrders(); toast('Added to order list');
  }
  async function addAllLow() { for (const s of lowNotOrdered) await api.insert('order_items', { item_id: s.id, name: s.name, qty: Number(s.reorder_qty) || 1, supplier: s.supplier || '', status: 'to_order', note: '' }); reloadOrders(); toast(`${lowNotOrdered.length} items added`); setTab('orders'); }

  return (
    <Page title="Stock & orders" back actions={tab === 'stock' && can('stock_manage') && <button className="btn sm gold" onClick={() => setEdit({ name: '', brand: '', category: '', unit: 'each', qty: 0, min_qty: 1, reorder_qty: 1, supplier: '', supplier_contact: '', cost: '', notes: '', active: true })}>＋ Product</button>}>
      <div className="chips mb">
        <span className={'chip' + (tab === 'stock' ? ' on' : '')} onClick={() => setTab('stock')}>📦 Stock</span>
        <span className={'chip' + (tab === 'orders' ? ' on' : '')} onClick={() => setTab('orders')}>🛒 Order list {openOrders.filter((o) => o.status === 'to_order').length > 0 && <span className="badge gold">{openOrders.filter((o) => o.status === 'to_order').length}</span>}</span>
      </div>

      {tab === 'stock' && (
        <div className="stack">
          <div className="stats">
            <div className="stat"><div className="v">{active.length}</div><div className="l">Products</div></div>
            <div className="stat" onClick={() => setCat('low')} style={{ cursor: 'pointer' }}><div className="v" style={{ color: active.filter(isLow).length ? 'var(--bad)' : '' }}>{active.filter(isLow).length}</div><div className="l">Low or out</div></div>
            <div className="stat"><div className="v gold-text">{money(value)}</div><div className="l">Stock value</div></div>
          </div>
          {lowNotOrdered.length > 0 && <div className="card goldline row"><div className="grow small"><b>{lowNotOrdered.length} low {lowNotOrdered.length === 1 ? 'item is' : 'items are'} not on the order list yet.</b></div><button className="btn sm gold" onClick={addAllLow}>Add to order list</button></div>}
          <input placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="chips">
            <span className={'chip' + (cat === 'all' ? ' on' : '')} onClick={() => setCat('all')}>All</span>
            <span className={'chip' + (cat === 'low' ? ' on' : '')} onClick={() => setCat('low')}>⚠️ Low</span>
            {cats.map((c) => <span key={c} className={'chip' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>{c}</span>)}
          </div>
          <div className="card list">
            {list.length === 0 && <Empty icon="📦">No products.</Empty>}
            {list.map((s) => (
              <div className="item" key={s.id} style={{ cursor: 'default' }}>
                <div className="grow" onClick={() => can('stock_manage') && setEdit(s)} style={{ cursor: can('stock_manage') ? 'pointer' : 'default' }}>
                  <div className="t">{s.name}</div>
                  <div className="s">{[s.brand, s.category, s.supplier].filter(Boolean).join(' · ')}</div>
                  <div className="tiny">{isLow(s) ? <span className="low">{Number(s.qty) === 0 ? 'Out of stock' : 'Low'} (min {s.min_qty})</span> : <span className="muted">min {s.min_qty} {s.unit}</span>}{onOrder(s.id) && <span className="st-done"> · on order list</span>}</div>
                </div>
                <div className="col" style={{ alignItems: 'flex-end', gap: 4 }}>
                  <div className="qty"><button onClick={() => adjust(s, -1)} aria-label="Use one">−</button><b className={isLow(s) ? 'low' : ''}>{s.qty}</b><button onClick={() => adjust(s, 1)} aria-label="Add one">＋</button></div>
                  {!onOrder(s.id) && <button className="btn sm" onClick={() => addToOrder(s)}>🛒 Order</button>}
                </div>
              </div>
            ))}
          </div>
          <div className="small muted">Tap − when you open or finish a product. Items turn red when they reach the minimum level.</div>
        </div>
      )}

      {tab === 'orders' && <Orders items={items} orders={orders} reload={() => { reload(); reloadOrders(); }} settings={settings} />}
      {edit && <EditItem s={edit} onClose={() => { setEdit(null); reload(); }} />}
    </Page>
  );
}

function Orders({ items, orders, reload, settings }) {
  const { toast } = useApp();
  const [recv, setRecv] = useState(null);
  const [name, setName] = useState('');
  const toOrder = orders.filter((o) => o.status === 'to_order');
  const ordered = orders.filter((o) => o.status === 'ordered');
  const received = orders.filter((o) => o.status === 'received').sort((a, b) => (a.received_at < b.received_at ? 1 : -1)).slice(0, 10);
  const bySupplier = toOrder.reduce((m, o) => { const k = o.supplier || 'No supplier'; (m[k] ||= []).push(o); return m; }, {});
  const contact = (sup) => items.find((i) => i.supplier === sup && i.supplier_contact)?.supplier_contact || '';
  const text = (sup, list) => `Hi! Order from ${settings.business_name}:\n` + list.map((o) => `• ${o.qty} × ${o.name}${o.note ? ' (' + o.note + ')' : ''}`).join('\n') + `\n\nThank you!\n${settings.owner_name || 'Karin'} ${settings.phone || ''}`;

  async function addManual() {
    if (!name.trim()) return;
    await api.insert('order_items', { item_id: null, name: name.trim(), qty: 1, supplier: '', status: 'to_order', note: '' });
    setName(''); reload();
  }
  async function markOrdered(list) { for (const o of list) await api.update('order_items', o.id, { status: 'ordered', ordered_at: new Date().toISOString() }); reload(); toast('Marked as ordered'); }
  // receiving opens the stock purchase form, so the supplier invoice goes into the books too
  const receive = (o) => setRecv(ordered.filter((x) => x.supplier === o.supplier));
  const setQty = async (o, qty) => { await api.update('order_items', o.id, { qty: Math.max(1, qty) }); reload(); };

  return (
    <div className="stack">
      <div className="card">
        <h2>🛒 To order</h2>
        <div className="row mb"><input placeholder="Add something else to the list…" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addManual()} /><button className="btn gold" onClick={addManual}>Add</button></div>
        {toOrder.length === 0 && <div className="muted small">Nothing to order. Low items can be added from the Stock tab.</div>}
        {Object.entries(bySupplier).map(([sup, list]) => {
          const c = contact(sup);
          const isMail = c.includes('@');
          return (
            <div key={sup} className="card mt" style={{ background: 'var(--card2)' }}>
              <div className="row between wrap"><b>{sup}</b><span className="tiny muted">{c}</span></div>
              <div className="list">
                {list.map((o) => (
                  <div className="item" key={o.id} style={{ cursor: 'default' }}>
                    <div className="grow"><div className="t">{o.name}</div>{o.note && <div className="s">{o.note}</div>}</div>
                    <div className="qty"><button onClick={() => setQty(o, Number(o.qty) - 1)}>−</button><b>{o.qty}</b><button onClick={() => setQty(o, Number(o.qty) + 1)}>＋</button></div>
                    <button className="btn sm danger" onClick={async () => { await api.remove('order_items', o.id); reload(); }} aria-label="Remove">✕</button>
                  </div>
                ))}
              </div>
              <div className="row wrap mt">
                {c && !isMail && <a className="btn sm teal" href={waLink(c, text(sup, list))} target="_blank" rel="noreferrer">Send on WhatsApp</a>}
                {c && isMail && <a className="btn sm teal" href={`mailto:${c}?subject=${encodeURIComponent('Order – ' + settings.business_name)}&body=${encodeURIComponent(text(sup, list))}`}>Send by email</a>}
                <button className="btn sm" onClick={async () => { try { await navigator.clipboard.writeText(text(sup, list)); toast('Order copied'); } catch { toast('Could not copy'); } }}>Copy</button>
                <button className="btn sm gold" onClick={() => markOrdered(list)}>Mark ordered</button>
              </div>
            </div>
          );
        })}
        {toOrder.length > 0 && <button className="btn sm mt" onClick={async () => toast(await saveFile(new Blob([Object.entries(bySupplier).map(([s, l]) => text(s, l)).join('\n\n----\n\n')], { type: 'text/plain' }), 'Nelipot Nails order list.txt'))}>⬇ Download whole list</button>}
      </div>

      <div className="card">
        <h2>🚚 Ordered – waiting to arrive</h2>
        {ordered.length === 0 ? <div className="muted small">Nothing on its way.</div> : (
          <div className="list">{ordered.map((o) => (
            <div className="item" key={o.id} style={{ cursor: 'default' }}>
              <div className="grow"><div className="t">{o.qty} × {o.name}</div><div className="s">{o.supplier} · ordered {fmtDate(o.ordered_at)}</div></div>
              <button className="btn sm gold" onClick={() => receive(o)}>Received</button>
            </div>
          ))}</div>
        )}
      </div>
      {recv && <PurchaseForm preset={recv} onClose={() => { setRecv(null); reload(); }} />}
      {received.length > 0 && (
        <div className="card"><h2>Recently received</h2>
          <div className="list">{received.map((o) => <div className="item" key={o.id} style={{ cursor: 'default' }}><div className="grow small">{o.qty} × {o.name}</div><span className="tiny muted">{fmtDate(o.received_at)}</span></div>)}</div>
        </div>
      )}
    </div>
  );
}

function EditItem({ s, onClose }) {
  const { toast, ask } = useApp();
  const [moves] = useRows('stock_moves', { eq: { item_id: s.id || '00000000-0000-0000-0000-000000000000' }, order: ['created_at', 'desc'], limit: 8 }, [s.id]);
  const [f, setF] = useState({ ...s, cost: s.cost ?? '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save() {
    if (!f.name.trim()) return toast('Name is required');
    const row = { name: f.name.trim(), brand: f.brand, category: f.category, unit: f.unit, qty: Number(f.qty) || 0, min_qty: Number(f.min_qty) || 0, reorder_qty: Number(f.reorder_qty) || 1, supplier: f.supplier, supplier_contact: f.supplier_contact, cost: f.cost === '' ? null : Number(f.cost), sell_price: f.sell_price === '' || f.sell_price == null ? null : Number(f.sell_price), retail: !!f.retail, notes: f.notes, active: true };
    if (s.id) await api.update('stock_items', s.id, row); else await api.insert('stock_items', row);
    toast('Saved'); onClose();
  }
  return (
    <Modal title={s.id ? 'Edit product' : 'New product'} onClose={onClose}>
      <div className="col">
        <Field label="Product name"><input value={f.name} onChange={set('name')} /></Field>
        <div className="form-grid">
          <Field label="Brand"><input value={f.brand} onChange={set('brand')} /></Field>
          <Field label="Category"><input value={f.category} onChange={set('category')} placeholder="e.g. Gels, Consumables" /></Field>
          <Field label="Unit"><input value={f.unit} onChange={set('unit')} placeholder="pot, bottle, box…" /></Field>
          <Field label="In stock"><input type="number" value={f.qty} onChange={set('qty')} /></Field>
          <Field label="Minimum level" hint="Warn me at or below this"><input type="number" value={f.min_qty} onChange={set('min_qty')} /></Field>
          <Field label="Usual order quantity"><input type="number" value={f.reorder_qty} onChange={set('reorder_qty')} /></Field>
          <Field label="Supplier"><input value={f.supplier} onChange={set('supplier')} /></Field>
          <Field label="Supplier WhatsApp or email"><input value={f.supplier_contact} onChange={set('supplier_contact')} /></Field>
          <Field label="Cost price (R)"><input type="number" value={f.cost} onChange={set('cost')} /></Field>
          <Field label="Selling price (R, if sold to clients)"><input type="number" value={f.sell_price ?? ''} onChange={set('sell_price')} /></Field>
        </div>
        <label className="check"><input type="checkbox" checked={!!f.retail} onChange={(e) => setF({ ...f, retail: e.target.checked })} />Sold to clients (shows at the till)</label>
        <Field label="Notes"><input value={f.notes} onChange={set('notes')} /></Field>
        <div className="row"><button className="btn gold grow" onClick={save}>Save</button>{s.id && <button className="btn danger" onClick={async () => { if (await ask('Remove this product?', { ok: 'Remove', danger: true })) { await api.update('stock_items', s.id, { active: false }); onClose(); } }}>Remove</button>}</div>
        {moves.length > 0 && <div className="small muted">Recent: {moves.map((m) => `${m.change > 0 ? '+' : ''}${m.change} ${m.reason} (${fmtDate(m.created_at)})`).join(' · ')}</div>}
      </div>
    </Modal>
  );
}
