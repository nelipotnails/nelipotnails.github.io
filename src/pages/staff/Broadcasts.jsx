// Broadcast messages to clients who opted in to marketing (POPIA: direct marketing needs consent).
import { useMemo, useState } from 'react';
import { api } from '../../lib/backend/index.js';
import { useApp, useRows } from '../../lib/app.jsx';
import { fmtDate, waNumber } from '../../lib/util.js';
import { Field, Page, Section } from '../../components/ui.jsx';
import { isLive } from '../Specials.jsx';

export default function Broadcasts() {
  const { profile, toast } = useApp();
  const [clients] = useRows('clients', { order: ['full_name'] });
  const [appts] = useRows('appointments');
  const [specials] = useRows('specials');
  const [sent] = useRows('broadcasts', { order: ['created_at', 'desc'] });
  const [f, setF] = useState({ title: '', body: '', link: '/specials', who: 'opted_in', weeks: 6, dept: '' });
  const [services] = useRows('services');
  const mm = String(new Date().getMonth() + 1).padStart(2, '0');
  const audience = useMemo(() => clients.filter((c) => {
    if (!c.marketing_opt_in) return false;
    if (f.who === 'birthday') return c.birthday?.slice(5, 7) === mm;
    const mine = appts.filter((a) => a.client_id === c.id && a.status === 'completed').sort((a, b) => (a.start_at < b.start_at ? 1 : -1));
    if (f.who === 'lapsed') return mine[0] && (Date.now() - new Date(mine[0].start_at)) / 864e5 > f.weeks * 7;
    if (f.who === 'dept') return mine.some((a) => (a.service_ids || []).some((id) => services.find((s) => s.id === id)?.department === f.dept));
    return true;
  }), [clients, appts, f, mm, services]);
  const withApp = audience.filter((c) => c.user_id);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function send() {
    if (!f.title || !f.body) return toast('Add a title and message');
    if (withApp.length) await api.insert('notifications', withApp.map((c) => ({ user_id: c.user_id, title: f.title, body: f.body, link: f.link, read: false })));
    await api.insert('broadcasts', { title: f.title, body: f.body, link: f.link, audience: { who: f.who, weeks: f.weeks, dept: f.dept }, sent_count: withApp.length, created_by: profile.id });
    toast(`Sent to ${withApp.length} clients in the app`); setF({ ...f, title: '', body: '' });
  }
  const numbers = audience.filter((c) => c.phone).map((c) => `+${waNumber(c.phone)}`).join(', ');
  return (
    <Page title="Broadcasts" back>
      <Section title="New message">
        <div className="col">
          <div className="chips" style={{ flexWrap: 'wrap' }}>{specials.filter(isLive).map((s) => <span key={s.id} className="chip" onClick={() => setF({ ...f, title: `🎁 ${s.title}`, body: `${s.description} ${s.price_text || ''} – book in the app!`, link: '/specials' })}>Use special: {s.title}</span>)}</div>
          <Field label="Title"><input value={f.title} onChange={set('title')} /></Field>
          <Field label="Message"><textarea value={f.body} onChange={set('body')} /></Field>
          <div className="form-grid">
            <Field label="Send to"><select value={f.who} onChange={set('who')}><option value="opted_in">Everyone who opted in</option><option value="birthday">Birthdays this month</option><option value="lapsed">Haven’t visited in a while</option><option value="dept">Clients of one department</option></select></Field>
            {f.who === 'lapsed' && <Field label="No visit for (weeks)"><input type="number" value={f.weeks} onChange={set('weeks')} /></Field>}
            {f.who === 'dept' && <Field label="Department"><select value={f.dept} onChange={set('dept')}><option value="">— choose —</option>{[...new Set(services.map((s) => s.department))].map((d) => <option key={d}>{d}</option>)}</select></Field>}
            <Field label="Opens"><select value={f.link} onChange={set('link')}><option value="/specials">Specials</option><option value="/book">Booking</option><option value="/gallery">Gallery</option><option value="/team">Meet the team</option></select></Field>
          </div>
          <div className="small">{audience.length} clients match · <b>{withApp.length}</b> get it in the app (and as a phone notification if switched on).</div>
          <button className="btn gold" onClick={send}>Send to {withApp.length} clients</button>
          {audience.length > withApp.length && <div className="tiny muted">{audience.length - withApp.length} don’t use the app. WhatsApp doesn’t allow bulk messages from apps – copy their numbers into a WhatsApp Business broadcast list instead: <button className="btn sm" onClick={async () => { try { await navigator.clipboard.writeText(numbers); toast('Numbers copied'); } catch { toast(numbers); } }}>Copy numbers</button></div>}
          <div className="tiny muted">Only clients who agreed to receive specials are included (POPIA).</div>
        </div>
      </Section>
      <Section title="Sent" className="mt">
        {sent.length === 0 ? <div className="muted small">Nothing sent yet.</div> : sent.map((b) => <div key={b.id} className="row between small" style={{ padding: '5px 0' }}><span><b>{b.title}</b><div className="tiny muted">{b.body.slice(0, 80)}</div></span><span className="muted">{fmtDate(b.created_at)} · {b.sent_count}</span></div>)}
      </Section>
    </Page>
  );
}
