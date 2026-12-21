import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/backend/index.js';
import { useApp, useRows } from '../../lib/app.jsx';
import { fmtDate, fmtDateTime, money, STATUS, waLink } from '../../lib/util.js';
import { Avatar, Empty, Field, Img, Modal, Page, Status } from '../../components/ui.jsx';
import { LoyaltyCard } from '../customer/Loyalty.jsx';
import { ApptModal, NewBooking } from './Bookings.jsx';
import { IndemnityAnswers, useIndemnity } from '../Indemnity.jsx';
import { downloadDocument } from '../../lib/money.js';

export default function Clients() {
  const nav = useNavigate();
  const [clients] = useRows('clients', { order: ['full_name'] });
  const [appts] = useRows('appointments');
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const list = clients.filter((c) => !q || [c.full_name, c.phone, c.email].join(' ').toLowerCase().includes(q.toLowerCase()));
  const last = (id) => appts.filter((a) => a.client_id === id && a.status === 'completed').sort((a, b) => (a.start_at < b.start_at ? 1 : -1))[0];
  return (
    <Page title="Clients" actions={<button className="btn sm gold" onClick={() => setAdding(true)}>＋ Client</button>}>
      <input placeholder={`Search ${clients.length} clients by name, cell or email…`} value={q} onChange={(e) => setQ(e.target.value)} className="mb" />
      <div className="card list">
        {list.map((c) => {
          const l = last(c.id);
          return (
            <div className="item" key={c.id} onClick={() => nav('/clients/' + c.id)}>
              <Avatar name={c.full_name} teal={!!c.user_id} />
              <div className="grow"><div className="t">{c.full_name} {c.allergies && <span title="Allergy noted">⚠️</span>}</div><div className="s">{c.phone}{l ? ' · last visit ' + fmtDate(l.start_at) : ''}</div></div>
              {c.user_id && <span className="tiny muted">📱 app</span>}
            </div>
          );
        })}
        {list.length === 0 && <Empty icon="👥">No clients found.</Empty>}
      </div>
      {adding && <EditClient c={{ full_name: '', phone: '', email: '', birthday: '', address: '', allergies: '', preferences: '', popia_consent: true, marketing_opt_in: false, patch_test_on: '' }} onClose={(id) => { setAdding(false); if (id) nav('/clients/' + id); }} />}
    </Page>
  );
}

function EditClient({ c, onClose }) {
  const { toast } = useApp();
  const [f, setF] = useState(c);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  async function save() {
    if (!f.full_name.trim()) return toast('Name is required');
    const row = { full_name: f.full_name.trim(), phone: f.phone, email: f.email, birthday: f.birthday || null, address: f.address || '', allergies: f.allergies, preferences: f.preferences, popia_consent: !!f.popia_consent, marketing_opt_in: !!f.marketing_opt_in, patch_test_on: f.patch_test_on || null };
    const r = c.id ? await api.update('clients', c.id, row) : await api.insert('clients', row);
    toast('Client saved'); onClose(r.id);
  }
  return (
    <Modal title={c.id ? 'Edit client' : 'New client'} onClose={() => onClose()}>
      <div className="col">
        <Field label="Name and surname"><input value={f.full_name} onChange={set('full_name')} /></Field>
        <div className="form-grid">
          <Field label="Cell"><input value={f.phone} onChange={set('phone')} inputMode="tel" /></Field>
          <Field label="Email" hint="If the client registers in the app with this email, it links to this card."><input value={f.email} onChange={set('email')} type="email" /></Field>
          <Field label="Birthday"><input type="date" value={f.birthday || ''} onChange={set('birthday')} /></Field>
        </div>
        <Field label="Allergies / sensitivities"><input value={f.allergies} onChange={set('allergies')} /></Field>
        <Field label="Preferences"><textarea value={f.preferences} onChange={set('preferences')} /></Field>
        <div className="form-grid">
          <Field label="Address"><input value={f.address || ''} onChange={set('address')} /></Field>
          <Field label="Last patch test (lashes, brows, tints)"><input type="date" value={f.patch_test_on || ''} onChange={set('patch_test_on')} /></Field>
        </div>
        <label className="check"><input type="checkbox" checked={!!f.popia_consent} onChange={set('popia_consent')} />Client agreed that we may keep their details and photos (POPIA)</label>
        <label className="check"><input type="checkbox" checked={!!f.marketing_opt_in} onChange={set('marketing_opt_in')} />Client wants specials and news</label>
        <button className="btn gold" onClick={save}>Save</button>
      </div>
    </Modal>
  );
}

