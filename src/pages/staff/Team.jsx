import { useState } from 'react';
import { api } from '../../lib/backend/index.js';
import { DEMO } from '../../config.js';
import { useApp, useRows } from '../../lib/app.jsx';
import { CAPS } from '../../lib/permissions.js';
import { thumbnail } from '../../lib/media.js';
import { rand } from '../../lib/util.js';
import { Avatar, Field, FilePick, Img, Modal, Page, Section, Toggle } from '../../components/ui.jsx';

const COLORS = ['#2ec4b6', '#d4a537', '#e57399', '#8e7cf0', '#5fb3f0', '#f08e5f', '#7bc96f'];

export default function Team() {
  const { toast, profile } = useApp();
  const [staff, reload] = useRows('profiles', { in: { role: ['owner', 'staff'] } });
  const [roles] = useRows('roles', { order: ['sort'] });
  const [edit, setEdit] = useState(null);
  const [add, setAdd] = useState(false);
  const [role, setRole] = useState(null);
  return (
    <Page title="Team & roles" back actions={<button className="btn sm gold" onClick={() => setAdd(true)}>＋ Person</button>}>
      <Section title="People">
        <div className="list">
          {staff.map((s) => (
            <div className="item" key={s.id} onClick={() => setEdit(s)}>
              {s.photo_path ? <div style={{ width: 40, height: 40, borderRadius: 20, overflow: 'hidden', flex: 'none' }}><Img path={s.photo_path} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div> : <Avatar name={s.full_name} />}
              <div className="grow"><div className="t">{s.full_name} <span className="tiny" style={{ color: s.color }}>●</span>{s.active === false && <span className="tiny st-bad"> · inactive</span>}</div>
                <div className="s">{s.role === 'owner' ? 'Owner – can do everything' : roles.find((r) => r.key === s.staff_role)?.name || 'No role'}{s.title ? ` · ${s.title}` : ''}{(s.departments || []).length ? ` · ${s.departments.join(', ')}` : ''}{Number(s.commission_pct) ? ` · ${s.commission_pct}% commission` : ''}</div></div>
              <span className="small muted">Edit ›</span>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Roles – what each can see and do" className="mt" right={<button className="btn sm" onClick={() => setRole({ key: '', name: '', perms: [], sort: roles.length + 1 })}>＋ Role</button>}>
        <div className="list">
          {roles.map((r) => <div key={r.key} className="item" onClick={() => setRole(r)}><div className="grow"><div className="t">{r.name}</div><div className="s">{r.perms.length} permissions · {staff.filter((s) => s.staff_role === r.key).length} people</div></div><span className="small muted">Edit ›</span></div>)}
        </div>
        <div className="tiny muted mt">Karin (owner) can always do everything. Client-facing visibility is under Permissions.</div>
      </Section>
      {edit && <EditPerson p={edit} roles={roles} me={profile} onClose={() => { setEdit(null); reload(); }} />}
      {add && <AddPerson roles={roles} onClose={() => { setAdd(false); reload(); toast('Person added'); }} />}
      {role && <EditRole r={role} onClose={() => setRole(null)} />}
    </Page>
  );
}

function PersonFields({ f, setF, roles, isOwner }) {
  const { settings } = useApp();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const deps = settings.departments || [];
  return (
    <>
      <div className="form-grid">
        <Field label="Name"><input value={f.full_name} onChange={set('full_name')} /></Field>
        <Field label="Job title (shown to clients)"><input value={f.title || ''} onChange={set('title')} placeholder="e.g. Make-up artist" /></Field>
        <Field label="Cell"><input value={f.phone || ''} onChange={set('phone')} /></Field>
        {!isOwner && <Field label="Role"><select value={f.staff_role || ''} onChange={set('staff_role')}>{roles.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}</select></Field>}
        <Field label="Commission on services (%)"><input type="number" value={f.commission_pct ?? 0} onChange={set('commission_pct')} /></Field>
        <Field label="Commission on retail (%)"><input type="number" value={f.retail_commission_pct ?? 0} onChange={set('retail_commission_pct')} /></Field>
      </div>
      <Field label="Does these services (can be booked for)" hint="Leave empty for office staff such as a secretary or accountant.">
        <div className="chips" style={{ flexWrap: 'wrap' }}>{deps.map((d) => <span key={d} className={'chip' + ((f.departments || []).includes(d) ? ' on' : '')} onClick={() => setF({ ...f, departments: (f.departments || []).includes(d) ? f.departments.filter((x) => x !== d) : [...(f.departments || []), d] })}>{d}</span>)}</div>
      </Field>
      <Field label="About (shown on the Meet the team page)"><textarea value={f.bio || ''} onChange={set('bio')} /></Field>
      <Field label="Calendar colour"><div className="row gap-s">{COLORS.map((c) => <span key={c} onClick={() => setF({ ...f, color: c })} style={{ width: 26, height: 26, borderRadius: 13, background: c, cursor: 'pointer', outline: f.color === c ? '3px solid #fff' : 'none' }} />)}</div></Field>
    </>
  );
}

function EditPerson({ p, roles, me, onClose }) {
  const { toast } = useApp();
  const [f, setF] = useState({ ...p });
  const [file, setFile] = useState(null);
  async function save() {
    let photo_path = f.photo_path || '';
    if (file) { photo_path = `team/${rand()}.jpg`; await api.upload(photo_path, await thumbnail(file, 600), 'image/jpeg'); }
    await api.update('profiles', p.id, { full_name: f.full_name, title: f.title, phone: f.phone, staff_role: p.role === 'owner' ? null : f.staff_role, departments: f.departments || [], commission_pct: Number(f.commission_pct) || 0, retail_commission_pct: Number(f.retail_commission_pct) || 0, bio: f.bio, color: f.color, photo_path, active: f.active !== false });
    toast('Saved'); onClose();
  }
  return (
    <Modal title={p.full_name} onClose={onClose}>
      <div className="col">
        <PersonFields f={f} setF={setF} roles={roles} isOwner={p.role === 'owner'} />
        <FilePick accept="image/*" onFiles={([x]) => setFile(x)}>📷 {file ? file.name : 'Profile photo'}</FilePick>
        {p.id !== me.id && <Toggle checked={f.active !== false} onChange={(v) => setF({ ...f, active: v })} label={f.active !== false ? 'Active – can sign in and be booked' : 'Inactive – cannot sign in or be booked'} />}
        <button className="btn gold" onClick={save}>Save</button>
      </div>
    </Modal>
  );
}

function AddPerson({ roles, onClose }) {
  const { toast } = useApp();
  const [f, setF] = useState({ full_name: '', email: '', phone: '', password: '', title: '', staff_role: 'nail_tech', departments: ['Nails'], commission_pct: 0, retail_commission_pct: 0, bio: '', color: COLORS[2] });
  async function save() {
    if (!f.full_name || !f.email || f.password.length < 8) return toast('Name, email and a temporary password of 8+ characters are needed');
    try { await api.rpc('create_staff', { ...f, commission_pct: Number(f.commission_pct), retail_commission_pct: Number(f.retail_commission_pct) }); onClose(); } catch (e) { toast(e.message); }
  }
  return (
    <Modal title="Add a person to the team" onClose={() => onClose()}>
      <div className="col">
        <Field label="Email (their login)"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Temporary password" hint="They can change it with “Forgot password”."><input value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <PersonFields f={f} setF={setF} roles={roles} />
        <button className="btn gold" onClick={save}>Create account</button>
        {DEMO && <div className="tiny muted">Demo: the new person can sign in with this email and password.</div>}
      </div>
    </Modal>
  );
}

function EditRole({ r, onClose }) {
  const { toast, ask } = useApp();
  const [f, setF] = useState({ ...r, perms: [...(r.perms || [])] });
  const tick = (k) => setF({ ...f, perms: f.perms.includes(k) ? f.perms.filter((x) => x !== k) : [...f.perms, k] });
  async function save() {
    if (!f.name.trim()) return toast('Give the role a name');
    if (r.key) await api.update('roles', r.key, { name: f.name, perms: f.perms });
    else { const key = f.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'role_' + Date.now(); await api.insert('roles', { ...(DEMO ? { id: key } : {}), key, name: f.name, perms: f.perms, sort: f.sort }); }
    toast('Role saved'); onClose();
  }
  return (
    <Modal title={r.key ? `Role: ${r.name}` : 'New role'} onClose={onClose} wide>
      <div className="col">
        <Field label="Role name"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Junior nail technician" /></Field>
        {CAPS.map((g) => (
          <div key={g.group}>
            <h3 className="cat-title" style={{ fontSize: '1.5rem' }}>{g.group}</h3>
            {g.items.map(([k, label]) => <label key={k} className="check" style={{ padding: '6px 0' }}><input type="checkbox" checked={f.perms.includes(k)} onChange={() => tick(k)} />{label}</label>)}
          </div>
        ))}
        <div className="row"><button className="btn gold grow" onClick={save}>Save role</button>{r.key && <button className="btn danger" onClick={async () => { if (await ask(`Delete the role “${r.name}”? People with this role lose its permissions.`, { ok: 'Delete', danger: true })) { await api.remove('roles', r.key); onClose(); } }}>Delete</button>}</div>
      </div>
    </Modal>
  );
}
