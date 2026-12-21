// Calendar: a column per nail technician / make-up artist / beautician (day view), or one person's week.
import { useMemo, useState } from 'react';
import { useApp, useRows } from '../../lib/app.jsx';
import { windowsFor } from '../../lib/slots.js';
import { addDays, fmtTime, startOfDay, ymd } from '../../lib/util.js';
import { Page } from '../../components/ui.jsx';
import { ApptModal, NewBooking } from './Bookings.jsx';

const START = 7 * 60, END = 20 * 60, ROW = 30, PX = 30; // 07:00–20:00, 30-min rows, 30px per row
const H = ((END - START) / ROW) * PX;
const y = (d) => ((d.getHours() * 60 + d.getMinutes() - START) / ROW) * PX;
const hex = (c, a) => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(c || ''); return m ? `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})` : c; };

export default function Calendar() {
  const { can, profile } = useApp();
  const [appts] = useRows('appointments');
  const [clients] = useRows('clients');
  const [staffAll] = useRows('profiles', { in: { role: ['owner', 'staff'] } });
  const [rules] = useRows('availability_rules');
  const [exceptions] = useRows('availability_exceptions');
  const [view, setView] = useState('day');
  const [day, setDay] = useState(startOfDay(new Date()));
  const [person, setPerson] = useState(profile.id);
  const [open, setOpen] = useState(null);
  const [add, setAdd] = useState(null);
  const bookable = staffAll.filter((s) => s.active !== false && (s.role === 'owner' || (s.departments || []).length));
  const visible = can('calendar_all') ? bookable : bookable.filter((s) => s.id === profile.id);
  const who = visible.find((s) => s.id === person) || visible[0];
  const cols = view === 'day' ? visible.map((s) => ({ key: s.id, staff: s, date: day, label: s.full_name, sub: s.title }))
    : Array.from({ length: 7 }, (_, i) => { const d = addDays(day, i - ((day.getDay() + 6) % 7)); return { key: ymd(d), staff: who, date: d, label: d.toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric' }), sub: '' }; });
  const cName = (id) => clients.find((c) => c.id === id)?.full_name || 'Client';
  const live = useMemo(() => appts.filter((a) => !['cancelled', 'declined'].includes(a.status)), [appts]);
  const step = view === 'day' ? 1 : 7;
  const nowLine = ymd(new Date()) === ymd(day) || view === 'week' ? y(new Date()) : -1;

  return (
    <Page title="Calendar" back>
      <div className="card mb col gap-s">
        <div className="row between">
          <button className="btn sm" onClick={() => setDay(addDays(day, -step))}>‹</button>
          <b>{view === 'day' ? day.toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' }) : `Week of ${cols[0].date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'long' })}`}</b>
          <button className="btn sm" onClick={() => setDay(addDays(day, step))}>›</button>
        </div>
        <div className="row wrap gap-s">
          <span className={'chip' + (view === 'day' ? ' on' : '')} onClick={() => setView('day')}>Day – everyone</span>
          <span className={'chip' + (view === 'week' ? ' on' : '')} onClick={() => setView('week')}>Week – one person</span>
          <button className="btn sm" onClick={() => setDay(startOfDay(new Date()))}>Today</button>
          <input type="date" value={ymd(day)} onChange={(e) => e.target.value && setDay(startOfDay(new Date(e.target.value + 'T12:00')))} style={{ width: 'auto' }} />
          {view === 'week' && visible.length > 1 && <select value={who?.id} onChange={(e) => setPerson(e.target.value)} style={{ width: 'auto' }}>{visible.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select>}
        </div>
        <div className="row wrap gap-s tiny">{visible.map((s) => <span key={s.id} className="row gap-s"><span style={{ width: 10, height: 10, borderRadius: 5, background: s.color, display: 'inline-block' }} />{s.full_name}</span>)}<span className="muted">· grey = not working · tap an open space to book</span></div>
      </div>

      <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: `52px repeat(${cols.length}, minmax(${view === 'day' ? 150 : 110}px, 1fr))`, minWidth: 52 + cols.length * (view === 'day' ? 150 : 110) }}>
          <div style={{ position: 'sticky', left: 0, background: 'var(--card)', zIndex: 3, borderBottom: '1px solid var(--line)' }} />
          {cols.map((c) => <div key={c.key} style={{ padding: '8px 6px', borderBottom: '1px solid var(--line)', borderLeft: '1px solid var(--line)', textAlign: 'center' }}><div className="small" style={{ fontWeight: 600, color: view === 'day' ? c.staff.color : ymd(c.date) === ymd(new Date()) ? 'var(--gold-l)' : 'var(--text)' }}>{c.label}</div><div className="tiny muted">{c.sub}</div></div>)}
          <div style={{ position: 'sticky', left: 0, background: 'var(--card)', zIndex: 2, height: H }}>
            {Array.from({ length: (END - START) / 60 }, (_, i) => <div key={i} className="tiny muted" style={{ position: 'absolute', top: Math.max(2, i * PX * 2 - 6), right: 6 }}>{String(7 + i).padStart(2, '0')}:00</div>)}
          </div>
          {cols.map((c) => {
            const wins = c.staff ? windowsFor(c.staff.id, c.date, rules, exceptions) : [];
            const mine = live.filter((a) => a.staff_id === c.staff?.id && ymd(new Date(a.start_at)) === ymd(c.date));
            const canAdd = can('bookings_manage') || c.staff?.id === profile.id;
            return (
              <div key={c.key} style={{ position: 'relative', height: H, borderLeft: '1px solid var(--line)', background: 'rgba(255,255,255,.035)', cursor: canAdd ? 'copy' : 'default' }}
                onClick={(e) => {
                  if (!canAdd || e.target !== e.currentTarget) return;
                  const r = e.currentTarget.getBoundingClientRect(); const mins = START + Math.floor((e.clientY - r.top) / PX) * ROW;
                  setAdd({ staff: c.staff.id, date: ymd(c.date), time: `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}` });
                }}>
                {wins.map(([s, e], i) => <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: ((s - START) / ROW) * PX, height: ((e - s) / ROW) * PX, background: 'var(--bg)', pointerEvents: 'none' }} />)}
                {Array.from({ length: (END - START) / ROW }, (_, i) => <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: i * PX, borderTop: `1px ${i % 2 ? 'dashed' : 'solid'} rgba(255,255,255,${i % 2 ? 0.04 : 0.08})`, pointerEvents: 'none' }} />)}
                {nowLine > 0 && nowLine < H && ymd(c.date) === ymd(new Date()) && <div style={{ position: 'absolute', left: 0, right: 0, top: nowLine, borderTop: '2px solid var(--bad)', zIndex: 2, pointerEvents: 'none' }} />}
                {mine.map((a) => {
                  const s = new Date(a.start_at), e = new Date(a.end_at); const col = c.staff.color;
                  return (
                    <div key={a.id} onClick={() => setOpen(a.id)} style={{ position: 'absolute', left: 3, right: 3, top: y(s) + 1, height: Math.max(22, y(e) - y(s) - 2), background: hex(col, a.status === 'requested' ? 0.18 : 0.32), border: `1px ${a.status === 'requested' ? 'dashed' : 'solid'} ${col}`, borderLeft: `4px solid ${col}`, borderRadius: 8, padding: '3px 6px', overflow: 'hidden', cursor: 'pointer', zIndex: 1 }}>
                      <div className="tiny" style={{ fontWeight: 600 }}>{fmtTime(a.start_at)} {cName(a.client_id).split(' ')[0]}{a.person_name ? ` (${a.person_name.split(' ')[0]})` : ''}</div>
                      <div className="tiny muted" style={{ lineHeight: 1.2 }}>{a.status === 'requested' ? '⏳ ' : a.status === 'completed' ? '✓ ' : ''}{a.location === 'client' ? '🚗 ' : ''}{a.service_names}</div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      {open && <ApptModal id={open} clients={clients} staff={staffAll} onClose={() => setOpen(null)} />}
      {add && <NewBooking clients={clients} staff={staffAll} preset={add} onClose={() => setAdd(null)} />}
    </Page>
  );
}