export function ClientDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { settings, toast, can, ask } = useApp();
  const isOwner = can('clients_edit');
  const [cs] = useRows('clients', { eq: { id } }, [id]);
  const [appts] = useRows('appointments', { eq: { client_id: id }, order: ['start_at', 'desc'] }, [id]);
  const [pays] = useRows('payments', { eq: { client_id: id }, order: ['created_at', 'desc'] }, [id]);
  const [media] = useRows('media', { eq: { client_id: id }, order: ['created_at', 'desc'] }, [id]);
  const [staff] = useRows('profiles', { in: { role: ['owner', 'staff'] } });
  const [notesRow, reloadNotes] = useRows('client_notes', { eq: { id } }, [id]);
  const [vouchers] = useRows('vouchers', { eq: { client_id: id } }, [id]);
  const [pkgs] = useRows('client_packages', { eq: { client_id: id } }, [id]);
  const [docs] = useRows('documents', { eq: { client_id: id }, order: ['created_at', 'desc'] }, [id]);
  const [refs] = useRows('referrals', {}, [id]);
  const { current: indemnity, latest } = useIndemnity(id);
  const [showAns, setShowAns] = useState(false);
  const [notes, setNotes] = useState('');
  const [edit, setEdit] = useState(false);
  const [open, setOpen] = useState(null);
  const [book, setBook] = useState(false);
  useEffect(() => { setNotes(notesRow[0]?.notes || ''); }, [notesRow]);
  const c = cs[0];
  if (!c) return <Page title="Client" back="/clients"><Empty>Loading…</Empty></Page>;
  const done = appts.filter((a) => a.status === 'completed');
  const spent = pays.filter((p) => p.kind !== 'tip').reduce((s, p) => s + Number(p.amount) * (p.kind === 'refund' ? -1 : 1), 0);
  const owing = done.reduce((s, a) => s + Number(a.price || 0), 0) - pays.filter((p) => p.kind !== 'tip' && p.appointment_id && done.some((a) => a.id === p.appointment_id)).reduce((s, p) => s + Number(p.amount) * (p.kind === 'refund' ? -1 : 1), 0);
  const noShows = appts.filter((a) => a.status === 'no_show').length;

  async function saveNotes() {
    if (notesRow[0]) await api.update('client_notes', id, { notes }); else await api.insert('client_notes', { id, notes });
    reloadNotes(); toast('Private notes saved');
  }
  async function del() {
    if (!(await ask(`Delete ${c.full_name} and all their bookings, payments and chat? Photos stay in the gallery without a name.`, { ok: 'Delete', danger: true }))) return;
    await api.remove('clients', id); toast('Client deleted'); nav('/clients');
  }

  return (
    <Page title={c.full_name.split(' ')[0]} back="/clients" actions={<button className="btn sm" onClick={() => setEdit(true)}>Edit</button>}>
      <div className="card col">
        <div className="row"><Avatar name={c.full_name} teal={!!c.user_id} /><div className="grow"><h2 style={{ margin: 0 }}>{c.full_name}</h2><div className="small muted">{c.user_id ? '📱 Uses the app' : 'Not on the app'} · client since {fmtDate(c.created_at)}</div></div></div>
        <div className="small">{c.phone && <>📞 {c.phone} · </>}{c.email && <>✉️ {c.email} · </>}{c.birthday && <>🎂 {new Date('2000-' + c.birthday.slice(5)).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long' })}</>}</div>
        {c.allergies && can('private_notes') && <div className="st-bad small">⚠️ Allergies: {c.allergies}</div>}
        {c.preferences && <div className="small">💅 {c.preferences}</div>}
        {!c.popia_consent && <div className="tiny st-wait">No POPIA consent recorded yet.</div>}
        {c.patch_test_on && <div className="tiny">🧪 Patch test: {fmtDate(c.patch_test_on)}</div>}
        <div className="row wrap small">{indemnity ? <span className="pill st-ok">✓ Indemnity signed {fmtDate(indemnity.accepted_at)}</span> : <span className="pill st-bad">{latest ? 'Indemnity out of date' : 'No indemnity yet'}</span>}
          {can('clients_edit') && <button className="btn sm" onClick={() => nav('/indemnity/' + c.id)}>✍ Sign in salon</button>}
          {latest && can('private_notes') && <button className="btn sm" onClick={() => setShowAns(!showAns)}>{showAns ? 'Hide' : 'Health answers'}</button>}</div>
        {showAns && latest && <div className="card"><IndemnityAnswers row={latest} questionnaire={settings.questionnaire} /></div>}
        {c.referred_by && <div className="tiny muted">Referred by a client ({refs.find((r) => r.referred_id === c.id)?.status === 'rewarded' ? 'reward given' : 'reward after first visit'})</div>}
        <div className="row wrap">
          <button className="btn sm gold" onClick={() => setBook(true)}>＋ Booking</button>
          {c.phone && <a className="btn sm" href={waLink(c.phone, `Hi ${c.full_name.split(' ')[0]}! `)} target="_blank" rel="noreferrer">WhatsApp</a>}
          {c.user_id && <button className="btn sm" onClick={() => nav('/inbox/' + c.id)}>Chat</button>}
          <button className="btn sm" onClick={() => nav('/gallery?client=' + c.id)}>Photos ({media.length})</button>
        </div>
      </div>

      {can('books_view') && <div className="stats mt">
        <div className="stat"><div className="v">{done.length}</div><div className="l">Visits</div></div>
        <div className="stat"><div className="v gold-text">{money(spent)}</div><div className="l">Paid in total</div></div>
        <div className="stat"><div className="v" style={{ color: owing > 0 ? 'var(--bad)' : '' }}>{money(Math.max(0, owing))}</div><div className="l">Balance owing</div></div>
        <div className="stat"><div className="v">{noShows}</div><div className="l">No-shows</div></div>
      </div>}

      {can('private_notes') && <div className="card mt col">
        <h2>🔒 Private notes</h2>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Only you and your nail techs can see this." />
        <button className="btn sm" onClick={saveNotes} style={{ alignSelf: 'flex-start' }}>Save notes</button>
      </div>}

      {(vouchers.length > 0 || pkgs.length > 0) && <div className="card mt"><h2>Wallet</h2>
        {vouchers.map((v) => <div key={v.id} className="row between small" style={{ padding: '3px 0' }}><span>🎁 {v.code} {v.source === 'referral' ? '(referral)' : ''}</span><b>{money(v.balance)}</b></div>)}
        {pkgs.map((p) => <div key={p.id} className="row between small" style={{ padding: '3px 0' }}><span>📦 {p.name}</span><b>{p.sessions_left}/{p.sessions_total} left</b></div>)}
      </div>}
      {docs.length > 0 && can('till') && <div className="card mt"><h2>Receipts & invoices</h2>{docs.map((d) => <div key={d.id} className="row between small" style={{ padding: '3px 0' }}><span>{d.number} · {fmtDate(d.created_at)}</span><span className="row gap-s">{money(d.total)}<button className="btn sm" onClick={async () => toast(await downloadDocument(d, { client: c, settings }))}>PDF</button></span></div>)}</div>}
      <div className="mt"><LoyaltyCard done={done.length} every={settings.loyalty_every || 10} reward={settings.loyalty_reward} /></div>

      {media.length > 0 && <div className="card mt"><h2>Photos</h2><div className="gallery" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(90px,1fr))' }}>{media.map((m) => <div className="g" key={m.id} onClick={() => nav('/gallery?client=' + c.id)}><Img path={m.thumb_path || m.path} alt={m.caption} /></div>)}</div></div>}

      <div className="card mt">
        <h2>History</h2>
        {appts.length === 0 ? <div className="muted small">No bookings yet.</div> : (
          <div className="list">{appts.map((a) => (
            <div className="item" key={a.id} onClick={() => setOpen(a.id)}>
              <div className="grow"><div className="t">{fmtDateTime(a.start_at)}</div><div className="s">{a.service_names} · {money(a.price)}</div></div>
              <Status s={a.status} map={STATUS} />
            </div>
          ))}</div>
        )}
      </div>
      {can('books_view') && pays.length > 0 && (
        <div className="card mt"><h2>Payments</h2>
          <table className="table"><thead><tr><th>Date</th><th>Type</th><th>Method</th><th className="right">Amount</th></tr></thead>
            <tbody>{pays.map((p) => <tr key={p.id}><td>{fmtDate(p.created_at)}</td><td>{p.kind}</td><td>{p.method}</td><td className="right">{money(p.amount)}</td></tr>)}</tbody></table>
        </div>
      )}
      {isOwner && <button className="btn danger mt" onClick={del}>Delete client</button>}

      {edit && <EditClient c={c} onClose={() => setEdit(false)} />}
      {open && <ApptModal id={open} clients={cs} staff={staff} onClose={() => setOpen(null)} />}
      {book && <NewBooking clients={cs} staff={staff} preset={{ client: c.id }} onClose={() => setBook(false)} />}
    </Page>
  );
}
