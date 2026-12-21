// Outlook-style mailbox pieces shared by staff chats and notifications:
// Inbox, Saved, Archive, Deleted items and your own folders with subfolders.
import { useMemo, useState } from 'react';
import { api } from '../lib/backend/index.js';
import { useApp, useRows } from '../lib/app.jsx';
import { Modal } from './ui.jsx';

export const SYSTEM = [
  { key: 'inbox', icon: '📥', name: 'Inbox' },
  { key: 'saved', icon: '⭐', name: 'Saved' },
  { key: 'archive', icon: '🗄️', name: 'Archive' },
  { key: 'trash', icon: '🗑️', name: 'Deleted items' },
];

// The current person's folders as a flat list in tree order, each with its depth.
export function useFolders() {
  const { user } = useApp();
  const [rows, reload] = useRows('mail_folders', { eq: { user_id: user?.id }, order: ['name'] }, [user?.id]);
  const tree = useMemo(() => {
    const kids = (pid) => rows.filter((f) => (f.parent_id || null) === pid).sort((a, b) => (a.sort - b.sort) || a.name.localeCompare(b.name));
    const out = [];
    const walk = (pid, depth) => kids(pid).forEach((f) => { out.push({ ...f, depth }); walk(f.id, depth + 1); });
    walk(null, 0);
    return out;
  }, [rows]);
  return [tree, reload];
}

// Ids of a folder and all its subfolders.
export function withSubfolders(tree, id) {
  const ids = new Set([id]);
  let grew = true;
  while (grew) { grew = false; tree.forEach((f) => { if (f.parent_id && ids.has(f.parent_id) && !ids.has(f.id)) { ids.add(f.id); grew = true; } }); }
  return ids;
}

export function viewName(view, tree) {
  const s = SYSTEM.find((x) => x.key === view);
  if (s) return s.icon + ' ' + s.name;
  const f = tree.find((x) => x.id === view);
  return f ? '📁 ' + f.name : '📥 Inbox';
}

// Folder list: system folders, then your own folders (indented by level).
// counts: { inbox: n, saved: n, …, [folderId]: n } shows a gold badge (unread or total).
function FolderList({ tree, view, counts = {}, onPick, manage }) {
  const { ask, toast, user } = useApp();
  async function add(parent) {
    const name = (await ask(parent ? `New subfolder in “${parent.name}”` : 'New folder name', { input: true, ok: 'Create' }))?.trim();
    if (!name) return;
    try { await api.insert('mail_folders', { user_id: user.id, name: name.slice(0, 60), parent_id: parent?.id || null }); } catch (e) { toast(e.message); }
  }
  async function rename(f) {
    const name = (await ask('Rename folder', { input: true, value: f.name, ok: 'Save' }))?.trim();
    if (name && name !== f.name) await api.update('mail_folders', f.id, { name: name.slice(0, 60) }).catch((e) => toast(e.message));
  }
  async function remove(f) {
    const subs = withSubfolders(tree, f.id).size - 1;
    const ok = await ask(`Delete the folder “${f.name}”${subs ? ` and its ${subs} subfolder${subs > 1 ? 's' : ''}` : ''}? Anything in ${subs ? 'them' : 'it'} goes back to the Inbox.`, { ok: 'Delete folder', danger: true });
    if (!ok) return;
    await api.remove('mail_folders', f.id).catch((e) => toast(e.message));
    if (view && withSubfolders(tree, f.id).has(view)) onPick('inbox');
  }
  const row = (key, icon, name, depth = 0, folder = null) => (
    <div key={key} className="item" style={{ paddingLeft: 12 + depth * 18, background: view === key ? 'var(--teal-glow)' : undefined }} onClick={() => onPick(key)}>
      <span>{icon}</span>
      <div className="grow t" style={{ color: view === key ? 'var(--teal)' : undefined }}>{name}</div>
      {counts[key] > 0 && <span className="badge gold" style={{ margin: 0 }}>{counts[key]}</span>}
      {manage && folder && (
        <div className="row" style={{ gap: 2 }} onClick={(e) => e.stopPropagation()}>
          <button className="iconbtn" title="New subfolder" aria-label={'New subfolder in ' + folder.name} onClick={() => add(folder)}>➕</button>
          <button className="iconbtn" title="Rename" aria-label={'Rename ' + folder.name} onClick={() => rename(folder)}>✏️</button>
          <button className="iconbtn" title="Delete folder" aria-label={'Delete folder ' + folder.name} onClick={() => remove(folder)}>🗑️</button>
        </div>
      )}
    </div>
  );
  return (
    <div className="list">
      {SYSTEM.map((s) => row(s.key, s.icon, s.name))}
      <div className="tiny muted" style={{ padding: '12px 12px 4px' }}>MY FOLDERS</div>
      {tree.map((f) => row(f.id, f.depth ? '↳📁' : '📁', f.name, f.depth, f))}
      {tree.length === 0 && <div className="small muted" style={{ padding: '4px 12px' }}>No folders yet.</div>}
      {manage && <div className="item" onClick={() => add(null)}><span>➕</span><div className="grow t">New folder</div></div>}
    </div>
  );
}

