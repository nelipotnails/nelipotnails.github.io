import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/backend/index.js';
import { useApp, useRows, useUrl } from '../../lib/app.jsx';
import { notifyClient } from '../../lib/notify.js';
import { createDocument, downloadDocument, travelFee } from '../../lib/money.js';
import { fmtDate, fmtDateTime, fmtTime, hm, money, NONE, STATUS, waLink, ymd } from '../../lib/util.js';
import { Empty, Field, Modal, Page, Status } from '../../components/ui.jsx';
import Checkout from '../../components/Checkout.jsx';
import Reminders from './Reminders.jsx';
import { staffFor } from '../customer/Book.jsx';

const GSTATUS = { requested: { label: 'New request', cls: 'st-wait' }, planned: { label: 'Quoted', cls: 'st-wait' }, confirmed: { label: 'Confirmed', cls: 'st-ok' }, declined: { label: 'Declined', cls: 'st-bad' }, cancelled: { label: 'Cancelled', cls: 'st-bad' }, completed: { label: 'Completed', cls: 'st-done' } };

export default function Bookings() {
  const { can, profile } = useApp();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') || 'requests');
  useEffect(() => { if (params.get('tab')) setTab(params.get('tab')); }, [params]);
  const [appts] = useRows('appointments', { order: ['start_at'] });
  const [clients] = useRows('clients', { order: ['full_name'] });
  const [staff] = useRows('profiles', { in: { role: ['owner', 'staff'] } });
  const [groups] = useRows('group_bookings', { order: ['event_date'] });
  const [waits] = useRows('waitlist', { order: ['date'] });
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(null);
  const [group, setGroup] = useState(null);
  const all = can('calendar_all');
  const cName = (id) => clients.find((c) => c.id === id)?.full_name || 'Client';
  const sName = (id) => staff.find((s) => s.id === id)?.full_name || '';
  const sColor = (id) => staff.find((s) => s.id === id)?.color || 'var(--teal)';
  const mine = (a) => all || a.staff_id === profile.id;
  const requests = appts.filter((a) => a.status === 'requested' && mine(a));
  const now = new Date().toISOString();
  const openGroups = groups.filter((g) => ['requested', 'planned'].includes(g.status));
  const waiting = waits.filter((w) => w.status !== 'removed' && w.date >= ymd(new Date()));

  const Row = ({ a }) => (
    <div className="item" onClick={() => setOpen(a.id)}>
      <div style={{ width: 4, alignSelf: 'stretch', borderRadius: 4, background: sColor(a.staff_id) }} />
      <div style={{ width: 54 }}><b>{fmtTime(a.start_at)}</b><div className="tiny muted">{fmtTime(a.end_at)}</div></div>
      <div className="grow"><div className="t">{cName(a.client_id)}{a.person_name ? ` – ${a.person_name}` : ''}</div><div className="s">{a.service_names}{staff.length > 1 ? ' · ' + sName(a.staff_id) : ''}{a.location === 'client' ? ' · 🚗 on location' : ''}</div></div>
      <Status s={a.status} map={STATUS} />
    </div>
  );

  return (
    <Page title="Bookings" actions={<div className="row gap-s"><button className="btn sm" onClick={() => nav('/calendar')}>🗓 Calendar</button>{(can('bookings_manage') || true) && <button className="btn sm gold" onClick={() => setAdding({})}>＋ New</button>}</div>}>
      <div className="chips mb">
        <span className={'chip' + (tab === 'requests' ? ' on' : '')} onClick={() => setTab('requests')}>Requests {requests.length > 0 && <span className="badge gold">{requests.length}</span>}</span>
        <span className={'chip' + (tab === 'upcoming' ? ' on' : '')} onClick={() => setTab('upcoming')}>Upcoming</span>
        {can('waitlist') && <span className={'chip' + (tab === 'groups' ? ' on' : '')} onClick={() => setTab('groups')}>👰 Groups {openGroups.length > 0 && <span className="badge gold">{openGroups.length}</span>}</span>}
        <span className={'chip' + (tab === 'reminders' ? ' on' : '')} onClick={() => setTab('reminders')}>🔔 Reminders</span>
        {can('waitlist') && <span className={'chip' + (tab === 'waitlist' ? ' on' : '')} onClick={() => setTab('waitlist')}>⏳ Waiting list {waiting.length > 0 && <span className="badge gold">{waiting.length}</span>}</span>}
      </div>

      {tab === 'requests' && (requests.length === 0 ? <Empty icon="✅">No booking requests waiting.</Empty> : (
        <div className="col">
          {requests.map((a) => (
            <div key={a.id} className="card glow" onClick={() => setOpen(a.id)} style={{ cursor: 'pointer' }}>
              <div className="row between"><b>{cName(a.client_id)}</b><Status s={a.status} map={STATUS} /></div>
              <div>{fmtDateTime(a.start_at)} <span className="muted small">({Math.round((new Date(a.end_at) - new Date(a.start_at)) / 60000)} min)</span></div>
              <div className="small muted">{a.service_names} · with {sName(a.staff_id)}{a.location === 'client' ? ` · 🚗 ${a.address} (${a.distance_km} km)` : ''}</div>
              {a.customer_note && <div className="small mt" style={{ marginTop: 6 }}>“{a.customer_note}”</div>}
              {!can('bookings_confirm') && <div className="tiny st-wait mt">Waiting for Karin to confirm</div>}
            </div>
          ))}
        </div>
      ))}

      {tab === 'upcoming' && (
        <div className="card list">
          {appts.filter((a) => a.end_at > now && ['confirmed', 'requested'].includes(a.status) && mine(a)).map((a, i, arr) => (
            <div key={a.id}>{(i === 0 || ymd(new Date(arr[i - 1].start_at)) !== ymd(new Date(a.start_at))) && <div className="tiny muted" style={{ paddingTop: 10 }}>{fmtDate(a.start_at)}</div>}<Row a={a} /></div>
          ))}
        </div>
      )}

      {tab === 'reminders' && <Reminders />}

      {tab === 'groups' && (
        <div className="col">
          {groups.length === 0 && <Empty icon="👰">No group or bridal bookings yet.</Empty>}
          {groups.map((g) => (
            <div key={g.id} className="card" onClick={() => setGroup(g)} style={{ cursor: 'pointer' }}>
              <div className="row between"><b>{g.event_type} · {cName(g.client_id)}</b><Status s={g.status} map={GSTATUS} /></div>
              <div className="small">{fmtDate(g.event_date + 'T12:00')} · ready by {g.ready_by} · {g.people.length} people · {g.location === 'client' ? `🚗 ${g.address} (${g.distance_km} km)` : 'at the salon'}</div>
              {g.notes && <div className="small muted">“{g.notes}”</div>}
              {Number(g.quote_total) > 0 && <div className="small">Quote: <b>{money(g.quote_total)}</b></div>}
            </div>
          ))}
        </div>
      )}

      {tab === 'waitlist' && (
        <div className="card list">
          {waiting.length === 0 && <Empty icon="⏳">Nobody is waiting.</Empty>}
          {waiting.map((w) => {
            const c = clients.find((x) => x.id === w.client_id);
            return (
              <div key={w.id} className="item" style={{ cursor: 'default' }}>
                <div className="grow"><div className="t">{c?.full_name} <span className="tiny muted">{w.status === 'notified' ? '· told a spot opened' : ''}</span></div><div className="s">{fmtDate(w.date + 'T12:00')} · {w.service_names}{w.staff_id ? ' · ' + sName(w.staff_id) : ''}{w.note ? ' · ' + w.note : ''}</div></div>
                {c?.phone && <a className="btn sm" href={waLink(c.phone, `Hi ${c.full_name.split(' ')[0]}! A spot opened on ${fmtDate(w.date + 'T12:00')} – would you like it?`)} target="_blank" rel="noreferrer">WhatsApp</a>}
                <button className="btn sm gold" onClick={() => setAdding({ client: w.client_id, date: w.date, services: w.service_ids, staff: w.staff_id, waitId: w.id })}>Book</button>
                <button className="btn sm danger" onClick={async () => { await api.update('waitlist', w.id, { status: 'removed' }); }}>✕</button>
              </div>
            );
          })}
        </div>
      )}

      {open && <ApptModal id={open} clients={clients} staff={staff} onClose={() => setOpen(null)} />}
      {adding && <NewBooking clients={clients} staff={staff} preset={adding} onClose={() => setAdding(null)} />}
      {group && <GroupPlanner g={group} clients={clients} staff={staff} appts={appts} onClose={() => setGroup(null)} />}
    </Page>
  );
}

