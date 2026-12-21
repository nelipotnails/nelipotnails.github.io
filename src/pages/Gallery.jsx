import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/backend/index.js';
import { useApp, useRows, useUrl } from '../lib/app.jsx';
import { watermarkPhoto, watermarkVideo, thumbnail, saveFile } from '../lib/media.js';
import { backupMedia, oneDriveAccount } from '../lib/onedrive.js';
import { fmtDate, timeAgo, safeName, rand, NONE } from '../lib/util.js';
import { Empty, Field, FilePick, Img, Modal, Page } from '../components/ui.jsx';

export default function Gallery() {
  const { isStaff, client, can } = useApp();
  const [params] = useSearchParams();
  const [albums, reloadAlbums] = useRows('albums', { order: ['sort'] });
  const [media] = useRows('media', { order: ['created_at', 'desc'] });
  const [clients] = useRows('clients', isStaff ? { order: ['full_name'] } : { eq: { id: NONE } }, [isStaff]);
  const [team] = useRows('team');
  const [filter, setFilter] = useState(params.get('client') ? 'client:' + params.get('client') : params.get('staff') ? 'staff:' + params.get('staff') : 'all');
  const [open, setOpen] = useState(null);
  const [upload, setUpload] = useState(params.get('upload') ? { client_id: params.get('client') || '' } : false);
  const artists = team.filter((t) => media.some((m) => m.staff_id === t.id));
  const [manage, setManage] = useState(false);

  const visible = useMemo(() => media.filter((m) => {
    if (!isStaff && !(m.visibility === 'public' || m.client_id === client?.id)) return false;
    if (filter === 'all') return true;
    if (filter === 'mine') return m.client_id === client?.id;
    if (filter.startsWith('client:')) return m.client_id === filter.slice(7);
    if (filter.startsWith('staff:')) return m.staff_id === filter.slice(6);
    if (filter === 'ba') return !!m.before_path;
    return m.album_id === filter;
  }), [media, filter, isStaff, client]);

  return (
    <Page title="Gallery" actions={isStaff && can('gallery_upload') && <div className="row gap-s"><button className="btn sm" onClick={() => setManage(true)}>Albums</button><button className="btn sm gold" onClick={() => setUpload({})}>＋ Upload</button></div>}>
      <div className="chips mb">
        <span className={'chip' + (filter === 'all' ? ' on' : '')} onClick={() => setFilter('all')}>All</span>
        {!isStaff && client && <span className={'chip' + (filter === 'mine' ? ' on' : '')} onClick={() => setFilter('mine')}>💖 My nails</span>}
        {albums.map((a) => <span key={a.id} className={'chip' + (filter === a.id ? ' on' : '')} onClick={() => setFilter(a.id)}>{a.name}</span>)}
        {media.some((m) => m.before_path) && <span className={'chip' + (filter === 'ba' ? ' on' : '')} onClick={() => setFilter('ba')}>Before & after</span>}
        {artists.map((t) => <span key={t.id} className={'chip' + (filter === 'staff:' + t.id ? ' on' : '')} onClick={() => setFilter('staff:' + t.id)}><span style={{ color: t.color }}>●</span> {t.full_name.split(' ')[0]}</span>)}
        {filter.startsWith('client:') && <span className="chip on">{clients.find((c) => c.id === filter.slice(7))?.full_name}</span>}
      </div>
      {visible.length === 0 ? <Empty icon="💅">No photos here yet.</Empty> : (
        <div className="gallery">
          {visible.map((m) => (
            <div className="g" key={m.id} onClick={() => setOpen(m)}>
              <Img path={m.thumb_path || m.path} alt={m.caption} />
              {m.type === 'video' && <div className="play">▶</div>}
              {m.before_path && <span className="tag" style={{ left: 'auto', right: 6 }}>before/after</span>}
              {isStaff && m.visibility === 'client' && <span className="tag">🔒 client only</span>}
              {!isStaff && m.client_id === client?.id && <span className="tag">💖 yours</span>}
            </div>
          ))}
        </div>
      )}
      {open && <Viewer item={media.find((x) => x.id === open.id) || open} albums={albums} clients={clients} team={team} onClose={() => setOpen(null)} />}
      {upload && <Upload albums={albums} clients={clients} team={team} preset={upload} onClose={() => setUpload(false)} />}
      {manage && <Albums albums={albums} reload={reloadAlbums} onClose={() => setManage(false)} />}
    </Page>
  );
}

