// Supabase Edge Function: Karin (or someone with the Team permission) creates a staff account with a role.
// Deploy: supabase functions deploy create-staff
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    // who is calling? (their sign-in token, checked by Supabase)
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return json({ error: 'Not signed in' }, 401);
    const { data: me } = await admin.from('profiles').select('role, active, staff_role').eq('id', user.id).single();
    let ok = me?.role === 'owner';
    if (!ok && me?.role === 'staff' && me.active && me.staff_role) {
      const { data: r } = await admin.from('roles').select('perms').eq('key', me.staff_role).single();
      ok = (r?.perms || []).includes('team');
    }
    if (!ok) return json({ error: 'You are not allowed to add team members' }, 403);

    const { email, password, full_name, phone, color, staff_role, title, departments, commission_pct, retail_commission_pct, bio } = await req.json();
    if (!email || !password || password.length < 8) return json({ error: 'Email and a password of 8+ characters are required' }, 400);
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name, phone } });
    if (error) return json({ error: error.message }, 400);
    const id = data.user.id;
    // the sign-up trigger made them a customer; turn them into a tech
    await admin.from('profiles').update({ role: 'staff', staff_role: staff_role || 'nail_tech', title: title || '', departments: departments || [], commission_pct: commission_pct || 0, retail_commission_pct: retail_commission_pct || 0, bio: bio || '', full_name, phone, color: color || '#e57399', active: true }).eq('id', id);
    await admin.from('clients').delete().eq('user_id', id);
    return json({ id });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