export function ApptModal({ id, clients, staff, onClose }) {
  const { can, settings, profile, toast, ask } = useApp();
  const nav = useNavigate();
  const [rows] = useRows('appointments', { eq: { id } }, [id]);
  const [pays] = useRows('payments', { eq: { appointment_id: id } }, [id]);
  const [docs] = useRows('documents', { eq: { appointment_id: id } }, [id]);
  const a = rows[0];
  const ref = useUrl(a?.design_ref_path);
  const [mode, setMode] = useState(null);
  const [note, setNote] = useState('');
  if (!a) return null;
  const c = clients.find((x) => x.id === a.client_id) || {};
  const first = (c.full_name || '').split(' ')[0];
  const paid = pays.filter((p) => ['payment', 'deposit'].includes(p.kind)).reduce((s, p) => s + Number(p.amount), 0);
  const tips = pays.filter((p) => p.kind === 'tip').reduce((s, p) => s + Number(p.amount), 0);
  const when = `${fmtDate(a.start_at)} at ${fmtTime(a.start_at)}`;
  const mineOrManage = can('bookings_manage') || a.staff_id === profile.id;

  async function setStatus(status, extra = {}, msg) {
    await api.update('appointments', a.id, { status, ...extra });
    if (msg) await notifyClient(a.client_id, msg.t, msg.b, '/my-bookings');
    toast(STATUS[status].label); setMode(null);
  }
  const confirmIt = () => setStatus('confirmed', { owner_note: note }, { t: 'Booking confirmed 💅', b: `See you on ${when}!${note ? ' ' + note : ''}` });
  const decline = () => setStatus('declined', { owner_note: note }, { t: 'Booking not available', b: `We could not take ${when}. ${note}` });

  return (
    <Modal title={(c.full_name || 'Appointment') + (a.person_name ? ` – ${a.person_name}` : '')} onClose={onClose}>
      <div className="col">
        <div className="row between"><b>{fmtDateTime(a.start_at)} – {fmtTime(a.end_at)}</b><Status s={a.status} map={STATUS} /></div>
        <div>{a.service_names}</div>
        <div className="small muted">With {staff.find((s) => s.id === a.staff_id)?.full_name} · Quoted {money(a.price)}{a.travel_fee ? ` (incl. ${money(a.travel_fee)} travel)` : ''}</div>
        {a.location === 'client' && <div className="small">🚗 On location: {a.address} ({a.distance_km} km)</div>}
        {c.allergies && <div className="small st-bad">⚠️ Allergies: {c.allergies}</div>}
        {a.customer_note && <div className="card small">💬 {a.customer_note}</div>}
        {ref && <img src={ref} alt="Look the client wants" style={{ maxHeight: 220, objectFit: 'contain', borderRadius: 10, background: '#000' }} />}
        {a.owner_note && <div className="small muted">Note to client: {a.owner_note}</div>}
        {pays.length > 0 && (can('till') || can('books_view')) && <div className="small">Paid {money(paid)}{tips ? ` + tip ${money(tips)}` : ''}{a.status === 'completed' && Number(a.price) > paid ? <span className="st-bad"> · balance {money(a.price - paid)}</span> : ''} <span className="muted">({pays.map((p) => `${p.kind} ${money(p.amount)} ${p.method}`).join(', ')})</span></div>}
        {docs.length > 0 && <div className="row wrap">{docs.map((d) => <button key={d.id} className="btn sm" onClick={async () => toast(await downloadDocument(d, { client: c, settings }))}>📄 {d.number}</button>)}</div>}

        <div className="row wrap">
          {can('clients_view') && <button className="btn sm" onClick={() => { onClose(); nav('/clients/' + c.id); }}>Client card</button>}
          {c.phone && <a className="btn sm" href={waLink(c.phone, `Hi ${first}! `)} target="_blank" rel="noreferrer">WhatsApp</a>}
          {c.phone && <a className="btn sm" href={'tel:' + c.phone.replace(/\s/g, '')}>Call</a>}
        </div>

        {a.status === 'requested' && (can('bookings_confirm') ? (
          <div className="card goldline col">
            <Field label="Message to client (optional)"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please bring your colour" /></Field>
            <div className="row"><button className="btn gold grow" onClick={confirmIt}>✓ Confirm</button><button className="btn danger" onClick={decline}>Decline</button></div>
            <button className="btn sm" onClick={() => setMode('move')}>Suggest another time</button>
            {c.phone && <a className="small" href={waLink(c.phone, `Hi ${first}! Your Nelipot Nails and Beauty booking on ${when} is confirmed 💅 ${note}`)} target="_blank" rel="noreferrer">Also send the confirmation on WhatsApp</a>}
          </div>
        ) : <div className="small st-wait">Waiting for Karin (or someone allowed) to confirm.</div>)}

        {['confirmed', 'requested'].includes(a.status) && mineOrManage && (
          <div className="row wrap">
            {a.status === 'confirmed' && can('till') && <button className="btn teal" onClick={() => setMode('pay')}>Complete & take payment</button>}
            {a.status === 'confirmed' && can('till') && <button className="btn sm" onClick={() => setMode('deposit')}>Record deposit</button>}
            <button className="btn sm" onClick={() => setMode('move')}>Move</button>
            {a.status === 'confirmed' && <button className="btn sm" onClick={() => setStatus('no_show')}>No-show</button>}
            <button className="btn sm danger" onClick={async () => (await ask('Cancel this booking?', { ok: 'Cancel booking', cancel: 'Keep it', danger: true })) && setStatus('cancelled', {}, { t: 'Booking cancelled', b: `Your booking on ${when} was cancelled. Please contact us to rebook.` })}>Cancel</button>
          </div>
        )}
        {a.status === 'completed' && <div className="row wrap">{can('till') && Number(a.price) > paid && <button className="btn sm" onClick={() => setMode('pay')}>Take balance</button>}{can('gallery_upload') && <button className="btn sm" onClick={() => { onClose(); nav(`/gallery?upload=1&client=${c.id}`); }}>Upload photos</button>}</div>}
      </div>
      {mode === 'pay' && <Checkout appointment={a} client={c} onClose={() => setMode(null)} />}
      {mode === 'deposit' && <Deposit a={a} client={c} onClose={() => setMode(null)} />}
      {mode === 'move' && <Move a={a} onClose={() => setMode(null)} />}
    </Modal>
  );
}

