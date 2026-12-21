// Shown after someone opens a password-reset email link (web or Android app).
import { useState } from 'react';
import { api } from '../lib/backend/index.js';
import { useApp } from '../lib/app.jsx';
import { Field, Modal } from './ui.jsx';

export default function SetNewPassword() {
  const { recovery, setRecovery, toast } = useApp();
  const [pw, setPw] = useState(''), [pw2, setPw2] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  if (!recovery) return null;
  async function save() {
    if (pw.length < 8) return setErr('Use at least 8 characters.');
    if (pw !== pw2) return setErr('The two passwords are not the same.');
    setBusy(true);
    try { await api.auth.updatePassword(pw); toast('New password saved – use it on the app and the website'); setRecovery(false); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal title="Choose a new password" onClose={() => setRecovery(false)}>
      <div className="col">
        <Field label="New password"><input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        <Field label="Type it again"><input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></Field>
        {err && <div className="small st-bad">{err}</div>}
        <button className="btn gold block" disabled={busy} onClick={save}>Save new password</button>
      </div>
    </Modal>
  );
}
