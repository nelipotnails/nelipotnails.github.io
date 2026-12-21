// "Ask Karin": one chat thread per client. Clients talk to the salon; Karin and her techs answer.
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/backend/index.js';
import { useApp, useRows, useUrl } from '../lib/app.jsx';
import { thumbnail } from '../lib/media.js';
import { fmtTime, rand, timeAgo, waLink } from '../lib/util.js';
import { Avatar, Empty, FilePick, Page } from '../components/ui.jsx';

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

export function StaffInbox() {
  const nav = useNavigate();
  const [msgs] = useRows('messages', { order: ['created_at', 'desc'] });
  const [clients] = useRows('clients', { order: ['full_name'] });
  const [q, setQ] = useState('');
  const threads = [];
  const seen = new Set();
  msgs.forEach((m) => { if (!seen.has(m.client_id)) { seen.add(m.client_id); threads.push(m); } });
  const unread = (cid) => msgs.filter((m) => m.client_id === cid && m.sender === 'customer' && !m.read_at).length;
  const startable = q ? clients.filter((c) => c.user_id && !seen.has(c.id) && c.full_name.toLowerCase().includes(q.toLowerCase())) : [];
  return (
    <Page title="Ask Karin – chats">
      <input placeholder="Search or start a chat with a client…" value={q} onChange={(e) => setQ(e.target.value)} className="mb" />
      <div className="card list">
        {threads.filter((t) => !q || clients.find((c) => c.id === t.client_id)?.full_name.toLowerCase().includes(q.toLowerCase())).map((t) => {
          const c = clients.find((x) => x.id === t.client_id); const n = unread(t.client_id);
          return (
            <div className="item" key={t.client_id} onClick={() => nav('/inbox/' + t.client_id)}>
              <Avatar name={c?.full_name || '?'} teal />
              <div className="grow"><div className="t">{c?.full_name || 'Client'}</div><div className="s" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.sender === 'staff' ? 'You: ' : ''}{t.body || '📷 Picture'}</div></div>
              <div className="col" style={{ alignItems: 'flex-end', gap: 4 }}><span className="tiny muted">{timeAgo(t.created_at)}</span>{n > 0 && <span className="badge gold" style={{ margin: 0 }}>{n}</span>}</div>
            </div>
          );
        })}
        {startable.map((c) => <div className="item" key={c.id} onClick={() => nav('/inbox/' + c.id)}><Avatar name={c.full_name} /><div className="grow t">{c.full_name}</div><span className="small muted">Start chat</span></div>)}
        {threads.length === 0 && !q && <Empty icon="💬">No chats yet.</Empty>}
      </div>
    </Page>
  );
}

export function StaffThread() {
  const { id } = useParams();
  const nav = useNavigate();
  const [c] = useRows('clients', { eq: { id } }, [id]);
  const client = c[0];
  return (
    <Page title={client?.full_name?.split(' ')[0] || 'Chat'} back="/inbox" actions={client && <button className="btn sm" onClick={() => nav('/clients/' + id)}>Client card</button>}>
      {client && !client.user_id && <div className="demo-bar mb">This client doesn’t use the app yet – use WhatsApp instead: <a href={waLink(client.phone, 'Hi ' + client.full_name.split(' ')[0] + '!')} target="_blank" rel="noreferrer">{client.phone}</a></div>}
      <Thread clientId={id} asStaff />
    </Page>
  );
}
