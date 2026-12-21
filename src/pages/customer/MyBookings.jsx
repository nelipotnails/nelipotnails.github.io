import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/backend/index.js';
import { useApp, useRows } from '../../lib/app.jsx';
import { fmtDate, fmtDateTime, icsFile, money, NONE, STATUS } from '../../lib/util.js';
import { saveFile } from '../../lib/media.js';
import { Empty, Page, Status } from '../../components/ui.jsx';

export default function MyBookings() {
  const { client, settings, toast, ask } = useApp();
  const nav = useNavigate();
  const [appts] = useRows('appointments', { eq: { client_id: client?.id || NONE }, order: ['start_at', 'desc'] }, [client?.id]);
  const [pays] = useRows('payments', { eq: { client_id: client?.id || NONE } }, [client?.id]);
  const [reviews] = useRows('reviews', { eq: { client_id: client?.id || NONE } }, [client?.id]);
  const [groups] = useRows('group_bookings', { eq: { client_id: client?.id || NONE }, order: ['event_date', 'desc'] }, [client?.id]);
  const [waits] = useRows('waitlist', { eq: { client_id: client?.id || NONE } }, [client?.id]);
  const now = new Date().toISOString();
  const upcoming = appts.filter((a) => a.end_at > now && ['requested', 'confirmed'].includes(a.status)).reverse();
  const past = appts.filter((a) => !upcoming.includes(a));

  async function cancel(a) {
    const hours = (new Date(a.start_at) - Date.now()) / 36e5;
    if (!(await ask(hours < 24 ? 'This is less than 24 hours before your appointment – a late cancellation may affect future bookings. Cancel anyway?' : 'Cancel this booking?', { ok: 'Cancel booking', cancel: 'Keep it', danger: true }))) return;
    await api.rpc('cancel_my_appointment', { appt: a.id });
    await api.rpc('notify_staff', { t: 'Booking cancelled', b: `${client.full_name} cancelled ${fmtDateTime(a.start_at)}`, l: '/bookings' }).catch(() => {});
    toast('Booking cancelled');
  }
  const paid = (a) => pays.filter((p) => p.appointment_id === a.id && p.kind !== 'tip').reduce((s, p) => s + Number(p.amount) * (p.kind === 'refund' ? -1 : 1), 0);

  const Card = ({ a }) => {
    const p = paid(a);
    return (
      <div className="card">
        <div className="row between"><b>{fmtDateTime(a.start_at)}</b><Status s={a.status} map={STATUS} /></div>
        <div className="small muted">{a.service_names}</div>
        {a.owner_note && a.status !== 'completed' && <div className="small mt" style={{ marginTop: 6 }}>💬 Karin: {a.owner_note}</div>}
        {(p > 0 || a.status === 'completed') && <div className="small mt" style={{ marginTop: 6 }}>Paid {money(p)}{a.status === 'completed' && Number(a.price) > p ? <span className="st-bad"> · Balance {money(a.price - p)}</span> : ''}</div>}
        <div className="row wrap mt">
          {a.status === 'confirmed' && <button className="btn sm" onClick={async () => toast(await saveFile(icsFile({ title: 'Nelipot Nails and Beauty appointment', start: a.start_at, end: a.end_at, location: settings.address, description: a.service_names }), 'Nelipot Nails appointment.ics'))}>📆 Add to calendar</button>}
          {upcoming.includes(a) && <button className="btn sm danger" onClick={() => cancel(a)}>Cancel</button>}
          {a.status === 'confirmed' && settings.payment_link && <a className="btn sm teal" href={settings.payment_link} target="_blank" rel="noreferrer">💳 Pay online</a>}
          {!upcoming.includes(a) && <button className="btn sm" onClick={() => nav('/book')}>Book again</button>}
          {a.status === 'completed' && !reviews.some((x) => x.appointment_id === a.id) && <button className="btn sm gold" onClick={() => nav('/reviews?appt=' + a.id)}>⭐ Rate this visit</button>}
          {(p > 0 || a.status === 'completed') && <button className="btn sm" onClick={() => nav('/wallet')}>🧾 Receipts</button>}
        </div>
      </div>
    );
  };

  return (
    <Page title="My bookings" back actions={<button className="btn sm gold" onClick={() => nav('/book')}>＋ Book</button>}>
      {groups.length > 0 && <><h2>Group bookings</h2><div className="col mb">{groups.map((g) => <div key={g.id} className="card"><div className="row between"><b>{g.event_type} · {fmtDateTime(g.event_date + 'T' + (g.ready_by || '12:00'))}</b><span className={'pill ' + (g.status === 'confirmed' ? 'st-ok' : ['declined', 'cancelled'].includes(g.status) ? 'st-bad' : 'st-wait')}>{{ requested: 'Waiting for a quote', planned: 'Quote sent', confirmed: 'Confirmed', declined: 'Declined', cancelled: 'Cancelled', completed: 'Completed' }[g.status]}</span></div><div className="small muted">{g.people.length} people · ready by {g.ready_by}{Number(g.quote_total) ? ` · quote ${money(g.quote_total)}` : ''}</div>{g.status === 'planned' && <button className="btn sm mt" onClick={() => nav('/wallet')}>See the quote</button>}</div>)}</div></>}
      {waits.filter((w) => w.status !== 'removed').length > 0 && <div className="card mb small">⏳ On the waiting list for {waits.filter((w) => w.status !== 'removed').map((w) => fmtDate(w.date + 'T12:00')).join(', ')} – you’ll get a notification if a spot opens.</div>}
      <h2>Upcoming</h2>
      {upcoming.length === 0 ? <Empty icon="📅">No upcoming bookings.</Empty> : <div className="col">{upcoming.map((a) => <Card key={a.id} a={a} />)}</div>}
      <h2 className="mt">History</h2>
      {past.length === 0 ? <div className="muted small">No past visits yet.</div> : <div className="col">{past.map((a) => <Card key={a.id} a={a} />)}</div>}
    </Page>
  );
}
