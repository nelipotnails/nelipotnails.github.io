// Moderation: comments on photos and client reviews only appear once approved.
import { useState } from 'react';
import { api } from '../../lib/backend/index.js';
import { useApp, useRows } from '../../lib/app.jsx';
import { timeAgo } from '../../lib/util.js';
import { Empty, Img, Page } from '../../components/ui.jsx';
import { Stars } from '../OurTeam.jsx';

export default function Moderation() {
  const { toast } = useApp();
  const [kind, setKind] = useState('comments');
  const [tab, setTab] = useState('pending');
  const [comments] = useRows('comments', { order: ['created_at', 'desc'] });
  const [reviews] = useRows('reviews', { order: ['created_at', 'desc'] });
  const [media] = useRows('media');
  const [team] = useRows('team');
  const rows = (kind === 'comments' ? comments : reviews).filter((c) => c.status === tab);
  async function set(c, status) {
    await api.update(kind, c.id, { status });
    if (status === 'approved' && c.user_id) await api.insert('notifications', { user_id: c.user_id, title: kind === 'comments' ? 'Your comment is live 💬' : 'Your review is live ⭐', body: (c.body || '').slice(0, 80), link: kind === 'comments' ? '/gallery' : '/reviews', read: false });
    toast(status === 'approved' ? 'Approved – now visible' : status === 'rejected' ? 'Rejected – hidden' : 'Moved back');
  }
  return (
    <Page title="Approve" back>
      <div className="chips mb">
        <span className={'chip' + (kind === 'comments' ? ' on' : '')} onClick={() => setKind('comments')}>💬 Photo comments ({comments.filter((c) => c.status === 'pending').length})</span>
        <span className={'chip' + (kind === 'reviews' ? ' on' : '')} onClick={() => setKind('reviews')}>⭐ Reviews ({reviews.filter((c) => c.status === 'pending').length})</span>
      </div>
      <div className="chips mb">{[['pending', 'Waiting'], ['approved', 'Approved'], ['rejected', 'Rejected']].map(([k, l]) => <span key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</span>)}</div>
      {rows.length === 0 ? <Empty icon="✅">Nothing here.</Empty> : (
        <div className="col">
          {rows.map((c) => {
            const m = media.find((x) => x.id === c.media_id);
            return (
              <div className="card row" key={c.id} style={{ alignItems: 'flex-start' }}>
                {kind === 'comments' && <div style={{ width: 64, height: 64, borderRadius: 10, overflow: 'hidden', flex: 'none' }}>{m && <Img path={m.thumb_path || m.path} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}</div>}
                <div className="grow">
                  <div className="row between small"><b>{c.author_name}</b><span className="tiny muted">{timeAgo(c.created_at)}</span></div>
                  {kind === 'reviews' && <div><Stars n={c.rating} /> <span className="tiny muted">for {team.find((t) => t.id === c.staff_id)?.full_name || 'the salon'}</span></div>}
                  <div>{c.body || <i className="muted">No text</i>}</div>
                  {kind === 'comments' && <div className="tiny muted">on “{m?.caption || 'photo'}”</div>}
                  <div className="row mt gap-s">
                    {c.status !== 'approved' && <button className="btn sm gold" onClick={() => set(c, 'approved')}>✓ Approve</button>}
                    {c.status !== 'rejected' && <button className="btn sm danger" onClick={() => set(c, 'rejected')}>Reject</button>}
                    {c.status !== 'pending' && <button className="btn sm" onClick={() => set(c, 'pending')}>Undo</button>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Page>
  );
}
