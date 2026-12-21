import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/backend/index.js';
import { useApp, useRows } from '../lib/app.jsx';
import { timeAgo } from '../lib/util.js';
import { Empty, Page } from '../components/ui.jsx';

export default function Notifications() {
  const { user } = useApp();
  const nav = useNavigate();
  const [rows] = useRows('notifications', { eq: { user_id: user.id }, order: ['created_at', 'desc'], limit: 60 }, [user.id]);
  useEffect(() => {
    const unread = rows.filter((r) => !r.read);
    if (unread.length) { const t = setTimeout(() => unread.forEach((r) => api.update('notifications', r.id, { read: true })), 1500); return () => clearTimeout(t); }
  }, [rows]);
  return (
    <Page title="Notifications" back>
      {rows.length === 0 ? <Empty icon="🔔">Nothing new.</Empty> : (
        <div className="card list">
          {rows.map((n) => (
            <div key={n.id} className="item" onClick={() => n.link && nav(n.link)}>
              <div style={{ width: 8, height: 8, borderRadius: 4, background: n.read ? 'transparent' : 'var(--teal)' }} />
              <div className="grow"><div className="t">{n.title}</div><div className="s">{n.body}</div></div>
              <div className="tiny muted">{timeAgo(n.created_at)}</div>
            </div>
          ))}
        </div>
      )}
    </Page>
  );
}
