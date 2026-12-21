// Backup & restore: all business data (and optionally all photos/files) in one .zip file.
import { api } from './backend/index.js';
import { DEMO, CONFIG } from '../config.js';
import { oneDriveAccount, putFile } from './onedrive.js';

// in restore order (parents before children)
export const TABLES = ['roles', 'settings', 'services', 'albums', 'clients', 'client_notes', 'indemnities', 'availability_rules', 'availability_exceptions',
  'group_bookings', 'appointments', 'waitlist', 'vouchers', 'package_templates', 'client_packages', 'sales', 'payments', 'expenses', 'purchases', 'cashups',
  'logbook', 'commission_payments', 'documents', 'media', 'comments', 'reviews', 'referrals', 'messages', 'qualifications', 'specials', 'broadcasts',
  'stock_items', 'stock_moves', 'order_items', 'profiles'];
const FILE_FIELDS = { media: ['path', 'thumb_path', 'before_path'], specials: ['image_path'], qualifications: ['cert_path'], profiles: ['photo_path'], indemnities: ['signature_path'],
  expenses: ['receipt_path'], purchases: ['receipt_path'], appointments: ['design_ref_path'], messages: ['image_path'] };

export async function makeBackup({ includeFiles = false, onProgress = () => {} } = {}) {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const data = {}; let n = 0;
  for (const t of TABLES) {
    onProgress(`Reading ${t}…`);
    try { data[t] = await api.select(t); } catch { data[t] = []; }
    n += data[t].length;
  }
  const meta = { app: CONFIG.appName, version: CONFIG.version, made_at: new Date().toISOString(), mode: DEMO ? 'demo' : 'live', rows: n, files: 0 };
  if (includeFiles) {
    const paths = new Set();
    Object.entries(FILE_FIELDS).forEach(([t, fields]) => (data[t] || []).forEach((r) => fields.forEach((f) => r[f] && !String(r[f]).startsWith('http') && paths.add(r[f]))));
    let i = 0;
    for (const p of paths) {
      onProgress(`Copying files ${++i} of ${paths.size}…`);
      try { const b = await api.getBlob(p); if (b) { zip.file('files/' + p, b); meta.files++; } } catch { /* missing file */ }
    }
  }
  zip.file('backup.json', JSON.stringify({ meta, data }));
  zip.file('README.txt', `Nelipot Nails and Beauty backup\nMade: ${meta.made_at}\nRecords: ${meta.rows}\nFiles: ${meta.files}\n\nRestore it in the app: Settings → Backup & restore → Restore from a backup.\nBuilt by The Butcher Apps – thebutchers.apps@gmail.com\n`);
  onProgress('Packing…');
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  const d = new Date(); const pad = (x) => String(x).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}h${pad(d.getMinutes())}`;
  return { blob, name: `Nelipot backup ${stamp}${includeFiles ? ' with photos' : ''}.zip`, meta };
}

export async function readBackup(file) {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(file);
  const j = zip.file('backup.json');
  if (!j) throw new Error('This is not a Nelipot backup file.');
  const { meta, data } = JSON.parse(await j.async('string'));
  const files = Object.keys(zip.files).filter((k) => k.startsWith('files/') && !zip.files[k].dir);
  return { meta, data, files, zip };
}

// Restores records (adds missing ones and puts changed ones back). Nothing is deleted.
export async function restoreBackup({ data, files, zip }, { onProgress = () => {} } = {}) {
  let done = 0;
  for (const t of TABLES) {
    let rows = data[t] || [];
    if (!rows.length) continue;
    onProgress(`Restoring ${t} (${rows.length})…`);
    if (t === 'roles' && !DEMO) rows = rows.map(({ id, ...r }) => r); // id is generated from key
    if (t === 'profiles') {
      // sign-in accounts live in Supabase Auth; only put back the details of people who still exist
      const existing = new Set((await api.select('profiles')).map((p) => p.id));
      for (const { id, email, created_at, ...r } of rows.filter((x) => existing.has(x.id))) await api.update('profiles', id, r); // eslint-disable-line no-unused-vars
      done += rows.length; continue;
    }
    if (t === 'settings') rows = rows.map((r) => ({ ...r, last_backup_at: r.last_backup_at || null }));
    await api.upsert(t, rows);
    done += rows.length;
  }
  let i = 0;
  for (const f of files) {
    onProgress(`Restoring files ${++i} of ${files.length}…`);
    const b = await zip.file(f).async('blob');
    await api.upload(f.slice(6), b, f.endsWith('.png') ? 'image/png' : f.endsWith('.mp4') ? 'video/mp4' : f.endsWith('.webm') ? 'video/webm' : 'image/jpeg');
  }
  return { rows: done, files: files.length };
}

export async function backupToOneDrive(backup, settings) {
  if (DEMO) { await api.insert('backup_log', { media_id: null, path: `${settings.onedrive_folder || 'Nelipot Nails and Beauty'}/Backups/${backup.name}`, ok: true }); return; }
  await putFile(`${settings.onedrive_folder || 'Nelipot Nails and Beauty'}/Backups/${backup.name}`, backup.blob);
}

// Weekly automatic backup (data only) to OneDrive, run when someone with Settings rights opens the app.
export async function autoBackupIfDue(settings, saveSettings) {
  if (!settings?.auto_backup) return null;
  const last = settings.last_backup_at ? new Date(settings.last_backup_at) : null;
  if (last && Date.now() - last < 7 * 864e5) return null;
  if (!(await oneDriveAccount().catch(() => null))) return null;
  const b = await makeBackup({ includeFiles: false });
  await backupToOneDrive(b, settings);
  await saveSettings({ last_backup_at: new Date().toISOString() });
  return b.name;
}
