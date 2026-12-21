// "Ask Karin": one chat thread per client. Clients talk to the salon; Karin and her techs answer.
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/backend/index.js';
import { useApp, useRows, useUrl } from '../lib/app.jsx';
import { thumbnail } from '../lib/media.js';
import { fmtTime, rand, timeAgo, waLink } from '../lib/util.js';
import { Avatar, Empty, FilePick, Page } from '../components/ui.jsx';
import { ActionBar, FolderBar, MoveDialog, Pick, SYSTEM, useFolders } from '../components/Mailbox.jsx';

const NONE = '00000000-0000-0000-0000-000000000000';

function Bubble({ m, mine, staffNames }) {
  const img = useUrl(m.image_path);
  return (
    <div className={'bubble ' + (mine ? 'me' : 'them')}>
      {img && <img src={img} alt="Picture sent in chat" />}
      {m.body}
      <div className="tm">{m.sender === 'staff' && staffNames[m.sender_id] ? staffNames[m.sender_id] + ' · ' : ''}{fmtTime(m.created_at)}{mine && m.read_at ? ' · seen' : ''}</div>
    </div>
  );
}

function Thread({ clientId, asStaff }) {
  const { user, profile, toast } = useApp();
  const [msgs] = useRows('messages', { eq: { client_id: clientId || NONE }, order: ['created_at'] }, [clientId]);
  const [staff] = useRows('team');
  const staffNames = Object.fromEntries(staff.map((s) => [s.id, s.full_name.split(' ')[0]]));
  const [text, setText] = useState('');
  const end = useRef();
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs.length]);
  useEffect(() => {
    const unread = msgs.some((m) => !m.read_at && (asStaff ? m.sender === 'customer' : m.sender === 'staff'));
    if (unread) api.rpc('mark_thread_read', { thread: clientId }).catch(() => {});
  }, [msgs, asStaff, clientId]);

  async function send(image) {
    if (!text.trim() && !image) return;
    let image_path = null;
    if (image) { image_path = `chat/${clientId}/${rand()}.jpg`; await api.upload(image_path, await thumbnail(image, 1400), 'image/jpeg'); }
    const body = text.trim();
    await api.insert('messages', { client_id: clientId, sender: asStaff ? 'staff' : 'customer', sender_id: user.id, body, image_path, read_at: null });
    setText('');
    if (!asStaff) await api.rpc('notify_staff', { t: 'New message from ' + profile.full_name, b: body.slice(0, 80) || '📷 Picture', l: '/inbox/' + clientId }).catch(() => {});
    else {
      const c = await api.get('clients', clientId);
      if (c?.user_id) await api.insert('notifications', { user_id: c.user_id, title: 'Karin replied 💬', body: body.slice(0, 80) || '📷 Picture', link: '/chat', read: false });
    }
  }
  if (!clientId) return <Empty>Chat is not available for this account.</Empty>;
  return (
    <>
      <div className="chat">
        {msgs.length === 0 && <Empty icon="💬">{asStaff ? 'No messages yet.' : 'Ask Karin anything – colours, designs, aftercare or a quote. You can also send a picture of the nails you want!'}</Empty>}
        {msgs.map((m) => <Bubble key={m.id} m={m} mine={asStaff ? m.sender === 'staff' : m.sender === 'customer'} staffNames={staffNames} />)}
        <div ref={end} />
      </div>
      <div className="composer"><div className="inner">
        <FilePick accept="image/*" onFiles={([f]) => send(f).catch((e) => toast(e.message))} className="iconbtn">📷</FilePick>
        <input placeholder="Type a message…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} />
        <button className="btn gold" onClick={() => send()}>Send</button>
      </div></div>
    </>
  );
}

export function CustomerChat() {
  const { client, settings } = useApp();
  return (
    <Page title={`Ask ${settings.owner_name || 'Karin'}`}>
      <div className="row mb small muted"><Avatar name={settings.owner_name || 'Karin'} /> <div>{settings.owner_name || 'Karin'} usually replies within a few hours. For urgent changes on the day, please <a href={waLink(settings.whatsapp, 'Hi Karin!')} target="_blank" rel="noreferrer">WhatsApp</a>.</div></div>
      <Thread clientId={client?.id} asStaff={false} />
    </Page>
  );
}

