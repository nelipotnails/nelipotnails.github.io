// Meet the team: each worker's profile, qualifications and portfolio (the photos tagged with their name).
import { useNavigate, useParams } from 'react-router-dom';
import { useApp, useRows } from '../lib/app.jsx';
import { Avatar, Empty, Img, Page } from '../components/ui.jsx';
import { Cert } from './Qualifications.jsx';

export const Stars = ({ n, size = '1rem' }) => <span style={{ color: 'var(--gold-l)', fontSize: size, letterSpacing: 1 }} aria-label={`${n} stars`}>{'★'.repeat(Math.round(n))}<span className="muted">{'★'.repeat(5 - Math.round(n))}</span></span>;

function Face({ s, size = 64 }) {
  return s.photo_path ? <div style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', flex: 'none', border: `2px solid ${s.color}` }}><Img path={s.photo_path} alt={s.full_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div> : <div style={{ transform: `scale(${size / 40})`, margin: size / 4 }}><Avatar name={s.full_name} /></div>;
}

export default function OurTeam() {
  const nav = useNavigate();
  const [staff] = useRows('team');
  const [media] = useRows('media', { order: ['created_at', 'desc'] });
  const [reviews] = useRows('reviews', { eq: { status: 'approved' } });
  const team = staff.filter((s) => s.active !== false).sort((a, b) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : (b.departments || []).length - (a.departments || []).length));
  return (
    <Page title="Meet the team" back>
      <div className="col">
        {team.map((s) => {
          const work = media.filter((m) => m.staff_id === s.id && m.visibility === 'public');
          const rv = reviews.filter((r) => r.staff_id === s.id);
          return (
            <div key={s.id} className="card" onClick={() => nav('/team/' + s.id)} style={{ cursor: 'pointer' }}>
              <div className="row"><Face s={s} />
                <div className="grow"><h2 style={{ margin: 0 }}>{s.full_name}</h2><div className="small" style={{ color: s.color }}>{s.title || (s.departments || []).join(', ')}</div>
                  {rv.length > 0 && <div className="small"><Stars n={rv.reduce((t, r) => t + r.rating, 0) / rv.length} /> <span className="muted">({rv.length})</span></div>}</div>
                <span className="small muted">{(s.role === 'owner' || (s.departments || []).length) ? 'Portfolio ›' : ''}</span>
              </div>
              {s.bio && <p className="small muted" style={{ margin: '8px 0' }}>{s.bio}</p>}
              {work.length > 0 && <div className="gallery" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>{work.slice(0, 4).map((m) => <div className="g" key={m.id}><Img path={m.thumb_path || m.path} alt={m.caption} /></div>)}</div>}
            </div>
          );
        })}
        {team.length === 0 && <Empty>No team members yet.</Empty>}
      </div>
    </Page>
  );
}

export function Member() {
  const { id } = useParams();
  const nav = useNavigate();
  const { isCustomer } = useApp();
  const [staff] = useRows('team', { eq: { id } }, [id]);
  const [media] = useRows('media', { eq: { staff_id: id }, order: ['created_at', 'desc'] }, [id]);
  const [quals] = useRows('qualifications', { eq: { staff_id: id }, order: ['sort'] }, [id]);
  const [reviews] = useRows('reviews', { eq: { staff_id: id, status: 'approved' }, order: ['created_at', 'desc'] }, [id]);
  const s = staff[0];
  if (!s) return <Page title="Team" back />;
  return (
    <Page title={s.full_name.split(' ')[0]} back="/team">
      <div className="card row"><Face s={s} size={80} /><div className="grow"><h2 style={{ margin: 0 }}>{s.full_name}</h2><div style={{ color: s.color }}>{s.title}</div>{reviews.length > 0 && <div><Stars n={reviews.reduce((t, r) => t + r.rating, 0) / reviews.length} /> <span className="small muted">{reviews.length} reviews</span></div>}</div></div>
      {s.bio && <p className="muted">{s.bio}</p>}
      {isCustomer && (s.departments || []).length > 0 && <button className="btn gold mb" onClick={() => nav('/book')}>Book with {s.full_name.split(' ')[0]}</button>}
      <h2 className="cat-title" style={{ fontSize: '1.9rem' }}>Portfolio</h2>
      {media.length === 0 ? <div className="muted small">No photos yet.</div> : <div className="gallery">{media.map((m) => <div className="g" key={m.id} onClick={() => nav(`/gallery?staff=${s.id}`)}><Img path={m.thumb_path || m.path} alt={m.caption} />{m.before_path && <span className="tag">before & after</span>}</div>)}</div>}
      <h2 className="cat-title" style={{ fontSize: '1.9rem', marginTop: 16 }}>Qualifications</h2>
      {quals.length === 0 ? <div className="muted small">None added yet.</div> : <div className="col">{quals.map((q) => <Cert key={q.id} q={q} />)}</div>}
      {reviews.length > 0 && <><h2 className="cat-title" style={{ fontSize: '1.9rem', marginTop: 16 }}>Reviews</h2><div className="col">{reviews.map((r) => <div key={r.id} className="card"><Stars n={r.rating} /> <b className="small">{r.author_name}</b><div className="small">{r.body}</div></div>)}</div></>}
    </Page>
  );
}
