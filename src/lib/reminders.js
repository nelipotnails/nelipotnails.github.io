// Appointment reminders. On the live system the database sends them every hour (supabase/push.sql);
// this in-app version sends any that are due whenever someone who manages bookings opens the app,
// so reminders still go out if the server schedule is not set up (and in the demo).
import { api } from './backend/index.js';
import { fmtDate, fmtTime } from './util.js';

export const fillTemplate = (t, a, client) => (t || '').replace('{name}', (client?.full_name || '').split(' ')[0]).replace('{when}', `${fmtDate(a.start_at)} at ${fmtTime(a.start_at)}`).replace('{services}', a.service_names || 'your treatment');

export async function sendDueReminders(settings) {
  const now = Date.now();
  const h1 = Number(settings.reminder_hours || 24) * 36e5, h2 = Number(settings.reminder2_hours || 0) * 36e5;
  const appts = (await api.select('appointments', { eq: { status: 'confirmed' } })).filter((a) => new Date(a.start_at) > now);
  const clients = await api.select('clients');
  let sent = 0;
  for (const a of appts) {
    const left = new Date(a.start_at) - now;
    const c = clients.find((x) => x.id === a.client_id);
    const first = !a.reminded_at && left <= h1, second = h2 && !a.reminded2_at && left <= h2;
    if (!first && !second) continue;
    if (c?.user_id) {
      await api.insert('notifications', { user_id: c.user_id, title: second && !first ? `See you in ${Math.max(1, Math.round(left / 36e5))} hours 💅` : 'Reminder: your appointment 💅', body: `${fmtDate(a.start_at)} at ${fmtTime(a.start_at)} – ${a.service_names}${a.location === 'client' ? ' (we come to you)' : ''}.`, link: '/my-bookings', read: false });
      sent++;
    }
    await api.update('appointments', a.id, { ...(first ? { reminded_at: new Date().toISOString() } : {}), ...(second ? { reminded2_at: new Date().toISOString() } : {}) });
  }
  return sent;
}
