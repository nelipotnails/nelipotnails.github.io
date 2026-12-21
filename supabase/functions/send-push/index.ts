// Supabase Edge Function: sends a phone push (Firebase Cloud Messaging v1) for a new notification row.
// Called by the database trigger in supabase/push.sql. Secrets needed (supabase secrets set …):
//   FCM_SERVICE_ACCOUNT  = the Firebase service-account JSON (one line)
//   PUSH_HOOK_SECRET     = any long random text, the same value as in push.sql
import { createClient } from 'npm:@supabase/supabase-js@2';
import { SignJWT, importPKCS8 } from 'npm:jose@5';

let cached: { token: string; exp: number } | null = null;
async function googleToken(sa: any) {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const key = await importPKCS8(sa.private_key, 'RS256');
  const jwt = await new SignJWT({ scope: 'https://www.googleapis.com/auth/firebase.messaging' })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).setIssuer(sa.client_email).setAudience('https://oauth2.googleapis.com/token')
    .setIssuedAt().setExpirationTime('1h').sign(key);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  const j = await r.json();
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return cached.token;
}

Deno.serve(async (req) => {
  if (req.headers.get('x-push-secret') !== Deno.env.get('PUSH_HOOK_SECRET')) return new Response('forbidden', { status: 403 });
  const { record } = await req.json(); // notifications row
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: tokens } = await admin.from('device_tokens').select('id, token').eq('user_id', record.user_id);
  if (!tokens?.length) return new Response('no devices');
  const sa = JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT')!);
  const access = await googleToken(sa);
  for (const t of tokens) {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
      method: 'POST', headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { token: t.token, notification: { title: record.title, body: record.body }, data: { link: record.link || '/' }, android: { priority: 'high' } } }),
    });
    if (r.status === 404 || r.status === 400) await admin.from('device_tokens').delete().eq('id', t.id); // app removed from phone
  }
  return new Response('sent');
});
