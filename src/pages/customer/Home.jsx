import { useNavigate } from 'react-router-dom';
import { useApp, useRows } from '../../lib/app.jsx';
import { addDays, fmtDate, fmtDateTime, NONE, STATUS } from '../../lib/util.js';
import { Img, Status } from '../../components/ui.jsx';
import { SpecialCard, isLive } from '../Specials.jsx';

export default function CustomerHome() {
  const { client, settings, profile, can } = useApp();
  const nav = useNavigate();
  const [appts] = useRows('appointments', { eq: { client_id: client?.id || NONE }, order: ['start_at'] }, [client?.id]);
  const [specials] = useRows('specials', { order: ['valid_to'] });
  const [media] = useRows('media', { order: ['created_at', 'desc'], limit: 12 });
  const [reviews] = useRows('reviews', { eq: { status: 'approved' } });
  const [unrated] = useRows('appointments', { eq: { client_id: client?.id || NONE, status: 'completed', reviewed: false } }, [client?.id]);
  const [myReviews] = useRows('reviews', { eq: { client_id: client?.id || NONE } }, [client?.id]);
  const toRate = unrated.filter((a) => !myReviews.some((r) => r.appointment_id === a.id) && Date.now() - new Date(a.start_at) < 14 * 864e5)[0];
  const now = new Date().toISOString();
  const next = appts.find((a) => a.start_at > now && ['requested', 'confirmed'].includes(a.status));
  const lastDone = [...appts].reverse().find((a) => a.status === 'completed');
  const fillDue = lastDone && !next ? addDays(new Date(lastDone.start_at), 7 * (settings.fill_weeks || 3)) : null;
  const done = appts.filter((a) => a.status === 'completed').length;
  const every = settings.loyalty_every || 10;
  const live = specials.filter(isLive);
  const first = (profile?.full_name || '').split(' ')[0];

  const tiles = [
    ['/book', '📅', 'Book now'], can('gallery') && ['/gallery', '💅', 'Gallery'], can('specials') && ['/specials', '🎁', 'Specials', live.length],
    can('prices') && ['/prices', '🏷️', 'Price list'], ['/chat', '💬', 'Ask Karin'], ['/my-bookings', '🗓️', 'My bookings'],
    ['/wallet', '👛', 'My wallet'], ['/group-booking', '👰', 'Group & bridal'], can('team_public') && ['/team', '👩‍🎨', 'Meet the team'],
    can('reviews') && ['/reviews', '⭐', 'Reviews'], ['/loyalty', '💖', 'Loyalty'], can('aftercare') && ['/aftercare', '🧴', 'Aftercare'], can('qualifications') && ['/qualifications', '🎓', 'Qualifications'],
  ].filter(Boolean);

  return (
    <div className="page stack">
      <div className="hero">
        <h1 className="gold-text">Hi {first}!</h1>
        <p>{settings.tagline}</p>
        <button className="btn gold mt" onClick={() => nav('/book')}>Book an appointment</button>
      </div>
      {settings.announcement && <div className="card goldline">📣 {settings.announcement}</div>}
      {toRate && <div className="card glow row"><div className="grow"><b>How was your visit?</b><div className="small muted">{toRate.service_names}</div></div><button className="btn gold sm" onClick={() => nav('/reviews?appt=' + toRate.id)}>⭐ Rate</button></div>}

      {next ? (
        <div className="card glow" onClick={() => nav('/my-bookings')} style={{ cursor: 'pointer' }}>
          <div className="row between"><h2 style={{ margin: 0 }}>Your next appointment</h2><Status s={next.status} map={STATUS} /></div>
          <div className="mt" style={{ marginTop: 6 }}><b>{fmtDateTime(next.start_at)}</b></div>
          <div className="small muted">{next.service_names}</div>
          {next.status === 'requested' && <div className="small st-wait mt">Karin will confirm your booking soon.</div>}
        </div>
      ) : fillDue ? (
        <div className="card glow row">
          <div className="grow"><h2 style={{ margin: 0 }}>Time for a fill? 💅</h2><div className="small muted">Your fill is due around <b>{fmtDate(fillDue.toISOString())}</b>.</div></div>
          <button className="btn gold sm" onClick={() => nav('/book')}>Book</button>
        </div>
      ) : null}

      <div className="grid tiles">
        {tiles.map(([to, ic, label, n]) => <div key={to} className="tile" onClick={() => nav(to)}><span className="ic">{ic}</span>{label}{n > 0 && <span className="badge">{n}</span>}</div>)}
      </div>

      {can('specials') && live.length > 0 && <div><h2 className="cat-title" style={{ fontSize: '2rem' }}>Specials</h2><div className="grid two">{live.slice(0, 2).map((s) => <SpecialCard key={s.id} s={s} onBook={() => nav('/book?special=' + s.id)} />)}</div></div>}

      <div className="card row" onClick={() => nav('/loyalty')} style={{ cursor: 'pointer' }}>
        <div style={{ fontSize: '1.8rem' }}>⭐</div>
        <div className="grow"><b>Loyalty card</b><div className="small muted">{done % every} of {every} visits – {settings.loyalty_reward}</div></div>
        <div className="progress" style={{ width: 90 }}><div style={{ width: `${((done % every) / every) * 100}%` }} /></div>
      </div>

      {can('reviews') && reviews.length > 0 && (
        <div className="card" onClick={() => nav('/reviews')} style={{ cursor: 'pointer' }}>
          <div className="row between"><b>What clients say</b><span style={{ color: 'var(--gold-l)' }}>★ {(reviews.reduce((t, r) => t + r.rating, 0) / reviews.length).toFixed(1)} ({reviews.length})</span></div>
          <div className="small muted" style={{ marginTop: 4 }}>“{reviews[0].body}” – {reviews[0].author_name}</div>
        </div>
      )}
      {can('gallery') && media.length > 0 && (
        <div>
          <div className="row between"><h2 className="cat-title" style={{ fontSize: '2rem' }}>Latest work</h2><a onClick={() => nav('/gallery')} style={{ cursor: 'pointer' }}>See all ›</a></div>
          <div className="gallery" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(100px,1fr))' }}>
            {media.slice(0, 6).map((m) => <div className="g" key={m.id} onClick={() => nav('/gallery')}><Img path={m.thumb_path || m.path} alt={m.caption} />{m.type === 'video' && <div className="play">▶</div>}</div>)}
          </div>
        </div>
      )}
    </div>
  );
}