// Karin's own filing of each client's chat (inbox, saved, archive, deleted items or a folder).
function useThreadStates() {
  const { user } = useApp();
  const [rows] = useRows('thread_states', { eq: { user_id: user.id } }, [user.id]);
  return rows;
}
async function fileThreads(user, states, clientIds, patch) {
  const at = new Date().toISOString();
  for (const cid of clientIds) {
    const s = states.find((x) => x.client_id === cid);
    if (s) await api.update('thread_states', s.id, { ...patch, updated_at: at });
    else await api.insert('thread_states', { user_id: user.id, client_id: cid, status: 'inbox', folder_id: null, starred: false, ...patch, updated_at: at });
  }
}
// A new message from the client brings an archived or deleted chat back to the Inbox.
function stateOf(states, cid, lastFromClient) {
  const s = states.find((x) => x.client_id === cid) || { status: 'inbox', folder_id: null, starred: false, updated_at: '1970-01-01' };
  if (s.status !== 'inbox' && lastFromClient && lastFromClient > s.updated_at) return { ...s, status: 'inbox', folder_id: null, starred: s.status === 'purged' ? false : s.starred };
  return s;
}
function inView(s, view) {
  if (s.status === 'purged') return false;
  if (view === 'inbox') return s.status === 'inbox' && !s.folder_id;
  if (view === 'saved') return s.starred && s.status !== 'deleted';
  if (view === 'archive') return s.status === 'archived';
  if (view === 'trash') return s.status === 'deleted';
  return s.status === 'inbox' && s.folder_id === view;
}
function placeOf(s, tree) {
  if (s.status === 'archived') return '🗄️ Archive';
  if (s.status === 'deleted') return '🗑️ Deleted';
  if (s.folder_id) return '📁 ' + (tree.find((f) => f.id === s.folder_id)?.name || 'Folder');
  return '';
}

export function StaffInbox() {
  const nav = useNavigate();
  const { user, ask, toast } = useApp();
  const [msgs] = useRows('messages', { order: ['created_at', 'desc'] });
  const [clients] = useRows('clients', { order: ['full_name'] });
  const states = useThreadStates();
  const [tree] = useFolders();
  const [view, setView] = useState(() => sessionStorage.getItem('nn-chat-view') || 'inbox');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState([]);
  const [moving, setMoving] = useState(false);
  useEffect(() => { try { sessionStorage.setItem('nn-chat-view', view); } catch { /* ignore */ } setSel([]); }, [view]);
  useEffect(() => { if (!SYSTEM.some((s) => s.key === view) && tree.length && !tree.some((f) => f.id === view)) setView('inbox'); }, [tree, view]);

  const threads = [];
  const seen = new Set();
  const lastFromClient = {};
  msgs.forEach((m) => {
    if (m.sender === 'customer' && !lastFromClient[m.client_id]) lastFromClient[m.client_id] = m.created_at;
    if (!seen.has(m.client_id)) { seen.add(m.client_id); threads.push(m); }
  });
  const unread = (cid) => msgs.filter((m) => m.client_id === cid && m.sender === 'customer' && !m.read_at).length;
  const st = (cid) => stateOf(states, cid, lastFromClient[cid]);
  const name = (cid) => clients.find((c) => c.id === cid)?.full_name || 'Client';

  const counts = {};
  threads.forEach((t) => {
    const s = st(t.client_id); const n = unread(t.client_id);
    [...SYSTEM.map((x) => x.key), ...tree.map((f) => f.id)].forEach((k) => {
      if (inView(s, k) && (k === 'trash' ? true : n > 0)) counts[k] = (counts[k] || 0) + 1;
    });
  });

  const shown = q
    ? threads.filter((t) => st(t.client_id).status !== 'purged' && name(t.client_id).toLowerCase().includes(q.toLowerCase()))
    : threads.filter((t) => inView(st(t.client_id), view));
  const startable = q ? clients.filter((c) => c.user_id && !seen.has(c.id) && c.full_name.toLowerCase().includes(q.toLowerCase())) : [];
  const toggle = (cid) => setSel((x) => (x.includes(cid) ? x.filter((y) => y !== cid) : [...x, cid]));
  const allSaved = sel.length > 0 && sel.every((cid) => st(cid).starred);

  async function act(patch, msg) {
    try { await fileThreads(user, states, sel, patch); toast(msg); setSel([]); } catch (e) { toast(e.message); }
  }
  async function purge() {
    if (!(await ask(`Delete ${sel.length === 1 ? 'this chat' : sel.length + ' chats'} forever from your mailbox? The client keeps their copy, and a new message from them will bring the chat back.`, { ok: 'Delete forever', danger: true }))) return;
    act({ status: 'purged', folder_id: null, starred: false }, 'Deleted forever');
  }
  async function emptyTrash() {
    const ids = threads.filter((t) => inView(st(t.client_id), 'trash')).map((t) => t.client_id);
    if (!ids.length || !(await ask(`Empty Deleted items (${ids.length})? These chats are removed from your mailbox for good.`, { ok: 'Empty', danger: true }))) return;
    try { await fileThreads(user, states, ids, { status: 'purged', folder_id: null, starred: false }); toast('Deleted items emptied'); } catch (e) { toast(e.message); }
  }

  return (
    <Page title="Ask Karin – chats">
      <FolderBar tree={tree} view={view} setView={setView} counts={counts} />
      <input placeholder="Search all chats or start a chat with a client…" value={q} onChange={(e) => setQ(e.target.value)} className="mb" />
      <ActionBar count={sel.length} view={q ? 'inbox' : view} allSaved={allSaved}
        onSave={() => act({ starred: !allSaved }, allSaved ? 'Removed from Saved' : 'Saved ⭐')}
        onArchive={() => act({ status: 'archived', folder_id: null }, 'Archived')}
        onMove={() => setMoving(true)}
        onDelete={() => act({ status: 'deleted', folder_id: null }, 'Moved to Deleted items')}
        onRestore={() => act({ status: 'inbox', folder_id: null }, 'Back in the Inbox')}
        onPurge={purge}
        onClear={() => setSel([])}
        onSelectAll={() => setSel(shown.map((t) => t.client_id))} />
      {!q && view === 'trash' && shown.length > 0 && <div className="row mb"><span className="small muted grow">Deleted chats stay here until you empty it.</span><button className="btn sm danger" onClick={emptyTrash}>Empty Deleted items</button></div>}
      <div className="card list">
        {shown.map((t) => {
          const n = unread(t.client_id); const s = st(t.client_id); const where = q ? placeOf(s, tree) : '';
          return (
            <div className="item" key={t.client_id} onClick={() => (sel.length ? toggle(t.client_id) : nav('/inbox/' + t.client_id))}>
              <Pick on={sel.includes(t.client_id)} onToggle={() => toggle(t.client_id)} label={'Select chat with ' + name(t.client_id)} />
              <Avatar name={name(t.client_id)} teal />
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="t">{s.starred ? '⭐ ' : ''}{name(t.client_id)}{where && <span className="tiny muted"> · {where}</span>}</div>
                <div className="s" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: n ? 600 : undefined }}>{t.sender === 'staff' ? 'You: ' : ''}{t.body || '📷 Picture'}</div>
              </div>
              <div className="col" style={{ alignItems: 'flex-end', gap: 4 }}><span className="tiny muted">{timeAgo(t.created_at)}</span>{n > 0 && <span className="badge gold" style={{ margin: 0 }}>{n}</span>}</div>
            </div>
          );
        })}
        {startable.map((c) => <div className="item" key={c.id} onClick={() => nav('/inbox/' + c.id)}><Avatar name={c.full_name} /><div className="grow t">{c.full_name}</div><span className="small muted">Start chat</span></div>)}
        {shown.length === 0 && !startable.length && <Empty icon="💬">{q ? 'No chats match.' : view === 'inbox' ? 'No chats in the Inbox.' : 'Nothing in this folder.'}</Empty>}
      </div>
      {moving && <MoveDialog tree={tree} onClose={() => setMoving(false)} onPick={(fid) => { setMoving(false); act({ status: 'inbox', folder_id: fid }, fid ? 'Moved to ' + (tree.find((f) => f.id === fid)?.name || 'folder') : 'Back in the Inbox'); }} />}
    </Page>
  );
}

