import { useState } from 'react';
import { api } from '../../lib/backend/index.js';
import { useApp } from '../../lib/app.jsx';
import { Field, FilePick, Img, Page } from '../../components/ui.jsx';
import { thumbnail } from '../../lib/media.js';
import { rand } from '../../lib/util.js';

export default function Profile() {
  const { client, profile, isStaff, reloadUser, toast, user, ask } = useApp();
  const [f, setF] = useState(isStaff ? { full_name: profile.full_name, phone: profile.phone || '', bio: profile.bio || '' }
    : { full_name: client?.full_name || '', phone: client?.phone || '', birthday: client?.birthday || '', address: client?.address || '', allergies: client?.allergies || '', preferences: client?.preferences || '', marketing_opt_in: !!client?.marketing_opt_in });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const [photo, setPhoto] = useState(null);
  async function save() {
    if (isStaff) {
      let photo_path = profile.photo_path || '';
      if (photo) { photo_path = `team/${rand()}.jpg`; await api.upload(photo_path, await thumbnail(photo, 600), 'image/jpeg'); }
      await api.update('profiles', profile.id, { ...f, photo_path });
    }
    else { await api.update('clients', client.id, { ...f, birthday: f.birthday || null }); await api.update('profiles', profile.id, { full_name: f.full_name, phone: f.phone }); }
    await reloadUser(); toast('Profile saved');
  }
  async function removeMe() {
    if (!(await ask('Ask Karin to delete your account, details and photos?', { ok: 'Send request' }))) return;
    await api.insert('messages', { client_id: client.id, sender: 'customer', sender_id: user.id, body: 'Please delete my account, details and photos from the Nelipot Nails app (POPIA request).', read_at: null });
    await api.rpc('notify_staff', { t: 'Data removal request', b: client.full_name + ' asked to be removed', l: '/inbox/' + client.id }).catch(() => {});
    toast('Request sent to Karin');
  }
  return (
    <Page title="My profile" back>
      <div className="card col">
        <Field label="Name and surname"><input value={f.full_name} onChange={set('full_name')} /></Field>
        <Field label="Cell number"><input value={f.phone} onChange={set('phone')} inputMode="tel" /></Field>
        <div className="small muted">Email: {user.email}</div>
        {isStaff ? <>
          <div className="row">
            <div style={{ width: 72, height: 72, borderRadius: 36, overflow: 'hidden', flex: 'none', background: 'var(--card2)' }}>{photo ? <img src={URL.createObjectURL(photo)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : profile.photo_path ? <Img path={profile.photo_path} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : null}</div>
            <FilePick accept="image/*" onFiles={([x]) => setPhoto(x)}>📷 {profile.photo_path || photo ? 'Change my photo' : 'Add my photo'}</FilePick>
          </div>
          <Field label="Short bio (shown on Meet the team)" hint="2–3 sentences: what you love doing, your speciality."><textarea value={f.bio} onChange={set('bio')} maxLength={400} /></Field>
        </> : <>
          <Field label="Birthday"><input type="date" value={f.birthday || ''} onChange={set('birthday')} /></Field>
          <Field label="Allergies or sensitivities" hint="Helps Karin keep you safe – e.g. acetone, latex, certain gels."><input value={f.allergies} onChange={set('allergies')} /></Field>
          <Field label="My preferences"><textarea value={f.preferences} onChange={set('preferences')} placeholder="Nail shape, favourite colours, make-up look…" /></Field>
          <Field label="Address (for on-location bookings)"><input value={f.address} onChange={set('address')} /></Field>
          <label className="check"><input type="checkbox" checked={f.marketing_opt_in} onChange={(e) => setF({ ...f, marketing_opt_in: e.target.checked })} />Send me specials and news</label>
        </>}
        <button className="btn gold" onClick={save}>Save</button>
      </div>
      {!isStaff && <div className="card mt small"><b>Your privacy</b><div className="muted">Your details are only seen by Karin and her nail technicians. Other clients never see your name on photos.</div><button className="btn sm danger mt" onClick={removeMe}>Ask to delete my data</button></div>}
    </Page>
  );
}
