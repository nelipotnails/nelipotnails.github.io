// Demo backend: everything is stored in this browser (IndexedDB). Same interface as the live backend.
import * as idb from 'idb-keyval';

// IndexedDB with an in-memory fallback (some embedded browsers block storage)
const mem = new Map();
let idbOk = true;
const safe = (fn, fb) => async (...a) => { if (idbOk) { try { return await fn(...a); } catch { idbOk = false; } } return fb(...a); };
const get = safe(idb.get, (k) => mem.get(k));
const set = safe(idb.set, (k, v) => { mem.set(k, v); });
const del = safe(idb.del, (k) => { mem.delete(k); });
const keys = safe(idb.keys, () => [...mem.keys()]);
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return mem.get('ls:' + k) ?? null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { mem.set('ls:' + k, v); } }, del: (k) => { try { localStorage.removeItem(k); } catch { mem.delete('ls:' + k); } } };

const DB_KEY = 'nn-demo-db-v3';
let db = null;
let saving = null;
const listeners = new Map(); // table -> Set(cb)
const authListeners = new Set();
const urlCache = new Map();

const refCode = () => Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, 'X');
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36));
const now = () => new Date().toISOString();

async function load() {
  if (db) return db;
  db = (await get(DB_KEY)) || null;
  return db;
}
function persist() {
  clearTimeout(saving);
  saving = setTimeout(() => set(DB_KEY, db), 50);
}
function emit(table) {
  (listeners.get(table) || []).forEach((cb) => setTimeout(cb, 0));
  try { channel?.postMessage(table); } catch { /* ignore */ }
}
let channel = null;
try {
  channel = new BroadcastChannel('nn-demo');
  channel.onmessage = async (e) => { db = await get(DB_KEY); (listeners.get(e.data) || []).forEach((cb) => cb()); };
} catch { /* not supported */ }

function match(row, q = {}) {
  if (q.eq) for (const [k, v] of Object.entries(q.eq)) if ((row[k] ?? null) !== v) return false;
  if (q.in) for (const [k, arr] of Object.entries(q.in)) if (!arr.includes(row[k])) return false;
  if (q.gte) for (const [k, v] of Object.entries(q.gte)) if (!(row[k] >= v)) return false;
  if (q.lt) for (const [k, v] of Object.entries(q.lt)) if (!(row[k] < v)) return false;
  return true;
}

