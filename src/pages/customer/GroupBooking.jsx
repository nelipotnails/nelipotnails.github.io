// Bridal party / matric dance / group booking request.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/backend/index.js';
import { useApp, useRows } from '../../lib/app.jsx';
import { travelFee } from '../../lib/money.js';
import { fmtDate, money, ymd } from '../../lib/util.js';
import { Field, Page } from '../../components/ui.jsx';
import { useIndemnity } from '../Indemnity.jsx';

export default function GroupBooking() {
  const { client, settings, profile, toast } = useApp();
  const nav = useNavigate();
  const [services] = useRows('services', { eq: { active: true }, order: ['sort'] });
  const { current } = useIndemnity(client?.id);
  const [f, setF] = useState({ event_type: 'Wedding', event_date: ymd(new Date(Date.now() + 30 * 864e5)), ready_by: '13:00', location: 'client', address: client?.address || '', distance_km: '', notes: '' });
  const [people, setPeople] = useState([{ name: profile?.full_name?.split(' ')[0] + ' (me)', service_ids: [] }]);
  const main = services.filter((s) => !s.is_addon);
  const est = people.reduce((t, p) => t + services.filter((s) => p.service_ids.includes(s.id)).reduce((a, s) => a + Number(s.price_from || 0), 0), 0) + (f.location === 'client' ? travelFee(settings, f.distance_km) : 0);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  if (!current) return <Page title="Group booking" back><div className="card col center"><p>Please sign the indemnity first.</p><button className="btn gold" onClick={() => nav('/indemnity')}>Read and sign</button></div></Page>;
  async function send() {
    if (people.some((p) => !p.name.trim() || !p.service_ids.length)) return toast('Give every person a name and at least one service');
    await api.insert('group_bookings', { client_id: client.id, ...f, distance_km: Number(f.distance_km) || 0, people, status: 'requested', quote_total: 0 });
    await api.rpc('notify_staff', { t: `New ${f.event_type.toLowerCase()} booking 👰`, b: `${profile.full_name}: ${people.length} people on ${fmtDate(f.event_date + 'T12:00')}`, l: '/bookings?tab=groups' }).catch(() => {});
    toast('Request sent – you’ll get a quote soon'); nav('/my-bookings');
  }
  return (
    <Page title="Group booking" back>
      <p className="muted small">Weddings, matric dances, birthdays or a girls’ day: tell us who needs what, and we’ll send a quote and plan the artists and times so everyone is ready on time.</p>
      <div className="card col">
        <div className="form-grid">
          <Field label="Occasion"><select value={f.event_type} onChange={set('event_type')}>{['Wedding', 'Matric dance', 'Birthday', 'Photo shoot', 'Girls’ day', 'Other'].map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Date"><input type="date" value={f.event_date} onChange={set('event_date')} /></Field>
          <Field label="Everyone ready by"><input type="time" value={f.ready_by} onChange={set('ready_by')} /></Field>
          <Field label="Where"><select value={f.location} onChange={set('location')}><option value="client">Come to us (on location)</option><option value="salon">At the salon</option></select></Field>
        </div>
        {f.location === 'client' && <div className="form-grid"><Field label="Address / venue"><input value={f.address} onChange={set('address')} /></Field><Field label="Distance from the salon (km)"><input type="number" value={f.distance_km} onChange={set('distance_km')} /></Field></div>}
      </div>
      <h2 className="mt">Who needs what?</h2>
      <div className="col">
        {people.map((p, i) => (
          <div key={i} className="card col gap-s">
            <div className="row"><input value={p.name} onChange={(e) => setPeople(people.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Name (e.g. Thuli – bridesmaid)" />{people.length > 1 && <button className="btn sm danger" onClick={() => setPeople(people.filter((_, j) => j !== i))}>✕</button>}</div>
            <div className="chips" style={{ flexWrap: 'wrap' }}>{main.filter((s) => f.location === 'salon' || s.mobile).map((s) => <span key={s.id} className={'chip' + (p.service_ids.includes(s.id) ? ' on' : '')} onClick={() => setPeople(people.map((x, j) => (j === i ? { ...x, service_ids: x.service_ids.includes(s.id) ? x.service_ids.filter((y) => y !== s.id) : [...x.service_ids, s.id] } : x)))}>{s.name}</span>)}</div>
          </div>
        ))}
        <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => setPeople([...people, { name: '', service_ids: [] }])}>＋ Add a person</button>
      </div>
      <div className="card mt col">
        <Field label="Anything else? (look, theme, timing)"><textarea value={f.notes} onChange={set('notes')} /></Field>
        {est > 0 && <div className="small">Rough estimate: <b>{money(est)}</b> – you’ll get an exact quote.</div>}
        <button className="btn gold" onClick={send}>Send request</button>
      </div>
    </Page>
  );
}
