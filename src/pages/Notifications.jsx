// Notifications with Outlook-style filing: Inbox, Saved, Archive, Deleted items and your own folders.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/backend/index.js';
import { useApp, useRows } from '../lib/app.jsx';
import { timeAgo } from '../lib/util.js';
import { Empty, Page } from '../components/ui.jsx';
import { ActionBar, FolderBar, MoveDialog, Pick, SYSTEM, useFolders } from '../components/Mailbox.jsx';

const statusOf = (n) => n.status || 'inbox';
function inView(n, view) {
  const s = statusOf(n);
  if (view === 'inbox') return s === 'inbox' && !n.folder_id;
  if (view === 'saved') return n.starred && s !== 'deleted';
  if (view === 'archive') return s === 'archived';
  if (view === 'trash') return s === 'deleted';
  return s === 'inbox' && n.folder_id === view;
}

export default function Notifications() {
  const { user, ask, toast } = useApp();
  const nav = useNavigate();
  const [rows] = useRows('notifications', { eq: { user_id: user.id }, order: ['created_at', 'desc'], limit: 500 }, [user.id]);
  const [tree] = useFolders();
  const [view, setView] = useState(() => sessionStorage.getItem('nn-note-view') || 'inbox');
  const [sel, setSel] = useState([]);
  const [moving, setMoving] = useState(false);
  useEffect(() => { try { sessionStorage.setItem('nn-note-view', view); } catch { /* ignore */ } setSel([]); }, [view]);
  useEffect(() => { if (!SYSTEM.some((s) => s.key === view) && tree.length && !tree.some((f) => f.id === view)) setView('inbox'); }, [tree, view]);

  const shown = rows.filter((n) => inView(n, view));
  useEffect(() => {
    const unread = shown.filter((r) => !r.read);
    if (unread.length) { const t = setTimeout(() => unread.forEach((r) => api.update('notifications', r.id, { read: true }).catch(() => {})), 1500); return () => clearTimeout(t); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, view]);

  const counts = {};
  rows.forEach((n) => [...SYSTEM.map((x) => x.key), ...tree.map((f) => f.id)].forEach((k) => {
    if (inView(n, k) && (k === 'trash' || !n.read)) counts[k] = (counts[k] || 0) + 1;
  }));
  const toggle = (id) => setSel((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const allSaved = sel.length > 0 && sel.every((id) => rows.find((r) => r.id === id)?.starred);

  async function act(patch, msg) {
    try { for (const id of sel) await api.update('notifications', id, { ...patch, read: true }); toast(msg); setSel([]); } catch (e) { toast(e.message); }
  }
  async function purge(ids = sel) {
    if (!ids.length || !(await ask(`Delete ${ids.length === 1 ? 'this notification' : ids.length + ' notifications'} forever?`, { ok: 'Delete forever', danger: true }))) return;
    try { for (const id of ids) await api.remove('notifications', id); toast('Deleted forever'); setSel([]); } catch (e) { toast(e.message); }
  }

  return (
    <Page title="Notifications" back>
      <FolderBar tree={tree} view={view} setView={setView} counts={counts} />
      <ActionBar count={sel.length} view={view} allSaved={allSaved}
        onSave={() => act({ starred: !allSaved }, allSaved ? 'Removed from Saved' : 'Saved ⭐')}
        onArchive={() => act({ status: 'archived', folder_id: null }, 'Archived')}
        onMove={() => setMoving(true)}
        onDelete={() => act({ status: 'deleted', folder_id: null }, 'Moved to Deleted items')}
        onRestore={() => act({ status: 'inbox', folder_id: null }, 'Back in the Inbox')}
        onPurge={() => purge()}
        onClear={() => setSel([])}
        onSelectAll={() => setSel(shown.map((n) => n.id))} />
      {view === 'trash' && shown.length > 0 && <div className="row mb"><span className="small muted grow">Deleted notifications stay here until you empty it.</span><button className="btn sm danger" onClick={() => purge(shown.map((n) => n.id))}>Empty Deleted items</button></div>}
      {shown.length === 0 ? <Empty icon="🔔">{view === 'inbox' ? 'Nothing new.' : 'Nothing in this folder.'}</Empty> : (
        <div className="card list">
          {shown.map((n) => (
            <div key={n.id} className="item" onClick={() => (sel.length ? toggle(n.id) : n.link && nav(n.link))}>
              <Pick on={sel.includes(n.id)} onToggle={() => toggle(n.id)} label={'Select ' + n.title} />
              <div style={{ width: 8, height: 8, minWidth: 8, borderRadius: 4, background: n.read ? 'transparent' : 'var(--teal)' }} />
              <div className="grow"><div className="t">{n.starred ? '⭐ ' : ''}{n.title}</div><div className="s">{n.body}</div></div>
              <div className="tiny muted">{timeAgo(n.created_at)}</div>
            </div>
          ))}
        </div>
      )}
      {moving && <MoveDialog tree={tree} onClose={() => setMoving(false)} onPick={(fid) => { setMoving(false); act({ status: 'inbox', folder_id: fid }, fid ? 'Moved to ' + (tree.find((f) => f.id === fid)?.name || 'folder') : 'Back in the Inbox'); }} />}
    </Page>
  );
}
