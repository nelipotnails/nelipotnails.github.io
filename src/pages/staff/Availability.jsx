import { useState } from 'react';
import { api } from '../../lib/backend/index.js';
import { useApp, useRows } from '../../lib/app.jsx';
import { fmtDate, ymd } from '../../lib/util.js';
import { Field, Page } from '../../components/ui.jsx';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function Availability() {
  const { can, profile, toast } = useApp();
  const isOwner = can('availability_all');
  const [staff] = useRows('profiles', { in: { role: ['owner', 'staff'] } });
  const [who, setWho] = useState(profile.id);
  const [rules, reloadRules] = useRows('availability_rules', { eq: { staff_id: who } }, [who]);
  const [ex, reloadEx] = useRows('availability_exceptions', { eq: { staff_id: who }, order: ['date'] }, [who]);
  const [nx, setNx] = useState({ date: ymd(new Date()), closed: true, start_time: '09:00', end_time: '13:00', note: '' });
  const upcomingEx = ex.filter((e) => e.date >= ymd(new Date()));

  async function setDay(wd, on) {
    const existing = rules.filter((r) => r.weekday === wd);
    if (on && !existing.length) await api.insert('availability_rules', { staff_id: who, weekday: wd, start_time: '08:00', end_time: '17:00' });
    if (!on) for (const r of existing) await api.remove('availability_rules', r.id);
    reloadRules();
  }
  async function setTime(r, k, v) { await api.update('availability_rules', r.id, { [k]: v }); reloadRules(); }
  async function addBreak(wd) {
    // split the day into a morning and afternoon block
    const r = rules.find((x) => x.weekday === wd); if (!r) return;
    await api.update('availability_rules', r.id, { end_time: '12:30' });
    await api.insert('availability_rules', { staff_id: who, weekday: wd, start_time: '13:30', end_time: r.end_time });
    reloadRules();
  }
  async function addEx() {
    await api.insert('availability_exceptions', { staff_id: who, ...nx, start_time: nx.closed ? null : nx.start_time, end_time: nx.closed ? null : nx.end_time });
    reloadEx(); toast(nx.closed ? 'Day off added' : 'Special hours added');
  }

  return (
    <Page title="Availability" back>
      {isOwner && staff.length > 1 && <div className="chips mb">{staff.map((s) => <span key={s.id} className={'chip' + (who === s.id ? ' on' : '')} onClick={() => setWho(s.id)}>{s.full_name}</span>)}</div>}
      <div className="card">
        <h2>Weekly hours</h2>
        <div className="small muted mb">Clients can only request times inside these hours (and not over other bookings).</div>
        {[1, 2, 3, 4, 5, 6, 0].map((wd) => {
          const rs = rules.filter((r) => r.weekday === wd).sort((a, b) => (a.start_time > b.start_time ? 1 : -1));
          return (
            <div key={wd} className="price-row" style={{ flexDirection: 'column', gap: 8 }}>
              <div className="row between">
                <label className="check" style={{ alignItems: 'center' }}><input type="checkbox" checked={rs.length > 0} onChange={(e) => setDay(wd, e.target.checked)} /><b>{DAYS[wd]}</b></label>
                {rs.length === 0 ? <span className="muted small">Closed</span> : rs.length === 1 && <button className="btn sm" onClick={() => addBreak(wd)}>＋ Lunch break</button>}
              </div>
              {rs.map((r) => (
                <div className="row gap-s" key={r.id} style={{ paddingLeft: 28 }}>
                  <input type="time" step="900" value={r.start_time} onChange={(e) => setTime(r, 'start_time', e.target.value)} style={{ maxWidth: 130 }} aria-label={DAYS[wd] + ' from'} />
                  <span>to</span>
                  <input type="time" step="900" value={r.end_time} onChange={(e) => setTime(r, 'end_time', e.target.value)} style={{ maxWidth: 130 }} aria-label={DAYS[wd] + ' to'} />
                  {rs.length > 1 && <button className="btn sm danger" onClick={async () => { await api.remove('availability_rules', r.id); reloadRules(); }} aria-label="Remove block">✕</button>}
                </div>
              ))}
            </div>
          );
        })}
      </div>

      <div className="card mt">
        <h2>Days off & special hours</h2>
        <div className="form-grid">
          <Field label="Date"><input type="date" value={nx.date} onChange={(e) => setNx({ ...nx, date: e.target.value })} /></Field>
          <Field label="Type"><select value={nx.closed ? 'off' : 'hours'} onChange={(e) => setNx({ ...nx, closed: e.target.value === 'off' })}><option value="off">Closed all day</option><option value="hours">Different hours</option></select></Field>
          {!nx.closed && <><Field label="From"><input type="time" value={nx.start_time} onChange={(e) => setNx({ ...nx, start_time: e.target.value })} /></Field><Field label="To"><input type="time" value={nx.end_time} onChange={(e) => setNx({ ...nx, end_time: e.target.value })} /></Field></>}
          <Field label="Note (private)"><input value={nx.note} onChange={(e) => setNx({ ...nx, note: e.target.value })} placeholder="e.g. Training course" /></Field>
        </div>
        <button className="btn gold mt" onClick={addEx}>Add</button>
        <div className="list mt">
          {upcomingEx.length === 0 && <div className="muted small">No days off planned.</div>}
          {upcomingEx.map((e) => (
            <div className="item" key={e.id}>
              <div className="grow"><div className="t">{fmtDate(e.date + 'T12:00')}</div><div className="s">{e.closed ? 'Closed' : `${e.start_time} – ${e.end_time}`}{e.note ? ' · ' + e.note : ''}</div></div>
              <button className="btn sm danger" onClick={async () => { await api.remove('availability_exceptions', e.id); reloadEx(); }}>Remove</button>
            </div>
          ))}
        </div>
      </div>
    </Page>
  );
}