// Drag the handle to compare before and after
export function BeforeAfter({ before, after }) {
  const [x, setX] = useState(50);
  return (
    <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#000', userSelect: 'none' }}>
      <img src={after} alt="After" className="viewer-media" style={{ borderRadius: 0 }} draggable={false} />
      <div style={{ position: 'absolute', inset: 0, clipPath: `inset(0 ${100 - x}% 0 0)` }}><img src={before} alt="Before" className="viewer-media" style={{ borderRadius: 0 }} draggable={false} /></div>
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${x}%`, width: 3, background: 'var(--gold)', pointerEvents: 'none' }} />
      <span className="tag" style={{ position: 'absolute', left: 8, top: 8, background: 'rgba(0,0,0,.6)', padding: '2px 8px', borderRadius: 8, fontSize: '.75rem' }}>Before</span>
      <span className="tag" style={{ position: 'absolute', right: 8, top: 8, background: 'rgba(0,0,0,.6)', padding: '2px 8px', borderRadius: 8, fontSize: '.75rem' }}>After</span>
      <input type="range" min="0" max="100" value={x} onChange={(e) => setX(Number(e.target.value))} aria-label="Compare before and after" style={{ position: 'absolute', left: 0, right: 0, bottom: 8, width: '90%', margin: '0 5%' }} />
    </div>
  );
}

function Viewer({ item, albums, clients, team = [], onClose }) {
  const { isStaff, user, profile, client, toast, can, ask } = useApp();
  const isOwner = can('moderate');
  const nav = useNavigate();
  const url = useUrl(item.path);
  const beforeUrl = useUrl(item.before_path);
  const artist = team.find((t) => t.id === item.staff_id);
  const [comments] = useRows('comments', { eq: { media_id: item.id }, order: ['created_at'] }, [item.id]);
  const [text, setText] = useState('');
  const [edit, setEdit] = useState(false);
  const shown = comments.filter((c) => (c.status === 'approved' && can('comments')) || (user && c.user_id === user.id) || isStaff);
  const owner = clients.find((c) => c.id === item.client_id);

  async function download() {
    if (!user) { toast('Please sign in or register to download photos'); return; }
    const blob = await api.getBlob(item.path);
    const msg = await saveFile(blob, `Nelipot Nails - ${safeName(item.caption || 'nails')}.${item.type === 'video' ? item.ext || 'mp4' : 'jpg'}`);
    toast(msg);
  }
  async function send() {
    if (!text.trim()) return;
    await api.insert('comments', { media_id: item.id, user_id: user.id, author_name: profile.full_name, body: text.trim(), status: isOwner ? 'approved' : 'pending' });
    if (!isOwner) await api.rpc('notify_staff', { t: 'New comment to approve', b: `${profile.full_name}: ${text.trim().slice(0, 80)}`, l: '/comments' }).catch(() => {});
    setText('');
    toast(isOwner ? 'Comment posted' : 'Thanks! Your comment will show once Karin approves it.');
  }
  async function del() {
    if (!(await ask('Delete this photo/video from the app? The OneDrive backup is kept.', { ok: 'Delete', danger: true }))) return;
    await api.remove('media', item.id);
    api.removeFile(item.path); if (item.thumb_path) api.removeFile(item.thumb_path);
    toast('Deleted'); onClose();
  }

  return (
    <Modal title={item.caption || 'Nelipot Nails'} onClose={onClose} wide>
      {item.before_path && beforeUrl && url ? <BeforeAfter before={beforeUrl} after={url} /> : item.type === 'video' ? <video className="viewer-media" src={url} controls playsInline poster="" controlsList="nodownload" /> : <img className="viewer-media" src={url} alt={item.caption} />}
      <div className="row between mt wrap">
        <div className="small muted">{artist && <>by <a onClick={() => { onClose(); nav('/team/' + artist.id); }} style={{ cursor: 'pointer', color: artist.color }}>{artist.full_name}</a> · </>}{albums.find((a) => a.id === item.album_id)?.name} · {fmtDate(item.created_at)}{!isStaff && item.client_id === client?.id ? ' · 💖 your nails' : ''}</div>
        <button className="btn sm teal" onClick={download}>⬇ Download</button>
      </div>
      {isStaff && can('clients_view') && (
        <div className="card mt small">
          <div className="row between wrap">
            <div>{owner ? <>Client: <a onClick={() => { onClose(); nav('/clients/' + owner.id); }} style={{ cursor: 'pointer' }}><b>{owner.full_name}</b></a> · {owner.phone}</> : 'No client linked'}
              <div className="muted">{item.visibility === 'public' ? '🌍 Everyone can see this' : '🔒 Only this client can see this'} · {item.backed_up ? '☁️ Backed up to OneDrive' : '⏳ Not backed up yet'}</div></div>
            <div className="row gap-s">{can('gallery_upload') && <button className="btn sm" onClick={() => setEdit(true)}>Edit</button>}{isOwner && <button className="btn sm danger" onClick={del}>Delete</button>}</div>
          </div>
        </div>
      )}
      <h3 className="mt">Comments</h3>
      <div className="col gap-s">
        {shown.length === 0 && <div className="muted small">No comments yet – be the first!</div>}
        {shown.map((c) => (
          <div key={c.id} className="card" style={{ padding: 10 }}>
            <div className="row between small"><b>{c.author_name}</b><span className="muted tiny">{timeAgo(c.created_at)}</span></div>
            <div>{c.body}</div>
            {c.status !== 'approved' && <div className="tiny st-wait">{c.status === 'pending' ? '⏳ Waiting for Karin’s approval' : 'Not approved'}</div>}
          </div>
        ))}
      </div>
      {!user ? <div className="small muted mt"><a onClick={() => nav('/login')} style={{ cursor: 'pointer' }}>Sign in</a> to comment or download.</div> : <div className="row mt">
        <input placeholder="Write a comment…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} />
        <button className="btn gold" onClick={send}>Post</button>
      </div>}
      {edit && <EditMedia item={item} albums={albums} clients={clients} team={team} onClose={() => setEdit(false)} />}
    </Modal>
  );
}

function EditMedia({ item, albums, clients, team, onClose }) {
  const { toast } = useApp();
  const [f, setF] = useState({ caption: item.caption || '', album_id: item.album_id || '', client_id: item.client_id || '', staff_id: item.staff_id || '', visibility: item.visibility, services: item.services || '' });
  const save = async () => { await api.update('media', item.id, { ...f, client_id: f.client_id || null, album_id: f.album_id || null, staff_id: f.staff_id || null }); toast('Saved'); onClose(); };
  return (
    <Modal title="Edit photo details" onClose={onClose}>
      <MediaFields f={f} setF={setF} albums={albums} clients={clients} team={team} />
      <button className="btn gold block mt" onClick={save}>Save</button>
    </Modal>
  );
}

function MediaFields({ f, setF, albums, clients, team = [] }) {
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="col">
      <Field label="Caption"><input value={f.caption} onChange={set('caption')} placeholder="e.g. Teal glitter overlay" /></Field>
      <div className="form-grid">
        <Field label="Album"><select value={f.album_id} onChange={set('album_id')}><option value="">— choose —</option>{albums.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        <Field label="Client"><select value={f.client_id} onChange={set('client_id')}><option value="">— none —</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select></Field>
        <Field label="Work done by (portfolio)"><select value={f.staff_id} onChange={set('staff_id')}><option value="">— nobody —</option>{team.filter((t) => t.role === 'owner' || (t.departments || []).length).map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}</select></Field>
      </div>
      <Field label="Services done (optional)"><input value={f.services} onChange={set('services')} placeholder="e.g. Fill + nail art" /></Field>
      <Field label="Who can see it?">
        <select value={f.visibility} onChange={set('visibility')}>
          <option value="public">Everyone (gallery)</option>
          <option value="client">Only the linked client</option>
        </select>
      </Field>
    </div>
  );
}

function Upload({ albums, clients, team, preset = {}, onClose }) {
  const { user, settings, toast } = useApp();
  const [files, setFiles] = useState([]);
  const [before, setBefore] = useState(null);
  const [f, setF] = useState({ caption: '', album_id: albums[0]?.id || '', client_id: preset.client_id || '', staff_id: user.id, visibility: 'public', services: '' });
  const [prog, setProg] = useState(null);

  async function go() {
    if (!files.length) return;
    const wmText = settings.watermark_text || 'Nelipot Nails and Beauty';
    const od = await oneDriveAccount().catch(() => null);
    const created = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const id = rand();
      const isVideo = file.type.startsWith('video');
      setProg({ i, n: files.length, p: 0, label: isVideo ? 'Adding watermark to video (plays through once)…' : 'Adding watermark…' });
      let blob, thumb, ext;
      if (isVideo) {
        const r = await watermarkVideo(file, wmText, (p) => setProg((x) => ({ ...x, p })));
        blob = r.blob; thumb = r.thumb; ext = r.ext;
      } else {
        blob = await watermarkPhoto(file, wmText); thumb = await thumbnail(blob); ext = 'jpg';
      }
      setProg((x) => ({ ...x, p: 1, label: 'Uploading…' }));
      await api.upload(`media/${id}.${ext}`, blob, isVideo ? blob.type : 'image/jpeg');
      await api.upload(`thumbs/${id}.jpg`, thumb, 'image/jpeg');
      let before_path = null;
      if (before && !isVideo && i === 0) { before_path = `media/${id}-before.jpg`; await api.upload(before_path, await watermarkPhoto(before, wmText), 'image/jpeg'); }
      const row = await api.insert('media', { id, before_path, staff_id: f.staff_id || null, album_id: f.album_id || null, client_id: f.client_id || null, type: isVideo ? 'video' : 'photo', ext, path: `media/${id}.${ext}`, thumb_path: `thumbs/${id}.jpg`, caption: f.caption, services: f.services, visibility: f.visibility, uploaded_by: user.id, backed_up: false });
      created.push(row);
      if (od) {
        setProg((x) => ({ ...x, label: 'Backing up to OneDrive…' }));
        await backupMedia(row, { albums, clients, settings }).catch((e) => toast('OneDrive: ' + e.message));
      }
    }
    const c = clients.find((x) => x.id === f.client_id);
    if (c?.user_id) await api.insert('notifications', { user_id: c.user_id, title: 'New photos of your nails 💅', body: `${created.length} new ${created.length === 1 ? 'photo' : 'photos'} added to your gallery.`, link: '/gallery', read: false });
    toast(`${created.length} uploaded with watermark${od ? ' and backed up' : ''}`);
    onClose();
  }

  return (
    <Modal title="Upload photos & videos" onClose={() => !prog && onClose()}>
      {prog ? (
        <div className="col">
          <div>File {prog.i + 1} of {prog.n}: {prog.label}</div>
          <div className="progress"><div style={{ width: `${Math.round((prog.p || 0) * 100)}%` }} /></div>
          <div className="small muted">Please keep the app open.</div>
        </div>
      ) : (
        <div className="col">
          <div className="row wrap">
            <FilePick accept="image/*,video/*" multiple onFiles={(fs) => setFiles([...files, ...fs])} className="btn teal">📁 Choose files</FilePick>
            <FilePick accept="image/*" capture="environment" onFiles={(fs) => setFiles([...files, ...fs])}>📷 Camera</FilePick>
          </div>
          {files.length > 0 && <div className="small">{files.length} selected: {files.map((x) => x.name).join(', ')}</div>}
          <MediaFields f={f} setF={setF} albums={albums} clients={clients} team={team} />
          <div className="row wrap"><FilePick accept="image/*" onFiles={([b]) => setBefore(b)}>↔ {before ? 'Before photo: ' + before.name : 'Add a “before” photo (optional)'}</FilePick>{before && <a className="small" onClick={() => setBefore(null)} style={{ cursor: 'pointer' }}>remove</a>}</div>
          <div className="small muted">Every photo and video gets the Nelipot Nails watermark before it is saved. {f.client_id ? 'The client will get a notification.' : ''}</div>
          <button className="btn gold block" disabled={!files.length} onClick={go}>Upload {files.length || ''}</button>
        </div>
      )}
    </Modal>
  );
}

function Albums({ albums, reload, onClose }) {
  const { ask } = useApp();
  const [name, setName] = useState('');
  const add = async () => { if (!name.trim()) return; await api.insert('albums', { name: name.trim(), sort: albums.length + 1 }); setName(''); reload(); };
  const rename = async (a) => { const n = await ask('Album name', { input: true, value: a.name, ok: 'Save' }); if (n) { await api.update('albums', a.id, { name: n }); reload(); } };
  const del = async (a) => { if (await ask(`Delete album "${a.name}"? Photos stay in the gallery without an album.`, { ok: 'Delete', danger: true })) { await api.remove('albums', a.id); reload(); } };
  return (
    <Modal title="Albums" onClose={onClose}>
      <div className="small muted mb">Albums become sub-folders in the OneDrive backup.</div>
      <div className="list">
        {albums.map((a) => <div className="item" key={a.id}><div className="grow t">{a.name}</div><button className="btn sm" onClick={() => rename(a)}>Rename</button><button className="btn sm danger" onClick={() => del(a)}>✕</button></div>)}
      </div>
      <div className="row mt"><input placeholder="New album name" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn gold" onClick={add}>Add</button></div>
    </Modal>
  );
}
