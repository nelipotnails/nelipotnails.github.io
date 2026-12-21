import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/backend/index.js';
import { useApp, useRows } from '../lib/app.jsx';
import { fmtDate, timeAgo } from '../lib/util.js';
import { Empty, Field, Page } from '../components/ui.jsx';
import { Stars } from './OurTeam.jsx';

export default function Reviews() {
  const { user, can, isCustomer } = useApp();
  const [params] = useSearchParams();
  const [reviews] = useRows('reviews', { order: ['created_at', 'desc'] });
  const [team] = useRows('team');
  const list = reviews.filter((r) => (r.status === 'approved' && can('reviews')) || (user && r.user_id === user.id));
  const avg = list.filter((r) => r.status === 'approved').reduce((t, r, _, a) => t + r.rating / a.length, 0);
  return (
    <Page title="Reviews" back>
      {params.get('appt') && isCustomer && <WriteReview apptId={params.get('appt')} />}
      {list.length > 0 && <div className="card goldline mb center"><div style={{ fontSize: '2.4rem', fontWeight: 600 }}>{avg.toFixed(1)}</div><Stars n={avg} size="1.4rem" /><div className="small muted">{list.filter((r) => r.status === 'approved').length} reviews</div></div>}
      {list.length === 0 ? <Empty icon="⭐">No reviews yet.</Empty> : (
        <div className="col">
          {list.map((r) => (
            <div key={r.id} className="card">
              <div className="row between"><Stars n={r.rating} /><span className="tiny muted">{timeAgo(r.created_at)}</span></div>
              <div className="mt" style={{ marginTop: 6 }}>{r.body}</div>
              <div className="small muted">— {r.author_name}{team.find((t) => t.id === r.staff_id) ? ` · with ${team.find((t) => t.id === r.staff_id).full_name}` : ''}</div>
              {r.status !== 'approved' && <div className="tiny st-wait">⏳ Waiting for approval</div>}
            </div>
          ))}
        </div>
      )}
    </Page>
  );
}

function WriteReview({ apptId }) {
  const { client, user, profile, settings, toast } = useApp();
  const [appts] = useRows('appointments', { eq: { id: apptId } }, [apptId]);
  const [mine] = useRows('reviews', { eq: { appointment_id: apptId } }, [apptId]);
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState('');
  const a = appts[0];
  if (!a || mine.some((r) => r.user_id === user.id)) return null;
  async function send() {
    await api.insert('reviews', { client_id: client.id, appointment_id: a.id, staff_id: a.staff_id, user_id: user.id, author_name: `${profile.full_name.split(' ')[0]} ${(profile.full_name.split(' ')[1] || '').slice(0, 1)}.`.trim(), rating, body, status: 'pending' });
    await api.rpc('notify_staff', { t: 'New review ⭐', b: `${rating} stars from ${profile.full_name}`, l: '/moderation' }).catch(() => {});
    toast('Thank you for your review!');
  }
  return (
    <div className="card glow col mb">
      <h2>How was your visit on {fmtDate(a.start_at)}?</h2>
      <div className="small muted">{a.service_names}</div>
      <div className="row" style={{ fontSize: '2rem' }}>{[1, 2, 3, 4, 5].map((n) => <span key={n} onClick={() => setRating(n)} style={{ cursor: 'pointer', color: n <= rating ? 'var(--gold-l)' : 'var(--line)' }} role="button" aria-label={`${n} stars`}>★</span>)}</div>
      <Field label="Tell others about it (optional)"><textarea value={body} onChange={(e) => setBody(e.target.value)} /></Field>
      <button className="btn gold" onClick={send}>Send review</button>
      {settings.google_review_link && rating >= 4 && <a className="small" href={settings.google_review_link} target="_blank" rel="noreferrer">Happy? You can also leave a Google review ›</a>}
    </div>
  );
}