// The “📥 Inbox ▾” button and the folder chooser it opens.
export function FolderBar({ tree, view, setView, counts }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="row mb" style={{ gap: 8 }}>
        <button className="btn" onClick={() => setOpen(true)} aria-label="Choose folder">{viewName(view, tree)} ▾</button>
        <div className="chips grow">
          {SYSTEM.filter((s) => s.key !== view).map((s) => (
            <span key={s.key} className="chip" onClick={() => setView(s.key)}>{s.icon} {s.name}{counts?.[s.key] > 0 ? ` (${counts[s.key]})` : ''}</span>
          ))}
        </div>
      </div>
      {open && (
        <Modal title="Folders" onClose={() => setOpen(false)}>
          <FolderList tree={tree} view={view} counts={counts} manage onPick={(k) => { setView(k); setOpen(false); }} />
        </Modal>
      )}
    </>
  );
}

// “Move to folder” chooser. onPick(folderId or null for Inbox).
export function MoveDialog({ tree, onPick, onClose }) {
  return (
    <Modal title="Move to folder" onClose={onClose}>
      <div className="list">
        <div className="item" onClick={() => onPick(null)}><span>📥</span><div className="grow t">Inbox</div></div>
        {tree.map((f) => (
          <div key={f.id} className="item" style={{ paddingLeft: 12 + f.depth * 18 }} onClick={() => onPick(f.id)}>
            <span>{f.depth ? '↳📁' : '📁'}</span><div className="grow t">{f.name}</div>
          </div>
        ))}
        {tree.length === 0 && <div className="small muted" style={{ padding: 12 }}>You have no folders yet. Make one with “📥 Inbox ▾” → New folder.</div>}
      </div>
    </Modal>
  );
}

// Buttons for the selected items, matching the folder being viewed.
export function ActionBar({ count, view, allSaved, onSave, onArchive, onMove, onDelete, onRestore, onPurge, onClear, onSelectAll }) {
  if (!count) return null;
  const trash = view === 'trash';
  return (
    <div className="card mb" style={{ position: 'sticky', top: 64, zIndex: 5 }}>
      <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
        <b className="small" style={{ marginRight: 4 }}>{count} selected</b>
        {trash ? (
          <>
            <button className="btn sm" onClick={onRestore}>↩️ Restore</button>
            <button className="btn sm danger" onClick={onPurge}>Delete forever</button>
          </>
        ) : (
          <>
            <button className="btn sm" onClick={onSave}>{allSaved ? '☆ Unsave' : '⭐ Save'}</button>
            {view !== 'archive' && <button className="btn sm" onClick={onArchive}>🗄️ Archive</button>}
            {view === 'archive' && <button className="btn sm" onClick={onRestore}>📥 To Inbox</button>}
            <button className="btn sm" onClick={onMove}>📁 Move</button>
            <button className="btn sm danger" onClick={onDelete}>🗑️ Delete</button>
          </>
        )}
        <span className="grow" />
        <button className="btn sm" onClick={onSelectAll}>All</button>
        <button className="btn sm" onClick={onClear}>Cancel</button>
      </div>
    </div>
  );
}

// Round tick box used on each row.
export function Pick({ on, onToggle, label }) {
  return (
    <span role="checkbox" aria-checked={on} aria-label={label} tabIndex={0}
      onClick={(e) => { e.stopPropagation(); onToggle(); }}
      onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); onToggle(); } }}
      style={{ width: 22, height: 22, minWidth: 22, borderRadius: 11, border: '2px solid ' + (on ? 'var(--teal)' : 'var(--line)'), background: on ? 'var(--teal)' : 'transparent', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#000', fontSize: 13, cursor: 'pointer' }}>
      {on ? '✓' : ''}
    </span>
  );
}
