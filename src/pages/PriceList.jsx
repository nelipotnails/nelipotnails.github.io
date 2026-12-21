import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/backend/index.js';
import { useApp, useRows } from '../lib/app.jsx';
import { priceLabel } from '../lib/util.js';
import { Empty, Field, Modal, Page, Toggle } from '../components/ui.jsx';

export function groupByCategory(services) {
  const g = new Map();
  services.forEach((s) => { const k = s.category || 'Other'; if (!g.has(k)) g.set(k, []); g.get(k).push(s); });
  return [...g.entries()];
}

export default function PriceList() {
  const { can, settings, saveSettings, toast, ask, isStaff } = useApp();
  const isOwner = can('content_edit');
  const nav = useNavigate();
  const [services, reload] = useRows('services', { order: ['sort'] });
  const [team] = useRows('team');
  const [edit, setEdit] = useState(null);
  const [head, setHead] = useState(false);
  const list = services.filter((s) => isOwner || s.active);

  if (!settings.price_list_visible && !isOwner) {
    return <Page title="Price list" back><Empty icon="💬">Karin has hidden the price list for now. Ask her for a quote in <a onClick={() => nav('/chat')} style={{ cursor: 'pointer' }}>Ask Karin</a>.</Empty></Page>;
  }

  async function move(s, dir) {
    const i = services.findIndex((x) => x.id === s.id), j = i + dir;
    if (j < 0 || j >= services.length) return;
    await api.update('services', s.id, { sort: services[j].sort });
    await api.update('services', services[j].id, { sort: s.sort });
    reload();
  }

  async function renameCategory(cat, items) {
    const name = (await ask(`Rename the heading “${cat}” for all ${items.length} item${items.length > 1 ? 's' : ''}`, { input: true, value: cat, ok: 'Rename' }))?.trim();
    if (!name || name === cat) return;
    for (const it of items) await api.update('services', it.id, { category: name });
    toast('Heading renamed'); reload();
  }
  const teamName = (id) => (team.find((t) => t.id === id)?.full_name || '').split(' ')[0] || '?';

  return (
    <Page title={settings.price_list_title || 'Price list'} back>
      {isOwner && (
        <div className="card goldline mb col">
          <div className="row between wrap">
            <Toggle checked={settings.price_list_visible} onChange={async (v) => { await saveSettings({ price_list_visible: v }); toast(v ? 'Price list is now visible to clients' : 'Price list hidden from clients'); }} label={settings.price_list_visible ? 'Visible to clients' : 'Hidden from clients'} />
            <div className="row gap-s"><button className="btn sm" onClick={() => setHead(true)}>Title & footer</button><button className="btn sm gold" onClick={() => setEdit({ category: list.at(-1)?.category || '', department: list.at(-1)?.department || 'Nails', name: '', price_from: '', price_to: '', price_text: '', note: '', duration_min: 60, is_addon: false, mobile: false, active: true, description: '', staff_ids: [], cleanup_min: 0, deposit: '', online_booking: true })}>＋ Add item</button></div>
          </div>
          <div className="tiny muted">When hidden, clients can still book – they just don’t see prices.</div>
        </div>
      )}
      <div className="card" style={{ backgroundImage: 'radial-gradient(500px 300px at 50% 30%, rgba(60,201,187,.08), transparent)' }}>
        {groupByCategory(list).map(([cat, items]) => (
          <div key={cat} className="mb">
            <div className="row between"><h3 className="cat-title">{cat}</h3>{isOwner && <button className="btn sm" onClick={() => renameCategory(cat, items)} aria-label={'Rename category ' + cat}>✏️ Rename</button>}</div>
            {items.map((s) => (
              <div className="price-row" key={s.id} onClick={() => isOwner && setEdit(s)} style={{ cursor: isOwner ? 'pointer' : 'default', opacity: s.active ? 1 : 0.45 }}>
                <div className="grow">
                  <div>{s.name}{s.is_addon && <span className="tiny muted"> · add-on</span>}{!s.active && <span className="tiny st-bad"> · hidden</span>}</div>
                  {s.note && <div className="small muted"><i>({s.note})</i></div>}
                  {s.description && <div className="small muted">{s.description}</div>}
                  {(s.online_booking === false || Number(s.deposit) > 0) && <div className="tiny" style={{ color: 'var(--teal)' }}>{s.online_booking === false ? 'Ask Karin to book' : ''}{s.online_booking === false && Number(s.deposit) > 0 ? ' · ' : ''}{Number(s.deposit) > 0 ? `R${Number(s.deposit)} deposit` : ''}</div>}
                  {isOwner && <div className="tiny muted">{s.duration_min} min{Number(s.cleanup_min) > 0 ? ` + ${s.cleanup_min} min clean-up` : ''}{(s.staff_ids || []).length ? ` · ${(s.staff_ids || []).map((id) => teamName(id)).join(', ')}` : ''}</div>}
                </div>
                <div className="p">{priceLabel(s)}</div>
                {isOwner && <div className="col gap-s" onClick={(e) => e.stopPropagation()}><button className="btn sm" onClick={() => move(s, -1)}>▲</button><button className="btn sm" onClick={() => move(s, 1)}>▼</button></div>}
              </div>
            ))}
          </div>
        ))}
        {settings.price_list_footer && <p className="center small muted">{settings.price_list_footer}</p>}
        <div className="center"><button className="btn gold" onClick={() => nav(isStaff ? '/bookings' : '/book')}>{isStaff ? 'Go to bookings' : 'Book an appointment'}</button></div>
      </div>
      {edit && <EditService s={edit} count={services.length} onClose={() => { setEdit(null); reload(); }} />}
      {head && <HeadEdit onClose={() => setHead(false)} />}
    </Page>
  );
}