export function StaffThread() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user, toast } = useApp();
  const [c] = useRows('clients', { eq: { id } }, [id]);
  const states = useThreadStates();
  const [tree] = useFolders();
  const [moving, setMoving] = useState(false);
  const client = c[0];
  const s = states.find((x) => x.client_id === id) || { status: 'inbox', starred: false, folder_id: null };
  async function file(patch, msg, leave) {
    try { await fileThreads(user, states, [id], patch); toast(msg); if (leave) nav('/inbox'); } catch (e) { toast(e.message); }
  }
  const where = placeOf(s, tree);
  return (
    <Page title={client?.full_name?.split(' ')[0] || 'Chat'} back="/inbox" actions={client && <button className="btn sm" onClick={() => nav('/clients/' + id)}>Client card</button>}>
      <div className="row mb" style={{ flexWrap: 'wrap', gap: 6 }}>
        {where && <span className="pill">{where}</span>}
        <button className="btn sm" onClick={() => file({ starred: !s.starred }, s.starred ? 'Removed from Saved' : 'Saved ⭐')}>{s.starred ? '☆ Unsave' : '⭐ Save'}</button>
        {s.status !== 'archived' && <button className="btn sm" onClick={() => file({ status: 'archived', folder_id: null }, 'Archived', true)}>🗄️ Archive</button>}
        <button className="btn sm" onClick={() => setMoving(true)}>📁 Move</button>
        {s.status === 'deleted' || s.status === 'archived'
          ? <button className="btn sm" onClick={() => file({ status: 'inbox', folder_id: null }, 'Back in the Inbox')}>📥 To Inbox</button>
          : <button className="btn sm danger" onClick={() => file({ status: 'deleted', folder_id: null }, 'Moved to Deleted items', true)}>🗑️ Delete</button>}
      </div>
      {client && !client.user_id && <div className="demo-bar mb">This client doesn’t use the app yet – use WhatsApp instead: <a href={waLink(client.phone, 'Hi ' + client.full_name.split(' ')[0] + '!')} target="_blank" rel="noreferrer">{client.phone}</a></div>}
      <Thread clientId={id} asStaff />
      {moving && <MoveDialog tree={tree} onClose={() => setMoving(false)} onPick={(fid) => { setMoving(false); file({ status: 'inbox', folder_id: fid }, fid ? 'Moved to ' + (tree.find((f) => f.id === fid)?.name || 'folder') : 'Back in the Inbox'); }} />}
    </Page>
  );
}