function Deposit({ a, client, onClose }) {
  const { profile, settings, toast } = useApp();
  const [amount, setAmount] = useState(100);
  const [method, setMethod] = useState('EFT');
  async function save() {
    await api.insert('payments', { appointment_id: a.id, client_id: a.client_id, amount: Number(amount), method, kind: 'deposit', recorded_by: profile.id });
    const d = await createDocument({ type: 'receipt', client, lines: [{ text: `Deposit – ${a.service_names} on ${fmtDate(a.start_at)}`, qty: 1, price: Number(amount) }], appointment_id: a.id, note: `Paid by ${method}`, settings, profile });
    toast(`Deposit recorded · receipt ${d.number}`); onClose();
  }
  return (
    <Modal title="Record deposit" onClose={onClose}>
      <div className="col">
        <Field label="Deposit (R)"><input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <div className="chips">{['EFT', 'Cash', 'Card', 'SnapScan / Zapper'].map((m) => <span key={m} className={'chip' + (method === m ? ' on' : '')} onClick={() => setMethod(m)}>{m}</span>)}</div>
        <button className="btn gold" onClick={save}>Save deposit + receipt</button>
      </div>
    </Modal>
  );
}

function Move({ a, onClose }) {
  const { toast, can } = useApp();
  const s = new Date(a.start_at);
  const [date, setDate] = useState(ymd(s));
  const [time, setTime] = useState(hm(s));
  async function save() {
    const start = new Date(`${date}T${time}`);
    const dur = new Date(a.end_at) - new Date(a.start_at);
    const patch = { start_at: start.toISOString(), end_at: new Date(start.getTime() + dur).toISOString() };
    if (can('bookings_confirm') && a.status === 'requested') patch.status = 'confirmed';
    await api.update('appointments', a.id, patch);
    await notifyClient(a.client_id, 'Booking moved', `Your appointment is now on ${fmtDateTime(patch.start_at)}.`, '/my-bookings');
    toast('Booking moved'); onClose();
  }
  return (
    <Modal title="Move booking" onClose={onClose}>
      <div className="col">
        <div className="form-grid"><Field label="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field><Field label="Time"><input type="time" value={time} step="900" onChange={(e) => setTime(e.target.value)} /></Field></div>
        <div className="small muted">The client gets a notification with the new time.</div>
        <button className="btn gold" onClick={save}>Save new time</button>
      </div>
    </Modal>
  );
}