export const demoBackend = {
  mode: 'demo',
  async ready() {
    await load();
    if (!db) {
      const { buildSeed } = await import('../seed.js');
      db = { tables: {}, users: [] };
      await buildSeed(this);
      await set(DB_KEY, db);
    }
  },
  _raw() { return db; },
  _ensure(table) { db.tables[table] ||= []; return db.tables[table]; },

  // ---------- auth ----------
  auth: {
    async getUser() {
      await load();
      const id = ls.get('nn-demo-session');
      return db?.users.find((u) => u.id === id) ? { id, email: db.users.find((u) => u.id === id).email } : null;
    },
    async signIn(email, password) {
      const u = db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password);
      if (!u) throw new Error('Email or password is incorrect.');
      ls.set('nn-demo-session', u.id);
      authListeners.forEach((cb) => cb());
      return { id: u.id, email: u.email };
    },
    async signUp({ email, password, profile }) {
      if (db.users.some((x) => x.email.toLowerCase() === email.toLowerCase())) throw new Error('That email is already registered.');
      const id = uid();
      db.users.push({ id, email: email.trim(), password });
      await demoBackend._createAccount(id, email.trim(), profile);
      ls.set('nn-demo-session', id);
      persist();
      authListeners.forEach((cb) => cb());
      return { id, email };
    },
    async signOut() { ls.del('nn-demo-session'); authListeners.forEach((cb) => cb()); },
    async resetPassword() { return true; },
    async updatePassword() { return true; },
    async fromLink() { return null; },
    onChange(cb) { authListeners.add(cb); return () => authListeners.delete(cb); },
  },

  // Mirrors the database trigger in the live schema: new sign-up -> profile + client record.
  async _createAccount(id, email, profile = {}) {
    const role = profile.role || 'customer';
    this._ensure('profiles').push({ id, email, role, staff_role: profile.staff_role || null, title: profile.title || '', departments: profile.departments || [], commission_pct: Number(profile.commission_pct) || 0, retail_commission_pct: Number(profile.retail_commission_pct) || 0, full_name: profile.full_name || email, phone: profile.phone || '', bio: profile.bio || '', photo_path: '', active: true, color: profile.color || '#2ec4b6', created_at: now() });
    if (role === 'customer') {
      const clients = this._ensure('clients');
      const ref = profile.referral_code && clients.find((c) => c.referral_code === String(profile.referral_code).toUpperCase());
      const existing = clients.find((c) => c.email?.toLowerCase() === email.toLowerCase() && !c.user_id);
      if (existing) Object.assign(existing, { user_id: id, phone: existing.phone || profile.phone || '', popia_consent: !!profile.popia_consent, marketing_opt_in: !!profile.marketing_opt_in });
      else {
        const cid = uid();
        clients.push({ id: cid, user_id: id, full_name: profile.full_name || email, email, phone: profile.phone || '', birthday: profile.birthday || null, address: '', allergies: '', preferences: '', popia_consent: !!profile.popia_consent, marketing_opt_in: !!profile.marketing_opt_in, referral_code: refCode(), referred_by: ref?.id || null, created_at: now() });
        if (ref) this._ensure('referrals').push({ id: uid(), referrer_id: ref.id, referred_id: cid, status: 'pending', created_at: now() });
      }
    }
  },

  // ---------- data ----------
  async select(table, q = {}) {
    await load();
    // 'team' mirrors the public view: staff names, titles and photos only
    const src = table === 'team' ? (db.tables.profiles || []).filter((p) => ['owner', 'staff'].includes(p.role)).map(({ id, role, full_name, title, departments, bio, photo_path, color, active }) => ({ id, role, full_name, title, departments, bio, photo_path, color, active })) : (db.tables[table] || []);
    let rows = src.filter((r) => match(r, q)).map((r) => ({ ...r }));
    if (q.order) {
      const [col, dir = 'asc'] = q.order;
      rows.sort((a, b) => ((a[col] ?? '') > (b[col] ?? '') ? 1 : (a[col] ?? '') < (b[col] ?? '') ? -1 : 0) * (dir === 'desc' ? -1 : 1));
    }
    if (q.limit) rows = rows.slice(0, q.limit);
    return rows;
  },
  async get(table, id) { return (await this.select(table, { eq: { id } }))[0] || null; },
  async insert(table, row) {
    await load();
    const rows = (Array.isArray(row) ? row : [row]).map((r) => ({ id: uid(), created_at: now(), ...r }));
    this._ensure(table).push(...rows);
    persist(); emit(table);
    return Array.isArray(row) ? rows : rows[0];
  },
  async update(table, id, patch) {
    await load();
    const r = this._ensure(table).find((x) => x.id === id);
    if (!r) throw new Error('Record not found');
    const before = { ...r };
    Object.assign(r, patch);
    // mirrors the notify_waitlist database trigger
    if (table === 'appointments' && ['cancelled', 'declined'].includes(r.status) && ['requested', 'confirmed'].includes(before.status)) {
      const day = r.start_at.slice(0, 10);
      for (const w of this._ensure('waitlist').filter((x) => x.status === 'waiting' && x.date === day)) {
        const c = this._ensure('clients').find((x) => x.id === w.client_id);
        if (c?.user_id) this._ensure('notifications').push({ id: uid(), user_id: c.user_id, title: 'A spot opened up! 🎉', body: `There is now space on ${new Date(r.start_at).toLocaleString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}. Book it before it goes.`, link: '/book', read: false, created_at: now() });
        w.status = 'notified';
      }
      emit('notifications'); emit('waitlist');
    }
    persist(); emit(table);
    return { ...r };
  },
  async upsert(table, rows) {
    await load();
    const t = this._ensure(table);
    for (const r of rows) { const i = t.findIndex((x) => x.id === r.id); if (i >= 0) t[i] = { ...t[i], ...r }; else t.push({ ...r }); }
    persist(); emit(table); return rows.length;
  },
  async replaceAll(tables) { await load(); db.tables = tables; persist(); Object.keys(tables).forEach(emit); },
  async remove(table, id) {
    await load();
    db.tables[table] = this._ensure(table).filter((x) => x.id !== id);
    persist(); emit(table);
  },
  async rpc(name, args) {
    if (name === 'busy_slots') {
      return (db.tables.appointments || [])
        .filter((a) => ['requested', 'confirmed'].includes(a.status) && a.start_at < args.to && a.end_at > args.from)
        .map((a) => ({ staff_id: a.staff_id, start_at: a.start_at, end_at: a.end_at }));
    }
    if (name === 'notify_staff') {
      const roles = db.tables.roles || [];
      const owners = (db.tables.profiles || []).filter((p) => p.role === 'owner' || (p.role === 'staff' && p.active !== false && (roles.find((r) => r.key === p.staff_role)?.perms || []).some((c) => ['bookings_confirm', 'chat', 'moderate'].includes(c))));
      return this.insert('notifications', owners.map((o) => ({ user_id: o.id, title: args.t, body: args.b, link: args.l, read: false })));
    }
    if (name === 'cancel_my_appointment') return this.update('appointments', args.appt, { status: 'cancelled' });
    if (name === 'mark_thread_read') {
      const me = ls.get('nn-demo-session');
      const staff = (db.tables.profiles || []).find((p) => p.id === me)?.role !== 'customer';
      (db.tables.messages || []).filter((m) => m.client_id === args.thread && !m.read_at && m.sender === (staff ? 'customer' : 'staff')).forEach((m) => { m.read_at = now(); });
      persist(); emit('messages'); return null;
    }
    if (name === 'create_staff') {
      if (db.users.some((u) => u.email.toLowerCase() === args.email.toLowerCase())) throw new Error('That email is already registered.');
      const id = uid();
      db.users.push({ id, email: args.email, password: args.password });
      await this._createAccount(id, args.email, { ...args, role: 'staff' });
      persist(); emit('profiles');
      return id;
    }
    if (name === 'next_doc_number') {
      const st = db.tables.settings[0]; const k = { invoice: 'next_invoice_no', receipt: 'next_receipt_no', quote: 'next_quote_no' }[args.doc];
      const n = st[k] || 1; st[k] = n + 1; persist(); emit('settings');
      return { invoice: 'INV-', receipt: 'REC-', quote: 'QUO-' }[args.doc] + String(n).padStart(4, '0');
    }
    if (name === 'redeem_voucher') {
      const v = this._ensure('vouchers').find((x) => x.code === String(args.voucher_code).toUpperCase().trim());
      if (!v) throw new Error('Voucher not found');
      if (v.expires_on && v.expires_on < new Date().toISOString().slice(0, 10)) throw new Error('This voucher has expired');
      if (Number(args.amount) > Number(v.balance)) throw new Error(`Voucher balance is only R${v.balance}`);
      v.balance = Number(v.balance) - Number(args.amount); persist(); emit('vouchers'); return { ...v };
    }
    if (name === 'use_package_session') {
      const p = this._ensure('client_packages').find((x) => x.id === args.pkg);
      if (!p || p.sessions_left <= 0 || (p.expires_on && p.expires_on < new Date().toISOString().slice(0, 10))) throw new Error('No sessions left on this package');
      p.sessions_left -= 1; persist(); emit('client_packages'); return { ...p };
    }
    if (name === 'apply_referral_reward') {
      const r = this._ensure('referrals').find((x) => x.referred_id === args.referred && x.status === 'pending');
      if (!r) return null;
      const val = Number(db.tables.settings[0].referral_reward_value) || 50;
      const exp = new Date(Date.now() + 180 * 864e5).toISOString().slice(0, 10);
      const v = await this.insert('vouchers', { code: 'REF' + refCode().slice(0, 5), value: val, balance: val, client_id: r.referrer_id, recipient_name: '', source: 'referral', expires_on: exp, note: 'Thank you for referring a friend' });
      r.status = 'rewarded'; r.voucher_id = v.id;
      const c = this._ensure('clients').find((x) => x.id === r.referrer_id);
      if (c?.user_id) await this.insert('notifications', { user_id: c.user_id, title: 'You earned a reward! 🎁', body: `Your friend had their first visit – here is a R${val} voucher.`, link: '/wallet', read: false });
      persist(); emit('referrals'); return null;
    }
    if (name === 'my_commission') {
      const me = ls.get('nn-demo-session'); const p = this._ensure('profiles').find((x) => x.id === me) || {};
      const inR = (d) => d.slice(0, 10) >= args.from && d.slice(0, 10) <= args.to;
      const appts = this._ensure('appointments'); const sales = this._ensure('sales');
      const pays = this._ensure('payments').filter((x) => inR(x.created_at || ''));
      const services = pays.filter((x) => ['payment', 'deposit'].includes(x.kind) && !['Voucher', 'Package'].includes(x.method) && appts.find((a) => a.id === x.appointment_id)?.staff_id === me).reduce((t, x) => t + Number(x.amount), 0);
      const retail = pays.filter((x) => x.kind === 'retail' && sales.find((y) => y.id === x.sale_id)?.staff_id === me).reduce((t, x) => t + Number(x.amount), 0);
      return [{ services, retail, commission: Math.round((services * (p.commission_pct || 0) + retail * (p.retail_commission_pct || 0))) / 100 }];
    }
    throw new Error('Unknown function ' + name);
  },

  // ---------- files ----------
  async upload(path, blob) { await set('blob:' + path, blob); urlCache.delete(path); return path; },
  async getBlob(path) { return get('blob:' + path); },
  async url(path) {
    if (!path) return '';
    if (path.startsWith('/') || path.startsWith('http') || path.startsWith('data:')) return path;
    if (urlCache.has(path)) return urlCache.get(path);
    const b = await get('blob:' + path);
    if (!b) return '';
    const u = URL.createObjectURL(b);
    urlCache.set(path, u);
    return u;
  },
  async removeFile(path) { await del('blob:' + path); urlCache.delete(path); },

  subscribe(table, cb) {
    if (table === 'team') table = 'profiles';
    if (!listeners.has(table)) listeners.set(table, new Set());
    listeners.get(table).add(cb);
    return () => listeners.get(table).delete(cb);
  },

  async resetDemo() {
    for (const k of await keys()) if (String(k).startsWith('blob:') || k === DB_KEY) await del(k);
    ls.del('nn-demo-session');
    db = null;
  },
};
