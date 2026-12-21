// Works out which start times are free for a booking.
import { ymd } from './util.js';

const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

// Opening windows for one staff member on one date: an exception for that date wins over the weekly rule.
export function windowsFor(staffId, date, rules, exceptions) {
  const key = ymd(date);
  const ex = exceptions.filter((e) => e.staff_id === staffId && e.date === key);
  if (ex.some((e) => e.closed)) return [];
  const exOpen = ex.filter((e) => !e.closed && e.start_time && e.end_time);
  if (exOpen.length) return exOpen.map((e) => [toMin(e.start_time), toMin(e.end_time)]);
  return rules.filter((r) => r.staff_id === staffId && r.weekday === date.getDay()).map((r) => [toMin(r.start_time), toMin(r.end_time)]);
}

/**
 * Free start times for a date.
 * staffIds: one id, or several for "any technician" (first free one is picked).
 * busy: [{staff_id,start_at,end_at}]; returns [{time:'09:30', start:Date, staff_id}]
 */
export function freeSlots({ date, staffIds, duration, rules, exceptions, busy, step = 30, leadMinutes = 120 }) {
  const out = new Map();
  const earliest = Date.now() + leadMinutes * 60000;
  for (const sid of staffIds) {
    const mine = busy.filter((b) => b.staff_id === sid).map((b) => [new Date(b.start_at).getTime(), new Date(b.end_at).getTime()]);
    for (const [ws, we] of windowsFor(sid, date, rules, exceptions)) {
      for (let m = ws; m + duration <= we; m += step) {
        const start = new Date(date); start.setHours(0, m, 0, 0);
        const s = start.getTime(), e = s + duration * 60000;
        if (s < earliest) continue;
        if (mine.some(([bs, be]) => s < be && e > bs)) continue;
        const label = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
        if (!out.has(label)) out.set(label, { time: label, start, staff_id: sid });
      }
    }
  }
  return [...out.values()].sort((a, b) => a.start - b.start);
}