function EditService({ s, count, onClose }) {
  const { toast, ask, settings } = useApp();
  const [f, setF] = useState({ ...s, price_from: s.price_from ?? '', price_to: s.price_to ?? '', deposit: s.deposit ?? '', cleanup_min: s.cleanup_min ?? 0, staff_ids: s.staff_ids || [], description: s.description || '', online_booking: s.online_booking !== false });
  const [team] = useRows('team');
  const inDept = team.filter((t) => t.active !== false && (t.role === 'owner' || (t.departments || []).includes(f.department || 'Nails')));
  const toggleStaff = (id) => setF({ ...f, staff_ids: f.staff_ids.includes(id) ? f.staff_ids.filter((x) => x !== id) : [...f.staff_ids, id] });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  async function save() {
    if (!f.name.trim()) return toast('Please enter a name');
    const row = { category: f.category, department: f.department || 'Nails', mobile: !!f.mobile, name: f.name.trim(), price_from: f.price_from === '' ? null : Number(f.price_from), price_to: f.price_to === '' ? null : Number(f.price_to), price_text: f.price_text, note: f.note, duration_min: Number(f.duration_min) || 30, is_addon: !!f.is_addon, active: !!f.active,
      description: (f.description || '').trim(), staff_ids: f.staff_ids || [], cleanup_min: Math.min(240, Math.max(0, Number(f.cleanup_min) || 0)), deposit: f.deposit === '' || f.deposit == null ? null : Math.max(0, Number(f.deposit)), online_booking: f.online_booking !== false };
    if (s.id) await api.update('services', s.id, row); else await api.insert('services', { ...row, sort: count + 1 });
    toast('Price list updated'); onClose();
  }
  async function del() { if (await ask('Remove this item from the price list?', { ok: 'Remove', danger: true })) { await api.remove('services', s.id); onClose(); } }
  return (
    <Modal title={s.id ? 'Edit price' : 'New price list item'} onClose={onClose}>
      <div className="col">
        <div className="form-grid">
          <Field label="Department"><select value={f.department || 'Nails'} onChange={set('department')}>{(settings.departments || ['Nails']).map((d) => <option key={d}>{d}</option>)}</select></Field>
          <Field label="Category (heading)"><input value={f.category} onChange={set('category')} /></Field>
        </div>
        <Field label="Service name"><input value={f.name} onChange={set('name')} /></Field>
        <div className="form-grid">
          <Field label="Price from (R)"><input type="number" value={f.price_from} onChange={set('price_from')} /></Field>
          <Field label="Price to (R, if a range)"><input type="number" value={f.price_to} onChange={set('price_to')} /></Field>
        </div>
        <Field label="Show price as (optional)" hint="Overrides the numbers, e.g. “POA” or “R20 – R40 extra”"><input value={f.price_text} onChange={set('price_text')} /></Field>
        <Field label="Note"><input value={f.note} onChange={set('note')} placeholder="e.g. Depending on length" /></Field>
        <Field label="Description (optional)" hint="Shown under the service on the price list and when booking"><textarea value={f.description} onChange={set('description')} placeholder="e.g. Includes cuticle care, shaping and a hand massage" /></Field>
        <div className="form-grid">
          <Field label="Time needed (minutes)"><input type="number" value={f.duration_min} onChange={set('duration_min')} /></Field>
          <Field label="Clean-up after (minutes)" hint="Kept free in the calendar after this service"><input type="number" min="0" max="240" value={f.cleanup_min} onChange={set('cleanup_min')} /></Field>
        </div>
        <Field label="Deposit to secure the booking (R, optional)" hint="Shown to the client when they book"><input type="number" min="0" value={f.deposit} onChange={set('deposit')} /></Field>
        <Field label="Who does this service" hint={f.staff_ids.length ? 'Only the ticked people can be booked for it.' : 'Nobody ticked = anyone in this department.'}>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {inDept.map((t) => <span key={t.id} className={'chip' + (f.staff_ids.includes(t.id) ? ' on' : '')} onClick={() => toggleStaff(t.id)}>{f.staff_ids.includes(t.id) ? '✓ ' : ''}{t.full_name}</span>)}
            {inDept.length === 0 && <span className="small muted">No team members in {f.department || 'Nails'} yet.</span>}
          </div>
        </Field>
        <label className="check"><input type="checkbox" checked={!!f.is_addon} onChange={set('is_addon')} />Add-on (booked together with a main service)</label>
        <label className="check"><input type="checkbox" checked={!!f.mobile} onChange={set('mobile')} />Can also be done at the client’s place (on-location, travel fee added)</label>
        <label className="check"><input type="checkbox" checked={f.online_booking !== false} onChange={set('online_booking')} />Clients can book this online (untick = “Ask Karin to book”)</label>
        <label className="check"><input type="checkbox" checked={!!f.active} onChange={set('active')} />Show on price list and in bookings</label>
        <div className="row"><button className="btn gold grow" onClick={save}>Save</button>{s.id && <button className="btn danger" onClick={del}>Delete</button>}</div>
      </div>
    </Modal>
  );
}

function HeadEdit({ onClose }) {
  const { settings, saveSettings, toast } = useApp();
  const [t, setT] = useState(settings.price_list_title || '');
  const [ft, setFt] = useState(settings.price_list_footer || '');
  return (
    <Modal title="Price list title & footer" onClose={onClose}>
      <div className="col">
        <Field label="Title"><input value={t} onChange={(e) => setT(e.target.value)} placeholder="e.g. Price list 2027" /></Field>
        <Field label="Footer"><textarea value={ft} onChange={(e) => setFt(e.target.value)} /></Field>
        <button className="btn gold" onClick={async () => { await saveSettings({ price_list_title: t, price_list_footer: ft }); toast('Saved'); onClose(); }}>Save</button>
      </div>
    </Modal>
  );
}
