// Bookings → Reminders: tomorrow's (or any day's) clients, which ones got an app reminder, WhatsApp for the rest.
import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/backend/index.js';
import { useApp, useRows } from '../../lib/app.jsx';
import { fillTemplate } from '../../lib/reminders.js';
import { addDays, fmtDate, fmtTime, startOfDay, waLink, ymd } from '../../lib/util.js';
import { Empty, Section } from '../../components/ui.jsx';

export default function Reminders() {
  const { settings, toast, can, profile } = useApp();
  const [day, setDay] = useState(ymd(addDays(startOfDay(new Date()), 1)));
  const [appts] = useRows('appointments', { eq: { status: 'confirmed' }, order: ['start_at'] });
  const [clients] = useRows('clients');
  const picked = useRef(false);
  useEffect(() => { // open on the next day that has bookings (the salon is closed some days)
    if (picked.current || !appts.length) return; picked.current = true;
    const tomorrow = startOfDay(addDays(new Date(), 1));
    const next = appts.find((a) => new Date(a.start_at) >= tomorrow && (can('calendar_all') || a.staff_id === profile.id));
    if (next) setDay(ymd(new Date(next.start_at)));
  }, [appts]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = appts.filter((a) => ymd(new Date(a.start_at)) === day && (can('calendar_all') || a.staff_id === profile.id));
  const c = (id) => clients.find((x) => x.id === id);
  async function sendApp() {
    let n = 0;
    for (const a of list) {
      const cl = c(a.client_id); if (!cl?.user_id) continue;
      await api.insert('notifications', { user_id: cl.user_id, title: 'Reminder: your appointment 💅', body: `${fmtDate(a.start_at)} at ${fmtTime(a.start_at)} – ${a.service_names}.`, link: '/my-bookings', read: false });
      await api.update('appointments', a.id, { reminded_at: new Date().toISOString() }); n++;
    }
    toast(`${n} app reminders sent`);
  }
  return (
    <div className="stack">
      <Section title="Appointment reminders">
        <div className="col">
          <div className="small muted">Clients with the app get a reminder automatically {settings.reminder_hours} hours before{Number(settings.reminder2_hours) ? ` and again ${settings.reminder2_hours} hours before` : ''} (change it in Settings). Clients without the app: tap WhatsApp to send the reminder text.</div>
          <div className="row gap-s"><input type="date" value={day} onChange={(e) => setDay(e.target.value)} style={{ width: 'auto' }} /><button className="btn sm gold" disabled={!list.length} onClick={sendApp}>Send app reminders now</button></div>
        </div>
      </Section>
      <div className="card list">
        {list.length === 0 && <Empty icon="🔔">No confirmed appointments on {fmtDate(day + 'T12:00')}.</Empty>}
        {list.map((a) => {
          const cl = c(a.client_id) || {};
          return (
            <div key={a.id} className="item" style={{ cursor: 'default' }}>
              <b style={{ width: 50 }}>{fmtTime(a.start_at)}</b>
              <div className="grow"><div className="t">{cl.full_name}</div><div className="s">{a.service_names}</div>
                <div className="tiny">{cl.user_id ? (a.reminded_at ? <span className="st-ok">✓ app reminder sent{a.reminded2_at ? ' (twice)' : ''}</span> : <span className="muted">app reminder goes automatically</span>) : <span className="st-wait">not on the app – use WhatsApp</span>}</div></div>
              {cl.phone && <a className="btn sm teal" href={waLink(cl.phone, fillTemplate(settings.reminder_text, a, cl))} target="_blank" rel="noreferrer">WhatsApp</a>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
