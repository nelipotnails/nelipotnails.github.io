// App state: who is signed in, their role/client record, the business settings, and shared helpers.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './backend/index.js';
import { allowed } from './permissions.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false); // opened a password-reset email link
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [client, setClient] = useState(null);
  const [perms, setPerms] = useState([]);
  const [settings, setSettings] = useState(null);
  const [toastMsg, setToast] = useState('');
  const [dialog, setDialog] = useState(null);
  const timer = useRef();
  // In-app replacement for window.confirm / window.prompt (those are blocked in some web views)
  const ask = useCallback((message, opts = {}) => new Promise((resolve) => setDialog({ message, ...opts, resolve })), []);

  const toast = useCallback((m) => { setToast(m); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 2800); }, []);

  const loadSettings = useCallback(async () => {
    const s = (await api.select('settings'))[0];
    setSettings(s || {});
  }, []);

  const loadUser = useCallback(async () => {
    const u = await api.auth.getUser();
    setUser(u);
    if (!u) { setProfile(null); setClient(null); return; }
    const p = (await api.select('profiles', { eq: { id: u.id } }))[0] || { id: u.id, role: 'customer', full_name: u.email };
    if (p.role === 'tech') p.role = 'staff';
    setProfile(p);
    if (p.role === 'staff') setPerms((await api.select('roles', { eq: { key: p.staff_role || 'nail_tech' } }))[0]?.perms || []);
    else setPerms([]);
    if (p.role === 'customer') setClient((await api.select('clients', { eq: { user_id: u.id } }))[0] || null);
    else setClient(null);
  }, []);

  useEffect(() => {
    (async () => {
      await api.ready();
      await Promise.all([loadSettings(), loadUser()]);
      setReady(true);
    })().catch((e) => { console.error(e); setReady(true); });
    const off = api.auth.onChange((event) => { if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      // an email link left its sign-in details in the address: tidy it so the app opens on Home
      if (/access_token=/.test(window.location.hash)) window.location.replace(window.location.pathname + window.location.search + '#/');
      loadUser();
    });
    const off2 = api.subscribe('settings', loadSettings);
    const off3 = api.subscribe('roles', loadUser);
    return () => { off(); off2(); off3(); };
  }, [loadSettings, loadUser]);

  const role = profile?.role || 'guest';
  const value = useMemo(() => ({
    ready, user, profile, client, settings, role,
    isOwner: role === 'owner', isStaff: role === 'owner' || role === 'staff', isCustomer: role === 'customer', perms,
    can: (key) => role === 'owner' || (key === 'prices' && settings?.price_list_visible === false && role !== 'staff' ? false : allowed(settings, role, key, perms)),
    recovery, setRecovery,
    reloadUser: loadUser, reloadSettings: loadSettings, toast, ask,
    async saveSettings(patch) { const s = await api.update('settings', settings.id, patch); setSettings(s); return s; },
  }), [ready, user, profile, client, settings, role, perms, loadUser, loadSettings, toast, ask, recovery]);

  return (
    <Ctx.Provider value={value}>
      {children}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
      {dialog && <AskDialog d={dialog} close={(v) => { dialog.resolve(v); setDialog(null); }} />}
    </Ctx.Provider>
  );
}

// Loads rows and reloads when the table changes (realtime). Returns [rows, reload, loading].
export function useRows(table, query = {}, deps = []) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(query);
  const load = useCallback(async () => {
    try { setRows(await api.select(table, JSON.parse(key))); } catch (e) { console.warn(table, e.message); setRows([]); }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, key, ...deps]);
  useEffect(() => { load(); return api.subscribe(table, load); }, [load, table]);
  return [rows, load, loading];
}

// Resolves a storage path to a displayable URL.
export function useUrl(path) {
  const [url, setUrl] = useState('');
  useEffect(() => { let on = true; api.url(path).then((u) => on && setUrl(u)).catch(() => {}); return () => { on = false; }; }, [path]);
  return url;
}

function AskDialog({ d, close }) {
  const [val, setVal] = useState(d.value ?? '');
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && close(d.input ? null : false)}>
      <div className="modal" role="alertdialog" aria-label={d.message} style={{ maxWidth: 420 }}>
        <p style={{ marginTop: 0, fontSize: '1rem' }}>{d.message}</p>
        {d.input && <input autoFocus value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && close(val)} />}
        <div className="row mt" style={{ justifyContent: 'flex-end' }}>
          <button className="btn" onClick={() => close(d.input ? null : false)}>{d.cancel || 'Cancel'}</button>
          <button className={'btn ' + (d.danger ? 'danger' : 'gold')} onClick={() => close(d.input ? val : true)}>{d.ok || 'Yes'}</button>
        </div>
      </div>
    </div>
  );
}
