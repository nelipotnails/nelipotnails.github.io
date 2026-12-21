import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/backend/index.js';
import { useApp, useRows } from '../../lib/app.jsx';
import { freeSlots, windowsFor } from '../../lib/slots.js';
import { thumbnail } from '../../lib/media.js';
import { travelFee } from '../../lib/money.js';
import { addDays, fmtDate, money, priceLabel, rand, startOfDay, ymd } from '../../lib/util.js';
import { Field, FilePick, Page } from '../../components/ui.jsx';
import { groupByCategory } from '../PriceList.jsx';
import { useIndemnity } from '../Indemnity.jsx';

// People who can do every chosen service: in its department, and on its list if Karin named people for it.
export const staffFor = (staff, chosen) => staff.filter((s) => s.active !== false && (s.role === 'owner' || (s.departments || []).length)
  && chosen.every((c) => ((c.staff_ids || []).length ? c.staff_ids.includes(s.id) : (s.departments || ['Nails']).includes(c.department || 'Nails'))));

export default function Book() {
  const { client, settings, profile, toast, can } = useApp();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [services] = useRows('services', { eq: { active: true }, order: ['sort'] });
  const [staffAll] = useRows('team');
  const [rules] = useRows('availability_rules');
  const [exceptions] = useRows('availability_exceptions');
  const [specials] = useRows('specials');
  const { current: indemnity } = useIndemnity(client?.id);
  const showPrices = can('prices');
  const departments = settings.departments || ['Nails'];

  const [dept, setDept] = useState('all');
  const [step, setStep] = useState(1);
  const [picked, setPicked] = useState([]);
  const [tech, setTech] = useState('any');
  const [where, setWhere] = useState('salon');
  const [address, setAddress] = useState(client?.address || '');
  const [km, setKm] = useState('');
  const [day, setDay] = useState(null);
  const [slot, setSlot] = useState(null);
  const [busy, setBusy] = useState([]);
  const [note, setNote] = useState('');
  const [ref, setRef] = useState(null);
  const [agree, setAgree] = useState(false);
  const [sending, setSending] = useState(false);

  const special = specials.find((s) => s.id === params.get('special'));
  useEffect(() => {
    if (special && !picked.length) { if (special.service_id) setPicked([special.service_id]); setNote(`Booking the "${special.title}" special.`); }
  }, [special]); // eslint-disable-line react-hooks/exhaustive-deps

  const chosen = services.filter((s) => picked.includes(s.id));
  const canMobile = chosen.length > 0 && chosen.every((s) => s.mobile);
  const onLocation = canMobile && where === 'client';
  const fee = onLocation ? travelFee(settings, km) : 0;
  const buffer = onLocation ? Number(settings.travel_buffer_min || 30) : 0;
  const duration = chosen.reduce((a, s) => a + (s.duration_min || 30) + (Number(s.cleanup_min) || 0), 0) + buffer;
  const deposit = chosen.reduce((a, s) => a + (Number(s.deposit) || 0), 0);
  const estimate = chosen.reduce((a, s) => a + (Number(s.price_from) || 0), 0) + fee;
  const able = staffFor(staffAll, chosen);
  const staffIds = tech === 'any' ? able.map((s) => s.id) : [tech];
  const days = useMemo(() => Array.from({ length: settings.booking_days_ahead || 60 }, (_, i) => addDays(startOfDay(new Date()), i)), [settings.booking_days_ahead]);
  const openDay = (d) => staffIds.some((sid) => windowsFor(sid, d, rules, exceptions).length);

  useEffect(() => {
    if (!day) return;
    const from = startOfDay(day), to = addDays(from, 1);
    api.rpc('busy_slots', { from: from.toISOString(), to: to.toISOString() }).then(setBusy).catch(() => setBusy([]));
  }, [day]);
  const slots = day ? freeSlots({ date: day, staffIds, duration, rules, exceptions, busy, step: settings.slot_step || 30, leadMinutes: (settings.booking_lead_hours ?? 2) * 60 }) : [];
  const toggle = (id) => { setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]); setSlot(null); setTech('any'); };

  if (client && !indemnity) {
    return (
      <Page title="Book">
        <div className="card goldline col center">
          <div style={{ fontSize: '2rem' }}>📝</div>
          <h2>One quick step first</h2>
          <p className="muted">Before your first booking (and whenever it changes), please read and sign our indemnity and answer a few health questions. It takes about two minutes.</p>
          <button className="btn gold" onClick={() => nav('/indemnity')}>Read and sign</button>
        </div>
      </Page>
    );
  }

  async function joinWaitlist() {
    await api.insert('waitlist', { client_id: client.id, date: ymd(day), service_ids: picked, service_names: chosen.map((s) => s.name).join(', '), staff_id: tech === 'any' ? null : tech, time_from: '', time_to: '', note: '', status: 'waiting' });
    await api.rpc('notify_staff', { t: 'Waiting list', b: `${profile.full_name} wants ${fmtDate(day.toISOString())}`, l: '/bookings?tab=waitlist' }).catch(() => {});
    toast('You are on the waiting list – we’ll let you know if a spot opens');
  }

  async function submit() {
    setSending(true);
    try {
      let design_ref_path = null;
      if (ref) { design_ref_path = `refs/${client.id}/${rand()}.jpg`; await api.upload(design_ref_path, await thumbnail(ref, 1400), 'image/jpeg'); }
      const end = new Date(slot.start.getTime() + duration * 60000);
      if (onLocation && address !== client.address) api.update('clients', client.id, { address }).catch(() => {});
      await api.insert('appointments', {
        client_id: client.id, staff_id: slot.staff_id, service_ids: picked, service_names: chosen.map((s) => s.name).join(', '),
        start_at: slot.start.toISOString(), end_at: end.toISOString(), status: 'requested', customer_note: note, owner_note: '', design_ref_path, special_id: special?.id || null, price: estimate,
        location: onLocation ? 'client' : 'salon', address: onLocation ? address : '', distance_km: onLocation ? Number(km) || 0 : 0, travel_fee: fee, group_id: null, person_name: '', reviewed: false,
      });
      await api.rpc('notify_staff', { t: 'New booking request', b: `${profile.full_name} – ${fmtDate(slot.start.toISOString())} ${slot.time}${onLocation ? ' (on location)' : ''}`, l: '/bookings' }).catch(() => {});
      toast('Booking request sent! You’ll be notified once it is confirmed.');
      nav('/my-bookings');
    } catch (e) { toast(e.message); }
    setSending(false);
  }

  const shown = services.filter((s) => dept === 'all' || (s.department || 'Nails') === dept);
  const usedDepts = departments.filter((d) => services.some((s) => (s.department || 'Nails') === d));

  return (
    <Page title="Book" actions={<button className="btn sm" onClick={() => nav('/group-booking')}>👰 Group / bridal</button>}>
      <div className="steps">{[1, 2, 3].map((n) => <div key={n} className={step >= n ? 'on' : ''} />)}</div>

      {step === 1 && (
        <div className="stack">
          {special && <div className="card goldline">🎁 Special: <b>{special.title}</b> {special.price_text && <span className="ribbon">{special.price_text}</span>}</div>}
          {usedDepts.length > 1 && <div className="chips"><span className={'chip' + (dept === 'all' ? ' on' : '')} onClick={() => setDept('all')}>All</span>{usedDepts.map((d) => <span key={d} className={'chip' + (dept === d ? ' on' : '')} onClick={() => setDept(d)}>{d}</span>)}</div>}
          <div className="card">
            <h2>1. What would you like?</h2>
            {groupByCategory(shown).map(([cat, items]) => (
              <div key={cat}>
                <h3 className="cat-title" style={{ fontSize: '1.5rem' }}>{cat}</h3>
                {items.map((s) => (
                  <label key={s.id} className="price-row check" style={{ cursor: s.online_booking === false ? 'default' : 'pointer', opacity: s.online_booking === false ? 0.6 : 1 }}>
                    <input type="checkbox" checked={picked.includes(s.id)} disabled={s.online_booking === false} onChange={() => toggle(s.id)} />
                    <div className="grow"><div>{s.name}{s.is_addon && <span className="tiny muted"> · add-on</span>}{s.mobile && <span className="tiny" style={{ color: 'var(--teal)' }}> · can come to you</span>}</div>{s.note && <div className="tiny muted">{s.note}</div>}{s.description && <div className="tiny muted">{s.description}</div>}<div className="tiny muted">± {s.duration_min} min{Number(s.deposit) > 0 ? ` · R${Number(s.deposit)} deposit` : ''}</div>{s.online_booking === false && <div className="tiny" style={{ color: 'var(--teal)' }}>Ask {settings.owner_name || 'Karin'} to book this – tap 💬 Chat</div>}</div>
                    {showPrices && <div className="p">{priceLabel(s)}</div>}
                  </label>
                ))}
              </div>
            ))}
          </div>
          {canMobile && (
            <div className="card col">
              <h2>Where?</h2>
              <div className="chips"><span className={'chip' + (where === 'salon' ? ' on' : '')} onClick={() => setWhere('salon')}>At the salon</span><span className={'chip' + (where === 'client' ? ' on' : '')} onClick={() => setWhere('client')}>🚗 Come to me</span></div>
              {where === 'client' && <>
                <Field label="Address"><input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, suburb" /></Field>
                <Field label="Roughly how far from the salon? (km)" hint={`Travel fee: R${settings.travel_fee_base} call-out, plus R${settings.travel_fee_per_km}/km after ${settings.travel_free_km} km`}><input type="number" value={km} onChange={(e) => setKm(e.target.value)} /></Field>
                {fee > 0 && <div className="small">Travel fee: <b>{money(fee)}</b></div>}
              </>}
            </div>
          )}
          {picked.length > 0 && able.length > 1 && can('staff_names') && (
            <div className="card">
              <h2>Who would you like?</h2>
              <div className="chips" style={{ flexWrap: 'wrap' }}>
                <span className={'chip' + (tech === 'any' ? ' on' : '')} onClick={() => { setTech('any'); setSlot(null); }}>Anyone available</span>
                {able.map((s) => <span key={s.id} className={'chip' + (tech === s.id ? ' on' : '')} onClick={() => { setTech(s.id); setSlot(null); }}>{s.full_name}{s.title ? ` · ${s.title}` : ''}</span>)}
              </div>
            </div>
          )}
          {picked.length > 0 && !able.length && <div className="small st-bad center">Nobody does all of these together – please book them separately.</div>}
          <button className="btn gold block" disabled={!picked.length || !able.length || (onLocation && (!address || !km)) || (!chosen.some((s) => !s.is_addon) && !special)} onClick={() => setStep(2)}>
            Next – choose a time {picked.length > 0 && `(${duration} min${showPrices && estimate ? `, from ${money(estimate)}` : ''})`}
          </button>
          {picked.length > 0 && !chosen.some((s) => !s.is_addon) && !special && <div className="small st-wait center">Please choose a main service as well as the add-on.</div>}
        </div>
      )}

      {step === 2 && (
        <div className="stack">
          <div className="card">
            <h2>2. Choose a day</h2>
            <div className="days">
              {days.map((d) => {
                const open = openDay(d);
                return (
                  <div key={d.toISOString()} className={'day' + (day?.getTime() === d.getTime() ? ' on' : '') + (open ? '' : ' closed')} onClick={() => open && (setDay(d), setSlot(null))}>
                    <div className="w">{d.toLocaleDateString('en-ZA', { weekday: 'short' })}</div><div className="d">{d.getDate()}</div><div className="w">{d.toLocaleDateString('en-ZA', { month: 'short' })}</div>
                  </div>
                );
              })}
            </div>
          </div>
          {day && (
            <div className="card">
              <h2>Open times on {fmtDate(day.toISOString())}</h2>
              {slots.length === 0 ? (
                <div className="col">
                  <div className="muted">This day is fully booked for {duration} minutes.</div>
                  <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={joinWaitlist}>⏳ Join the waiting list for this day</button>
                </div>
              ) : <div className="slots">{slots.map((s) => <div key={s.time} className={'slot' + (slot?.time === s.time ? ' on' : '')} onClick={() => setSlot(s)}>{s.time}</div>)}</div>}
              {slot && able.length > 1 && can('staff_names') && <div className="small muted mt">With {able.find((s) => s.id === slot.staff_id)?.full_name}</div>}
            </div>
          )}
          <div className="row"><button className="btn" onClick={() => setStep(1)}>Back</button><button className="btn gold grow" disabled={!slot} onClick={() => setStep(3)}>Next</button></div>
        </div>
      )}

      {step === 3 && slot && (
        <div className="stack">
          <div className="card glow">
            <h2>3. Confirm your request</h2>
            <div><b>{fmtDate(slot.start.toISOString())} at {slot.time}</b> · about {duration} min</div>
            <div className="small muted">{chosen.map((s) => s.name).join(', ')}{onLocation ? ` · at ${address}` : ''}</div>
            {showPrices && estimate > 0 && <div className="small mt" style={{ marginTop: 6 }}>Estimated from <b>{money(estimate)}</b>{fee ? ` (incl. ${money(fee)} travel)` : ''} – the final price depends on length and detail.</div>}
            {deposit > 0 && <div className="small mt" style={{ marginTop: 6 }}>💳 A deposit of <b>{money(deposit)}</b> is needed to secure this booking.{settings.payment_link ? <> <a href={settings.payment_link} target="_blank" rel="noreferrer">Pay online</a>.</> : ''}</div>}
          </div>
          <div className="card col">
            <Field label="Anything we should know? (design, colour, look)"><textarea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            <div className="row wrap"><FilePick accept="image/*" onFiles={([f]) => setRef(f)}>🖼 {ref ? 'Change picture' : 'Add a picture of the look you want'}</FilePick>{ref && <span className="small">{ref.name}</span>}</div>
          </div>
          <div className="card small"><b>Cancellation policy</b><div className="muted">{settings.cancellation_policy}</div>{settings.deposit_note && <div className="muted mt" style={{ marginTop: 6 }}>{settings.deposit_note}</div>}
            <label className="check mt"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />I understand the cancellation policy</label></div>
          <div className="row"><button className="btn" onClick={() => setStep(2)}>Back</button><button className="btn gold grow" disabled={!agree || sending} onClick={submit}>{sending ? 'Sending…' : 'Send booking request'}</button></div>
          <div className="small muted center">Your booking is only final once it is confirmed. You’ll get a notification.</div>
        </div>
      )}
    </Page>
  );
}
