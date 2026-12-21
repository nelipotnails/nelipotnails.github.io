// Live backend: Supabase (database, sign-in, file storage, realtime). Security is enforced by the
// row-level security rules in supabase/schema.sql, not by this file.
import { createClient } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { CONFIG } from '../../config.js';

// Links in sign-up and password emails: inside the Android app the page address is internal, so use the web address.
const SITE = () => (Capacitor.isNativePlatform() ? CONFIG.webUrl : window.location.origin + window.location.pathname);

const sb = createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
const BUCKET = 'media';
const urlCache = new Map();

function apply(query, q = {}) {
  if (q.eq) for (const [k, v] of Object.entries(q.eq)) query = v === null ? query.is(k, null) : query.eq(k, v);
  if (q.in) for (const [k, v] of Object.entries(q.in)) query = query.in(k, v);
  if (q.gte) for (const [k, v] of Object.entries(q.gte)) query = query.gte(k, v);
  if (q.lt) for (const [k, v] of Object.entries(q.lt)) query = query.lt(k, v);
  if (q.order) query = query.order(q.order[0], { ascending: (q.order[1] || 'asc') === 'asc' });
  if (q.limit) query = query.limit(q.limit);
  return query;
}
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

export const supabaseBackend = {
  mode: 'live',
  async ready() {},
  auth: {
    async getUser() { const { data } = await sb.auth.getUser(); return data.user ? { id: data.user.id, email: data.user.email } : null; },
    async signIn(email, password) { const d = must(await sb.auth.signInWithPassword({ email: email.trim(), password })); return { id: d.user.id, email: d.user.email }; },
    async signUp({ email, password, profile }) {
      const d = must(await sb.auth.signUp({ email: email.trim(), password, options: { data: profile, emailRedirectTo: SITE() } }));
      if (!d.session) throw new Error('Check your email to confirm your address, then sign in.');
      return { id: d.user.id, email: d.user.email };
    },
    async signOut() { await sb.auth.signOut(); },
    async resetPassword(email) { must(await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: SITE() })); },
    onChange(cb) { const { data } = sb.auth.onAuthStateChange((event) => cb(event)); return () => data.subscription.unsubscribe(); },
    async updatePassword(password) { must(await sb.auth.updateUser({ password })); },
    // An email link opened in the Android app: take the sign-in from the link.
    async fromLink(hash) {
      const p = new URLSearchParams(hash.replace(/^#/, ''));
      if (!p.get('access_token')) return null;
      must(await sb.auth.setSession({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token') }));
      return p.get('type');
    },
  },
  async select(table, q) { return must(await apply(sb.from(table).select('*'), q)); },
  async get(table, id) { return must(await sb.from(table).select('*').eq('id', id).maybeSingle()); },
  async insert(table, row) {
    const res = must(await sb.from(table).insert(row).select());
    return Array.isArray(row) ? res : res[0];
  },
  async update(table, id, patch) { return must(await sb.from(table).update(patch).eq('id', id).select().single()); },
  async upsert(table, rows) {
    for (let i = 0; i < rows.length; i += 500) must(await sb.from(table).upsert(rows.slice(i, i + 500), { onConflict: table === 'roles' ? 'key' : 'id' }));
    return rows.length;
  },
  async remove(table, id) { must(await sb.from(table).delete().eq('id', id)); },
  async rpc(name, args) {
    if (name === 'create_staff') {
      // Staff accounts are created by an Edge Function so that Karin's own session is not replaced.
      return must(await sb.functions.invoke('create-staff', { body: args }));
    }
    return must(await sb.rpc(name, args));
  },
  async upload(path, blob, contentType) {
    must(await sb.storage.from(BUCKET).upload(path, blob, { contentType: contentType || blob.type, upsert: true }));
    urlCache.delete(path);
    return path;
  },
  async getBlob(path) { return must(await sb.storage.from(BUCKET).download(path)); },
  async url(path) {
    if (!path) return '';
    if (path.startsWith('/') || path.startsWith('http')) return path;
    const hit = urlCache.get(path);
    if (hit && hit.exp > Date.now()) return hit.url;
    const d = must(await sb.storage.from(BUCKET).createSignedUrl(path, 3600));
    urlCache.set(path, { url: d.signedUrl, exp: Date.now() + 50 * 60 * 1000 });
    return d.signedUrl;
  },
  async removeFile(path) { await sb.storage.from(BUCKET).remove([path]); },
  subscribe(table, cb) {
    const ch = sb.channel('rt-' + table + '-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table }, () => cb())
      .subscribe();
    return () => sb.removeChannel(ch);
  },
};
