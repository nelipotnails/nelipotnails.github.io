import { useState } from 'react';
import { api } from '../lib/backend/index.js';
import { useApp, useRows, useUrl } from '../lib/app.jsx';
import { rand } from '../lib/util.js';
import { watermarkPhoto } from '../lib/media.js';
import { Empty, Field, FilePick, Modal, Page } from '../components/ui.jsx';

export function Cert({ q, onEdit }) {
  const url = useUrl(q.cert_path);
  const [big, setBig] = useState(false);
  return (
    <div className="card row" style={{ alignItems: 'flex-start' }}>
      <div style={{ fontSize: '1.8rem' }}>🎓</div>
      <div className="grow">
        <h3 style={{ margin: 0 }}>{q.title}</h3>
        <div className="small" style={{ color: 'var(--gold-l)' }}>{[q.institution, q.year].filter(Boolean).join(' · ')}</div>
        {q.description && <div className="small muted" style={{ marginTop: 4 }}>{q.description}</div>}
        {url && <img src={url} alt={'Certificate: ' + q.title} onClick={() => setBig(true)} style={{ marginTop: 8, maxHeight: 120, borderRadius: 8, cursor: 'zoom-in' }} />}
      </div>
      {onEdit && <button className="btn sm" onClick={onEdit}>Edit</button>}
      {big && <Modal title={q.title} onClose={() => setBig(false)} wide><img className="viewer-media" src={url} alt="" /></Modal>}
    </div>
  );
}

// Every worker's qualifications, grouped per person. Staff can add their own; content editors can edit everyone's.
export default function Qualifications() {
  const { can, profile, isStaff } = useApp();
  const [quals, reload] = useRows('qualifications', { order: ['sort'] });
  const [staff] = useRows('team');
  const [edit, setEdit] = useState(null);
  const team = staff.filter((s) => s.active !== false && (s.role === 'owner' || (s.departments || []).length || quals.some((q) => q.staff_id === s.id)));
  const mayEdit = (q) => can('content_edit') || q.staff_id === profile?.id;
  return (
    <Page title="Qualifications" back actions={isStaff && <button className="btn sm gold" onClick={() => setEdit({ staff_id: profile.id, title: '', institution: '', year: '', description: '', cert_path: '' })}>＋ Add</button>}>
      <p className="muted">Our team keeps learning so your nails and skin stay healthy and beautiful.</p>
      {quals.length === 0 && <Empty icon="🎓">No qualifications added yet.</Empty>}
      {team.map((s) => {
        const mine = quals.filter((q) => q.staff_id === s.id);
        if (!mine.length) return null;
        return (
          <div key={s.id} className="mb">
            <h2 className="cat-title" style={{ fontSize: '1.8rem' }}>{s.full_name} <span className="small muted" style={{ fontFamily: 'var(--sans)' }}>{s.title}</span></h2>
            <div className="col">{mine.map((q) => <Cert key={q.id} q={q} onEdit={mayEdit(q) ? () => setEdit(q) : null} />)}</div>
          </div>
        );
      })}
      {quals.filter((q) => !q.staff_id).map((q) => <Cert key={q.id} q={q} onEdit={can('content_edit') ? () => setEdit(q) : null} />)}
      {edit && <EditQual q={edit} staff={staff} count={quals.length} onClose={() => { setEdit(null); reload(); }} />}
    </Page>
  );
}

function EditQual({ q, staff, count, onClose }) {
  const { settings, toast, ask, can } = useApp();
  const [f, setF] = useState(q);
  const [file, setFile] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save() {
    let cert_path = f.cert_path;
    if (file) { cert_path = `qualifications/${rand()}.jpg`; await api.upload(cert_path, await watermarkPhoto(file, settings.watermark_text), 'image/jpeg'); }
    const row = { staff_id: f.staff_id || null, title: f.title, institution: f.institution, year: f.year, description: f.description, cert_path };
    if (q.id) await api.update('qualifications', q.id, row); else await api.insert('qualifications', { ...row, sort: count + 1 });
    toast('Saved'); onClose();
  }
  return (
    <Modal title={q.id ? 'Edit qualification' : 'Add qualification'} onClose={onClose}>
      <div className="col">
        {can('content_edit') && <Field label="Whose qualification"><select value={f.staff_id || ''} onChange={set('staff_id')}>{staff.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select></Field>}
        <Field label="Qualification / course"><input value={f.title} onChange={set('title')} /></Field>
        <div className="form-grid">
          <Field label="Institution / academy"><input value={f.institution} onChange={set('institution')} /></Field>
          <Field label="Year"><input value={f.year} onChange={set('year')} /></Field>
        </div>
        <Field label="What it covers"><textarea value={f.description} onChange={set('description')} /></Field>
        <FilePick accept="image/*" onFiles={([x]) => setFile(x)}>📜 {file ? file.name : f.cert_path ? 'Replace certificate photo' : 'Upload certificate photo'}</FilePick>
        <div className="row"><button className="btn gold grow" onClick={save}>Save</button>{q.id && <button className="btn danger" onClick={async () => { if (await ask('Delete this qualification?', { ok: 'Delete', danger: true })) { await api.remove('qualifications', q.id); onClose(); } }}>Delete</button>}</div>
      </div>
    </Modal>
  );
}
