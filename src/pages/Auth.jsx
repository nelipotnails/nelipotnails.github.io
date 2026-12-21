import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/backend/index.js';
import { useApp } from '../lib/app.jsx';
import { DEMO } from '../config.js';
import { Brand, Field } from '../components/ui.jsx';

const BASE = import.meta.env.BASE_URL;

export default function Auth() {
  const { toast, settings } = useApp();
  const nav = useNavigate();
  const [mode, setMode] = useState('in');
  const [f, setF] = useState({ email: '', password: '', full_name: '', phone: '', birthday: '', popia: false, marketing: true, referral_code: new URLSearchParams(window.location.search).get('ref') || '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function submit(e) {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (mode === 'in') await api.auth.signIn(f.email, f.password);
      else if (mode === 'up') {
        if (!f.full_name.trim()) throw new Error('Please enter your name.');
        if (f.password.length < 6) throw new Error('Password must be at least 6 characters.');
        if (!f.popia) throw new Error('Please accept the privacy notice to register.');
        await api.auth.signUp({ email: f.email, password: f.password, profile: { full_name: f.full_name.trim(), phone: f.phone, birthday: f.birthday, popia_consent: true, marketing_opt_in: !!f.marketing, referral_code: f.referral_code.trim().toUpperCase() } });
        nav('/indemnity');
      } else {
        await api.auth.resetPassword(f.email); toast('Password reset email sent'); setMode('in');
      }
    } catch (ex) { setErr(ex.message); }
    setBusy(false);
  }
  const demo = (email) => api.auth.signIn(email, 'demo1234').catch((e) => setErr(e.message));

  return (
    <div className="auth">
      <div className="box">
        <img className="logo" src={BASE + 'logo.jpg'} alt="Nelipot Nails" />
        <p className="center muted" style={{ marginTop: -6 }}>{settings?.tagline}</p>
        <form className="card col" onSubmit={submit}>
          <h2 className="center">{mode === 'in' ? 'Welcome back' : mode === 'up' ? 'Create your account' : 'Reset password'}</h2>
          {mode === 'up' && <>
            <Field label="Name and surname"><input value={f.full_name} onChange={set('full_name')} autoComplete="name" /></Field>
            <Field label="Cell number"><input value={f.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" /></Field>
            <Field label="Birthday (optional – for a birthday treat!)"><input type="date" value={f.birthday} onChange={set('birthday')} /></Field>
            <Field label="Friend’s referral code (optional)"><input value={f.referral_code} onChange={set('referral_code')} placeholder="e.g. LERA7X" /></Field>
          </>}
          <Field label="Email"><input type="email" value={f.email} onChange={set('email')} autoComplete="email" required /></Field>
          {mode !== 'reset' && <Field label="Password"><input type="password" value={f.password} onChange={set('password')} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} required /></Field>}
          {mode === 'up' && (
            <label className="check"><input type="checkbox" checked={f.popia} onChange={set('popia')} />
              <span>I agree that Nelipot Nails may keep my details, appointment history and photos of my nails to look after me as a client (POPIA). I can ask for them to be removed at any time. <a href={import.meta.env.BASE_URL + 'privacy.html'} target="_blank" rel="noreferrer">Privacy policy</a></span></label>
          )}
          {mode === 'up' && <label className="check"><input type="checkbox" checked={f.marketing} onChange={set('marketing')} /><span>Send me specials and news (you can switch this off any time).</span></label>}
          {err && <div className="st-bad small">{err}</div>}
          <button className="btn gold block" disabled={busy}>{busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : mode === 'up' ? 'Register' : 'Send reset link'}</button>
          <div className="row between small">
            {mode === 'in' ? <a onClick={() => setMode('up')} style={{ cursor: 'pointer' }}>New client? Register</a> : <a onClick={() => setMode('in')} style={{ cursor: 'pointer' }}>Back to sign in</a>}
            {mode === 'in' && <a onClick={() => setMode('reset')} style={{ cursor: 'pointer' }} className="muted">Forgot password?</a>}
          </div>
        </form>
        {DEMO && (
          <div className="demo-bar mt col gap-s">
            <b>Demo mode</b><span>Data stays on this device only. Try the app as:</span>
            <div className="row wrap">
              <button className="btn sm gold" onClick={() => demo('karin@nelipotnails.demo')}>Karin (owner)</button>
              <button className="btn sm teal" onClick={() => demo('thandi@nelipotnails.demo')}>Thandi (nail tech)</button>
              <button className="btn sm teal" onClick={() => demo('mia@nelipotnails.demo')}>Mia (make-up)</button>
              <button className="btn sm" onClick={() => demo('precious@nelipotnails.demo')}>Precious (secretary)</button>
              <button className="btn sm" onClick={() => demo('sonja@nelipotnails.demo')}>Sonja (accountant)</button>
              <button className="btn sm" onClick={() => demo('lerato@example.com')}>Lerato (client)</button>
            </div>
          </div>
        )}
        <div className="center mt"><a onClick={() => nav('/')} style={{ cursor: 'pointer' }}>‹ Browse without signing in</a></div>
        <Brand />
      </div>
    </div>
  );
}