export function NewBooking({ clients, staff, preset = {}, onClose }) {
  const { can, profile, settings, toast } = useApp();
  const [services] = useRows('services', { eq: { active: true }, order: ['sort'] });
  const [appts] = useRows('appointments');
  const [clientId, setClientId] = useState(preset.client || '');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [picked, setPicked] = useState(preset.services || []);
  const chosen = services.filter((s) => picked.includes(s.id));
  const able = chosen.length ? staffFor(staff, chosen) : staff.filter((s) => s.role === 'owner' || (s.departments || []).length);
  const [tech, setTech] = useState(preset.staff || (can('bookings_manage') ? '' : profile.id));
  const [date, setDate] = useState(preset.date || ymd(new Date()));
  const [time, setTime] = useState(preset.time || '09:00');
  const [where, setWhere] = useState('salon');
  const [address, setAddress] = useState('');
  const [km, setKm] = useState('');
  const [note, setNote] = useState('');
  const staffId = tech || able[0]?.id;
  const fee = where === 'client' ? travelFee(settings, km) : 0;
  const dur = (chosen.reduce((s, x) => s + (x.duration_min || 30) + (Number(x.cleanup_min) || 0), 0) || 60) + (where === 'client' ? Number(settings.travel_buffer_min || 30) : 0);
  const start = new Date(`${date}T${time}`); const end = new Date(start.getTime() + dur * 60000);
  const clash = appts.find((x) => x.staff_id === staffId && ['confirmed', 'requested'].includes(x.status) && new Date(x.start_at) < end && new Date(x.end_at) > start);

  async function save() {
    let cid = clientId;
    if (cid === 'new') {
      if (!newName.trim()) return toast('Enter the new client’s name');
      cid = (await api.insert('clients', { full_name: newName.trim(), phone: newPhone, email: '', address: '', allergies: '', preferences: '', popia_consent: false, marketing_opt_in: false })).id;
    }
    if (!cid || !chosen.length || !staffId) return toast('Choose a client, a service and who will do it');
    const confirmNow = can('bookings_confirm');
    await api.insert('appointments', { client_id: cid, staff_id: staffId, service_ids: picked, service_names: chosen.map((s) => s.name).join(', '), start_at: start.toISOString(), end_at: end.toISOString(), status: confirmNow ? 'confirmed' : 'requested', customer_note: '', owner_note: note, price: chosen.reduce((s, x) => s + (Number(x.price_from) || 0), 0) + fee, location: where, address: where === 'client' ? address : '', distance_km: Number(km) || 0, travel_fee: fee, group_id: null, person_name: '', reviewed: false });
    if (preset.waitId) await api.update('waitlist', preset.waitId, { status: 'booked' });
    if (confirmNow) await notifyClient(cid, 'Booking confirmed 💅', `See you on ${fmtDateTime(start.toISOString())}!`, '/my-bookings');
    toast(confirmNow ? 'Booking added' : 'Booking added – waiting for confirmation'); onClose();
  }
  return (
    <Modal title="New booking" onClose={onClose}>
      <div className="col">
        <Field label="Client"><select value={clientId} onChange={(e) => setClientId(e.target.value)}><option value="">— choose —</option>{can('clients_edit') && <option value="new">＋ New client…</option>}{clients.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select></Field>
        {clientId === 'new' && <div className="form-grid"><Field label="Name"><input value={newName} onChange={(e) => setNewName(e.target.value)} /></Field><Field label="Cell"><input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} /></Field></div>}
        <Field label="Services"><div className="chips" style={{ flexWrap: 'wrap' }}>{services.map((s) => <span key={s.id} className={'chip' + (picked.includes(s.id) ? ' on' : '')} onClick={() => setPicked(picked.includes(s.id) ? picked.filter((x) => x !== s.id) : [...picked, s.id])}>{s.name}</span>)}</div></Field>
        <div className="form-grid">
          <Field label="Who"><select value={staffId || ''} onChange={(e) => setTech(e.target.value)} disabled={!can('bookings_manage')}>{able.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select></Field>
          <Field label="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Time"><input type="time" value={time} step="900" onChange={(e) => setTime(e.target.value)} /></Field>
          <Field label="Where"><select value={where} onChange={(e) => setWhere(e.target.value)}><option value="salon">At the salon</option><option value="client">At the client (on location)</option></select></Field>
        </div>
        {where === 'client' && <div className="form-grid"><Field label="Address"><input value={address} onChange={(e) => setAddress(e.target.value)} /></Field><Field label={`Distance (km) – fee ${money(fee)}`}><input type="number" value={km} onChange={(e) => setKm(e.target.value)} /></Field></div>}
        <div className="small muted">{dur} min · ends {hm(end)}</div>
        {clash && <div className="small st-bad">⚠️ Overlaps another booking at {fmtTime(clash.start_at)}.</div>}
        <Field label="Note"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <button className="btn gold" onClick={save}>Add booking</button>
      </div>
    </Modal>
  );
}

// Plan a group / bridal booking: give each person an artist and a start time, then quote and confirm.
function GroupPlanner({ g, clients, staff, appts, onClose }) {
  const { can, settings, profile, toast } = useApp();
  const [services] = useRows('services');
  const c = clients.find((x) => x.id === g.client_id) || {};
  const existing = appts.filter((a) => a.group_id === g.id && !['cancelled', 'declined'].includes(a.status));
  const fee = g.location === 'client' ? travelFee(settings, g.distance_km) : 0;
  const [plan, setPlan] = useState(() => g.people.map((p, i) => {
    const sv = services.filter((s) => (p.service_ids || []).includes(s.id));
    const able = staffFor(staff, sv);
    return { ...p, staff_id: able[0]?.id || '', time: (() => { const [h, m] = (g.ready_by || '12:00').split(':').map(Number); const t = h * 60 + m - (g.people.length - i) * 75; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; })() };
  }));
  const svc = (p) => services.filter((s) => (p.service_ids || []).includes(s.id));
  useEffect(() => { if (services.length) setPlan((pl) => pl.map((p) => (p.staff_id ? p : { ...p, staff_id: staffFor(staff, svc(p))[0]?.id || '' }))); }, [services.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = plan.reduce((t, p) => t + svc(p).reduce((a, s) => a + Number(s.price_from || 0), 0), 0) + fee;

  async function quote() {
    const lines = plan.map((p) => ({ text: `${p.name}: ${svc(p).map((s) => s.name).join(', ')}`, qty: 1, price: svc(p).reduce((a, s) => a + Number(s.price_from || 0), 0) }));
    if (fee) lines.push({ text: `Travel fee (${g.distance_km} km)`, qty: 1, price: fee });
    const d = await createDocument({ type: 'quote', client: c, lines, group_id: g.id, note: `${g.event_type} on ${fmtDate(g.event_date + 'T12:00')} – ready by ${g.ready_by}. ${g.location === 'client' ? 'At ' + g.address : 'At the salon'}.`, settings, profile, valid_days: 14 });
    await api.update('group_bookings', g.id, { status: 'planned', quote_total: total });
    await notifyClient(g.client_id, 'Your quote is ready 👰', `${g.event_type} quote ${d.number}: ${money(total)}`, '/my-bookings');
    toast(await downloadDocument(d, { client: c, settings }));
  }
  async function confirmAll() {
    for (const p of plan) {
      const sv = svc(p); if (!sv.length || !p.staff_id) continue;
      const dur = sv.reduce((a, s) => a + s.duration_min + (Number(s.cleanup_min) || 0), 0);
      const start = new Date(`${g.event_date}T${p.time}`);
      await api.insert('appointments', { client_id: g.client_id, staff_id: p.staff_id, service_ids: sv.map((s) => s.id), service_names: sv.map((s) => s.name).join(', '), start_at: start.toISOString(), end_at: new Date(start.getTime() + dur * 60000).toISOString(), status: can('bookings_confirm') ? 'confirmed' : 'requested', customer_note: '', owner_note: '', price: sv.reduce((a, s) => a + Number(s.price_from || 0), 0), location: g.location, address: g.address, distance_km: g.distance_km, travel_fee: 0, group_id: g.id, person_name: p.name, reviewed: false });
    }
    await api.update('group_bookings', g.id, { status: 'confirmed', quote_total: total });
    await notifyClient(g.client_id, 'Group booking confirmed 🎉', `${g.event_type} on ${fmtDate(g.event_date + 'T12:00')} is in our calendar.`, '/my-bookings');
    toast('Everyone is in the calendar'); onClose();
  }
  return (
    <Modal title={`${g.event_type} – ${c.full_name}`} onClose={onClose} wide>
      <div className="col">
        <div className="small">{fmtDate(g.event_date + 'T12:00')} · ready by <b>{g.ready_by}</b> · {g.location === 'client' ? `🚗 ${g.address} (${g.distance_km} km, travel ${money(fee)})` : 'at the salon'}</div>
        {g.notes && <div className="card small">“{g.notes}”</div>}
        {existing.length > 0 && <div className="small st-ok">{existing.length} appointments already in the calendar for this event.</div>}
        {plan.map((p, i) => {
          const sv = svc(p); const able = staffFor(staff, sv);
          return (
            <div key={i} className="card" style={{ padding: 10 }}>
              <div className="row between"><b>{p.name}</b><span className="small">{money(sv.reduce((a, s) => a + Number(s.price_from || 0), 0))}</span></div>
              <div className="small muted">{sv.map((s) => s.name).join(', ')} · {sv.reduce((a, s) => a + s.duration_min, 0)} min</div>
              <div className="form-grid mt" style={{ marginTop: 6 }}>
                <select value={p.staff_id} onChange={(e) => setPlan(plan.map((x, j) => (j === i ? { ...x, staff_id: e.target.value } : x)))}>{able.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select>
                <input type="time" value={p.time} step="900" onChange={(e) => setPlan(plan.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)))} />
              </div>
            </div>
          );
        })}
        <div className="row between"><b>Total</b><b className="gold-text" style={{ fontSize: '1.3rem' }}>{money(total)}</b></div>
        <div className="row wrap">
          <button className="btn" onClick={quote}>📄 Send quote (PDF)</button>
          <button className="btn gold" onClick={confirmAll}>✓ Put everyone in the calendar</button>
          <button className="btn danger" onClick={async () => { await api.update('group_bookings', g.id, { status: 'declined' }); await notifyClient(g.client_id, 'Group booking', 'Unfortunately we cannot take this event. Please chat to us.', '/chat'); onClose(); }}>Decline</button>
        </div>
      </div>
    </Modal>
  );
}
