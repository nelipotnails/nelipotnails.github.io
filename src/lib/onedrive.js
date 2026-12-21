// OneDrive backup through Microsoft Graph. Karin signs in to her Microsoft account once (Settings),
// then every photo/video is copied to OneDrive/<folder>/Albums/<album name>/.
import { CONFIG, DEMO } from '../config.js';
import { api } from './backend/index.js';
import { photoWithCaption } from './media.js';
import { fmtDate, safeName } from './util.js';

const SCOPES = ['Files.ReadWrite'];
const demoStore = { v: null, get() { try { return localStorage.getItem('nn-demo-onedrive'); } catch { return this.v; } }, set(x) { try { x ? localStorage.setItem('nn-demo-onedrive', x) : localStorage.removeItem('nn-demo-onedrive'); } catch { this.v = x; } } };
let msal = null;

async function client() {
  if (!CONFIG.msClientId) throw new Error('OneDrive is not set up yet: add VITE_MS_CLIENT_ID (see README, step 4).');
  if (!msal) {
    const { PublicClientApplication } = await import('@azure/msal-browser');
    msal = new PublicClientApplication({
      auth: { clientId: CONFIG.msClientId, authority: 'https://login.microsoftonline.com/common', redirectUri: window.location.origin + window.location.pathname },
      cache: { cacheLocation: 'localStorage' },
    });
    await msal.initialize();
    await msal.handleRedirectPromise().catch(() => null);
  }
  return msal;
}

export async function connectOneDrive() {
  if (DEMO) { demoStore.set('karin@outlook.com'); return 'karin@outlook.com'; }
  const m = await client();
  const r = await m.loginPopup({ scopes: SCOPES, prompt: 'select_account' });
  m.setActiveAccount(r.account);
  return r.account.username;
}
export async function disconnectOneDrive() {
  if (DEMO) { demoStore.set(null); return; }
  const m = await client(); const a = m.getActiveAccount() || m.getAllAccounts()[0];
  if (a) await m.logoutPopup({ account: a }).catch(() => m.clearCache());
}
export async function oneDriveAccount() {
  if (DEMO) return demoStore.get();
  if (!CONFIG.msClientId) return null;
  const m = await client(); const a = m.getActiveAccount() || m.getAllAccounts()[0];
  return a?.username || null;
}
async function token() {
  const m = await client(); const account = m.getActiveAccount() || m.getAllAccounts()[0];
  if (!account) throw new Error('Connect OneDrive first (Settings → OneDrive backup).');
  try { return (await m.acquireTokenSilent({ scopes: SCOPES, account })).accessToken; }
  catch { return (await m.acquireTokenPopup({ scopes: SCOPES, account })).accessToken; }
}

const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
export async function putFile(path, blob) {
  const t = await token();
  const base = `https://graph.microsoft.com/v1.0/me/drive/root:/${enc(path)}`;
  if (blob.size < 4 * 1024 * 1024) {
    const r = await fetch(base + ':/content', { method: 'PUT', headers: { Authorization: `Bearer ${t}`, 'Content-Type': blob.type || 'application/octet-stream' }, body: blob });
    if (!r.ok) throw new Error('OneDrive upload failed (' + r.status + ')');
    return;
  }
  const s = await fetch(base + ':/createUploadSession', { method: 'POST', headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': 'replace' } }) });
  if (!s.ok) throw new Error('OneDrive upload failed (' + s.status + ')');
  const { uploadUrl } = await s.json();
  const CH = 320 * 1024 * 10; // 3.2 MB, a multiple of 320 KB as Graph requires
  for (let i = 0; i < blob.size; i += CH) {
    const part = blob.slice(i, Math.min(i + CH, blob.size));
    const r = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Range': `bytes ${i}-${i + part.size - 1}/${blob.size}` }, body: part });
    if (!r.ok && r.status !== 202) throw new Error('OneDrive upload failed (' + r.status + ')');
  }
}

// Backs up one media item. Photos get the caption and client details printed below the picture;
// videos get a matching .txt file next to them.
export async function backupMedia(item, { albums, clients, settings }) {
  const album = albums.find((a) => a.id === item.album_id)?.name || 'Unsorted';
  const client = clients.find((c) => c.id === item.client_id);
  const root = settings.onedrive_folder || 'Nelipot Nails and Beauty';
  const base = `${safeName(fmtDate(item.created_at).replace(/,/g, ''))} ${safeName(item.caption || item.type)} ${item.id.slice(0, 6)}`;
  const folder = `${root}/Albums/${safeName(album)}`;
  const lines = [item.caption || 'Nelipot Nails', client ? `Client: ${client.full_name}${client.phone ? ' · ' + client.phone : ''}` : 'Client: —', `Date: ${fmtDate(item.created_at)}${item.services ? ' · ' + item.services : ''}`];
  if (DEMO) {
    await api.insert('backup_log', { media_id: item.id, path: `${folder}/${base}.${item.type === 'video' ? item.ext || 'mp4' : 'jpg'}`, ok: true });
    await api.update('media', item.id, { backed_up: true });
    return;
  }
  const blob = await api.getBlob(item.path);
  if (item.type === 'photo') {
    await putFile(`${folder}/${base}.jpg`, await photoWithCaption(blob, lines));
  } else {
    await putFile(`${folder}/${base}.${item.ext || 'mp4'}`, blob);
    await putFile(`${folder}/${base}.txt`, new Blob([lines.join('\r\n')], { type: 'text/plain' }));
  }
  await api.insert('backup_log', { media_id: item.id, path: `${folder}/${base}`, ok: true });
  await api.update('media', item.id, { backed_up: true });
}

export async function backupPending(ctx, onProgress = () => {}) {
  const pending = (await api.select('media', { eq: { backed_up: false } }));
  let done = 0, failed = 0;
  for (const m of pending) {
    try { await backupMedia(m, ctx); done++; } catch (e) { failed++; console.warn(e); }
    onProgress(done + failed, pending.length);
  }
  return { done, failed, total: pending.length };
}
