// Settings → Backup & restore
import { useState } from 'react';
import { useApp } from '../../lib/app.jsx';
import { backupToOneDrive, makeBackup, readBackup, restoreBackup } from '../../lib/backup.js';
import { oneDriveAccount } from '../../lib/onedrive.js';
import { saveFile } from '../../lib/media.js';
import { fmtDateTime } from '../../lib/util.js';
import { FilePick, Toggle } from '../../components/ui.jsx';

export default function BackupPanel() {
  const { settings, saveSettings, toast, ask } = useApp();
  const [files, setFiles] = useState(false);
  const [busy, setBusy] = useState('');
  const [preview, setPreview] = useState(null);

  async function backup() {
    try {
      const b = await makeBackup({ includeFiles: files, onProgress: setBusy });
      await saveFile(b.blob, b.name);
      if (await oneDriveAccount().catch(() => null)) { setBusy('Saving to OneDrive…'); await backupToOneDrive(b, settings); }
      await saveSettings({ last_backup_at: new Date().toISOString() });
      toast(`Backup made: ${b.meta.rows} records${files ? `, ${b.meta.files} files` : ''}`);
    } catch (e) { toast(e.message); }
    setBusy('');
  }
  async function pick([file]) {
    try { setBusy('Reading backup…'); setPreview(await readBackup(file)); } catch (e) { toast(e.message); }
    setBusy('');
  }
  async function restore() {
    if (!(await ask(`Restore the backup from ${fmtDateTime(preview.meta.made_at)}? Records in the backup are put back as they were then; newer records stay.`, { ok: 'Restore', danger: true }))) return;
    try { const r = await restoreBackup(preview, { onProgress: setBusy }); toast(`Restored ${r.rows} records and ${r.files} files`); setPreview(null); }
    catch (e) { toast('Restore stopped: ' + e.message); }
    setBusy('');
  }
  const counts = preview ? Object.entries(preview.data).filter(([, v]) => v.length).map(([k, v]) => `${v.length} ${k.replace(/_/g, ' ')}`) : [];

  return (
    <div className="card mt col goldline" id="backup">
      <h2>💾 Backup & restore</h2>
      <div className="small muted">A backup is one .zip file with all clients, bookings, money, stock, settings and roles{files ? ', plus every photo, video, signature and slip' : ''}. It downloads to this device and, if OneDrive is connected, is saved in <b>{settings.onedrive_folder || 'Nelipot Nails and Beauty'}/Backups</b>.</div>
      <div className="small">Last backup: <b>{settings.last_backup_at ? fmtDateTime(settings.last_backup_at) : 'never'}</b></div>
      <label className="check"><input type="checkbox" checked={files} onChange={(e) => setFiles(e.target.checked)} />Include photos and files (bigger, slower)</label>
      <div className="row wrap">
        <button className="btn gold" disabled={!!busy} onClick={backup}>⬇ Make a backup now</button>
        <FilePick accept=".zip,application/zip" onFiles={pick} className="btn">⬆ Restore from a backup…</FilePick>
      </div>
      <Toggle checked={settings.auto_backup !== false} onChange={async (v) => { await saveSettings({ auto_backup: v }); toast(v ? 'Weekly backup to OneDrive is on' : 'Weekly backup is off'); }} label="Automatic weekly backup to OneDrive (data only)" />
      {busy && <div className="small st-wait">{busy}</div>}
      {preview && (
        <div className="card col">
          <b>Backup from {fmtDateTime(preview.meta.made_at)}</b>
          <div className="small muted">{preview.meta.rows} records · {preview.files.length} files · made in {preview.meta.mode} mode</div>
          <div className="tiny">{counts.join(' · ')}</div>
          <div className="tiny muted">Sign-in accounts are kept by Supabase, so team members and clients don’t need to register again. Nothing in the app is deleted by a restore.</div>
          <div className="row"><button className="btn danger" disabled={!!busy} onClick={restore}>Restore this backup</button><button className="btn" onClick={() => setPreview(null)}>Cancel</button></div>
        </div>
      )}
    </div>
  );
}
