import { useEffect, useState } from 'react';
import { autoBackupIfDue } from '../../lib/backup.js';
import { sendDueReminders } from '../../lib/reminders.js';
import { useNavigate } from 'react-router-dom';
import { useApp, useRows } from '../../lib/app.jsx';
import { incomeTotal } from '../../lib/money.js';
import { addDays, fmtDate, fmtTime, money, STATUS, waLink, ymd } from '../../lib/util.js';
import { Avatar, Status } from '../../components/ui.jsx';
import { ApptModal } from './Bookings.jsx';

export default function Dashboard() {
  const { can, profile, settings, saveSettings, toast } = useApp();
  useEffect(() => { if (can('bookings_manage')) sendDueReminders(settings).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (can('settings')) autoBackupIfDue(settings, saveSettings).then((n) => n && toast('Weekly backup saved to OneDrive')).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const nav = useNavigate();
  const [appts] = useRows('appointments', { order: ['start_at'] });
  const [clients] = useRows('clients', { order: ['full_name'] });
  const [staff] = useRows('profiles', { in: { role: ['owner', 'staff'] } });
  const [comments] = useRows('comments', { eq: { status: 'pending' } });
  const [reviews] = useRows('reviews', { eq: { status: 'pending' } });
  const [msgs] = useRows('messages', { eq: { sender: 'customer', read_at: null } });
  const [pays] = useRows('payments');
  const [exps] = useRows('expenses');
  const [stock] = useRows('stock_items', { eq: { active: true } });
  const [groups] = useRows('group_bookings', { eq: { status: 'requested' } });
  const [waits] = useRows('waitlist', { eq: { status: 'waiting' } });
  const [open, setOpen] = useState(null);

  const today = ymd(new Date());
  const all = can('calendar_all');
  const mine = (a) => all || a.staff_id === profile.id;
  const todays = appts.filter((a) => ymd(new Date(a.start_at)) === today && ['confirmed', 'completed', 'requested'].includes(a.status) && mine(a));
  const requests = appts.filter((a) => a.status === 'requested' && mine(a));
  const month = today.slice(0, 7);
  const monthIncome = incomeTotal(pays.filter((p) => (p.created_at || '').slice(0, 7) === month));
  const monthExp = exps.filter((e) => e.date.slice(0, 7) === month).reduce((t, e) => t + Number(e.amount), 0);
  const low = stock.filter((s) => Number(s.qty) <= Number(s.min_qty));
  const unpaidBills = exps.filter((e) => !e.paid);
  const cName = (id) => clients.find((c) => c.id === id)?.full_name || 'Client';
  const now = new Date().toISOString();
  const fills = clients.map((c) => {
    const ca = appts.filter((a) => a.client_id === c.id);
    if (ca.some((a) => a.start_at > now && ['requested', 'confirmed'].includes(a.status))) return null;
    const last = ca.filter((a) => a.status === 'completed' && /fill|overlay|sculpt/i.test(a.service_names)).sort((x, y) => (x.start_at < y.start_at ? 1 : -1))[0];
    if (!last) return null;
    const due = addDays(new Date(last.start_at), 7 * (settings.fill_weeks || 3));
    return due < addDays(new Date(), 4) ? { c, due } : null;
  }).filter(Boolean);
  const mm = String(new Date().getMonth() + 1).padStart(2, '0');
  const birthdays = clients.filter((c) => c.birthday && c.birthday.slice(5, 7) === mm).sort((a, b) => (a.birthday.slice(8) > b.birthday.slice(8) ? 1 : -1));
  const role = profile.role === 'owner' ? 'Owner' : profile.title || 'Team';
  const isBooked = profile.role === 'owner' || (profile.departments || []).length;

  const quick = [
    ['/calendar', '🗓️', 'Calendar', isBooked || all], ['/till', '🛍', 'Till & vouchers', can('till') || can('vouchers')], ['/books', '📒', 'Bookkeeping', can('books_view')],
    ['/reports', '📊', 'Reports', can('reports')], ['/stock', '📦', 'Stock', can('stock') || can('stock_manage'), low.length], ['/moderation', '✅', 'Approve', can('moderate'), comments.length + reviews.length],
  ].filter((q) => q[3]);

  return (
    <div className="page stack">
      <div className="hero" style={{ minHeight: 110 }}>
        <h1 className="gold-text">Hi {profile.full_name.split(' ')[0]}!</h1>
        <p>{fmtDate(new Date().toISOString())} · {role}{isBooked ? ` · ${todays.length} ${todays.length === 1 ? 'client' : 'clients'} today` : ''}</p>
      </div>

      <div className="grid tiles">{quick.map(([to, ic, l, , n]) => <div key={to} className="tile" onClick={() => nav(to)}><span className="ic">{ic}</span>{l}{n > 0 && <span className="badge">{n}</span>}</div>)}</div>

      <div className="stats">
        {can('bookings_confirm') && <div className="stat" onClick={() => nav('/bookings?tab=requests')} style={{ cursor: 'pointer' }}><div className="v" style={{ color: requests.length ? 'var(--warn)' : '' }}>{requests.length}</div><div className="l">Booking requests</div></div>}
        {can('waitlist') && <div className="stat" onClick={() => nav('/bookings?tab=groups')} style={{ cursor: 'pointer' }}><div className="v">{groups.length}</div><div className="l">Group requests · {waits.length} waiting</div></div>}
        {can('moderate') && <div className="stat" onClick={() => nav('/moderation')} style={{ cursor: 'pointer' }}><div className="v">{comments.length + reviews.length}</div><div className="l">Comments & reviews to approve</div></div>}
        {can('chat') && <div className="stat" onClick={() => nav('/inbox')} style={{ cursor: 'pointer' }}><div className="v">{new Set(msgs.map((m) => m.client_id)).size}</div><div className="l">Unread chats</div></div>}
        {can('books_view') && <div className="stat" onClick={() => nav('/books')} style={{ cursor: 'pointer' }}><div className="v gold-text">{money(monthIncome)}</div><div className="l">Income this month</div></div>}
        {can('books_view') && <div className="stat" onClick={() => nav('/books?tab=expenses')} style={{ cursor: 'pointer' }}><div className="v">{money(monthExp)}</div><div className="l">Expenses this month · {unpaidBills.length} unpaid</div></div>}
        {(can('stock') || can('stock_manage')) && <div className="stat" onClick={() => nav('/stock')} style={{ cursor: 'pointer' }}><div className="v" style={{ color: low.length ? 'var(--bad)' : '' }}>{low.length}</div><div className="l">Stock items low</div></div>}
      </div>

      {(isBooked || all) && (
        <div className="card">
          <div className="row between"><h2 style={{ margin: 0 }}>Today</h2><a onClick={() => nav('/calendar')} style={{ cursor: 'pointer' }}>Calendar ›</a></div>
          {todays.length === 0 ? <div className="muted mt">No appointments today. Enjoy! ☕</div> : (
            <div className="list">
              {todays.map((a) => (
                <div className="item" key={a.id} onClick={() => setOpen(a.id)}>
                  <div style={{ width: 4, alignSelf: 'stretch', borderRadius: 4, background: staff.find((s) => s.id === a.staff_id)?.color }} />
                  <b style={{ width: 50 }}>{fmtTime(a.start_at)}</b>
                  <div className="grow"><div className="t">{cName(a.client_id)}</div><div className="s">{a.service_names}{all ? ` · ${staff.find((s) => s.id === a.staff_id)?.full_name.split(' ')[0]}` : ''}{a.location === 'client' ? ' · 🚗' : ''}</div></div>
                  <Status s={a.status} map={STATUS} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {requests.length > 0 && can('bookings_confirm') && (
        <div className="card goldline">
          <h2>Waiting for you to confirm</h2>
          <div className="list">
            {requests.slice(0, 5).map((a) => (
              <div className="item" key={a.id} onClick={() => setOpen(a.id)}>
                <Avatar name={cName(a.client_id)} />
                <div className="grow"><div className="t">{cName(a.client_id)}</div><div className="s">{fmtDate(a.start_at)} {fmtTime(a.start_at)} · {a.service_names}</div></div>
                <span className="small" style={{ color: 'var(--teal)' }}>Review ›</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {can('clients_view') && <div className="grid two">
        <div className="card">
          <h2>💅 Fills due</h2>
          {fills.length === 0 ? <div className="muted small">Nobody is due right now.</div> : (
            <div className="list">{fills.slice(0, 6).map(({ c, due }) => (
              <div className="item" key={c.id}>
                <div className="grow" onClick={() => nav('/clients/' + c.id)}><div className="t">{c.full_name}</div><div className="s">Due {fmtDate(due.toISOString())}</div></div>
                {c.phone && <a className="btn sm" href={waLink(c.phone, `Hi ${c.full_name.split(' ')[0]}! It’s almost time for your fill 💅 Book in the app or reply here.`)} target="_blank" rel="noreferrer">Remind</a>}
              </div>
            ))}</div>
          )}
        </div>
        <div className="card">
          <h2>🎂 Birthdays this month</h2>
          {birthdays.length === 0 ? <div className="muted small">No birthdays this month.</div> : (
            <div className="list">{birthdays.map((c) => (
              <div className="item" key={c.id}>
                <div className="grow" onClick={() => nav('/clients/' + c.id)}><div className="t">{c.full_name}</div><div className="s">{new Date('2000-' + c.birthday.slice(5)).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long' })}</div></div>
                {c.phone && <a className="btn sm" href={waLink(c.phone, `Happy birthday ${c.full_name.split(' ')[0]}! 🎂 From all of us at ${settings.business_name}`)} target="_blank" rel="noreferrer">Wish</a>}
              </div>
            ))}</div>
          )}
        </div>
      </div>}

      {(can('stock') || can('stock_manage')) && low.length > 0 && (
        <div className="card" onClick={() => nav('/stock')} style={{ cursor: 'pointer' }}>
          <h2>📦 Running low</h2>
          <div className="small">{low.map((s) => `${s.name} (${s.qty} left)`).join(' · ')}</div>
        </div>
      )}
      {open && <ApptModal id={open} clients={clients} staff={staff} onClose={() => setOpen(null)} />}
    </div>
  );
}
