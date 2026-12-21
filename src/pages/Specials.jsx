import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/backend/index.js';
import { useApp, useRows, useUrl } from '../lib/app.jsx';
import { thumbnail, watermarkPhoto } from '../lib/media.js';
import { fmtShort, rand, ymd } from '../lib/util.js';
import { Empty, Field, FilePick, Modal, Page } from '../components/ui.jsx';

export const isLive = (s) => { const t = ymd(new Date()); return s.active && (!s.valid_from || s.valid_from <= t) && (!s.valid_to || s.valid_to >= t); };

export function SpecialCard({ s, onBook, onEdit }) {
  const img = useUrl(s.image_path);
  return (
    <div className="card special goldline">
      {img && <div className="img" style={{ backgroundImage: `url(${img})` }} />}
      <div className="body">
        <div className="row between"><h2 style={{ margin: 0 }}>{s.title}</h2>{s.price_text && <span className="ribbon">{s.price_text}</span>}</div>
        <p className="small" style={{ margin: '6px 0' }}>{s.description}</p>
        <div className="row between wrap">
          <span className="tiny muted">{s.valid_to ? `Valid until ${fmtShort(s.valid_to)}` : 'While it lasts'}{!isLive(s) && ' · not showing to clients'}</span>
          <div className="row gap-s">
            {onEdit && <button className="btn sm" onClick={onEdit}>Edit</button>}
            {onBook && <button className="btn sm gold" onClick={onBook}>Book this special</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Specials() {
  const { can, isStaff } = useApp();
  const isOwner = can('content_edit');
  const nav = useNavigate();
  const [specials, reload] = useRows('specials', { order: ['valid_to'] });
  const [edit, setEdit] = useState(null);
  const list = specials.filter((s) => isStaff || isLive(s));
  return (
    <Page title="Specials" back actions={isOwner && <button className="btn sm gold" onClick={() => setEdit({ title: '', description: '', price_text: '', valid_from: ymd(new Date()), valid_to: '', active: true, image_path: '', service_id: '' })}>＋ New special</button>}>
      {list.length === 0 ? <Empty icon="🎁">No specials running right now – check back soon!</Empty> : (
        <div className="grid two">
          {list.map((s) => <SpecialCard key={s.id} s={s} onEdit={isOwner ? () => setEdit(s) : null} onBook={!isStaff ? () => nav(`/book?special=${s.id}`) : null} />)}
        </div>
      )}
      {edit && <EditSpecial s={edit} onClose={() => { setEdit(null); reload(); }} />}
    </Page>
  );
}

function EditSpecial({ s, onClose }) {
  const { settings, toast, ask } = useApp();
  const [services] = useRows('services', { order: ['sort'] });
  const [f, setF] = useState({ ...s, service_id: s.service_id || '' });
  const [file, setFile] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const preview = useUrl(f.image_path);
  async function save() {
    if (!f.title.trim()) return toast('Please give the special a title');
    let image_path = f.image_path;
    if (file) { image_path = `specials/${rand()}.jpg`; await api.upload(image_path, await thumbnail(await watermarkPhoto(file, settings.watermark_text), 1100), 'image/jpeg'); }
    const row = { title: f.title.trim(), description: f.description, price_text: f.price_text, valid_from: f.valid_from || null, valid_to: f.valid_to || null, active: !!f.active, image_path, service_id: f.service_id || null };
    if (s.id) await api.update('specials', s.id, row); else await api.insert('specials', row);
    // let every client with the app know
    if (!s.id && row.active) {
      const clients = await api.select('clients');
      const notes = clients.filter((c) => c.user_id).map((c) => ({ user_id: c.user_id, title: '🎁 New special!', body: row.title, link: '/specials', read: false }));
      if (notes.length) await api.insert('notifications', notes);
    }
    toast('Special saved'); onClose();
  }
  return (
    <Modal title={s.id ? 'Edit special' : 'New special'} onClose={onClose}>
      <div className="col">
        <Field label="Title"><input value={f.title} onChange={set('title')} placeholder="e.g. Festive Sparkle Special" /></Field>
        <Field label="Description"><textarea value={f.description} onChange={set('description')} /></Field>
        <Field label="Price / saving"><input value={f.price_text} onChange={set('price_text')} placeholder="e.g. R390 (save R40)" /></Field>
        <div className="form-grid">
          <Field label="Starts"><input type="date" value={f.valid_from || ''} onChange={set('valid_from')} /></Field>
          <Field label="Ends"><input type="date" value={f.valid_to || ''} onChange={set('valid_to')} /></Field>
        </div>
        <Field label="Service booked with this special"><select value={f.service_id} onChange={set('service_id')}><option value="">— client chooses —</option>{services.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
        <div className="row wrap">
          <FilePick accept="image/*" onFiles={([x]) => setFile(x)}>🖼 {file ? file.name : f.image_path ? 'Change picture' : 'Add picture'}</FilePick>
          {preview && !file && <img src={preview} alt="" style={{ height: 60, borderRadius: 8 }} />}
        </div>
        <label className="check"><input type="checkbox" checked={!!f.active} onChange={set('active')} />Show to clients (between the dates)</label>
        <div className="row"><button className="btn gold grow" onClick={save}>Save</button>{s.id && <button className="btn danger" onClick={async () => { if (await ask('Delete this special?', { ok: 'Delete', danger: true })) { await api.remove('specials', s.id); onClose(); } }}>Delete</button>}</div>
        {!s.id && <div className="tiny muted">Clients with the app get a notification when you save a new special.</div>}
      </div>
    </Modal>
  );
}
