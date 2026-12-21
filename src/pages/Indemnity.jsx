// Indemnity + health questionnaire. Clients accept it before booking (again whenever Karin changes it);
// staff can sign a walk-in client on their own device (/indemnity/<client id>).
import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/backend/index.js';
import { useApp, useRows, useUrl } from '../lib/app.jsx';
import { fmtDateTime, rand, NONE } from '../lib/util.js';
import { Field, Page } from '../components/ui.jsx';
import SignaturePad from '../components/SignaturePad.jsx';

export function useIndemnity(clientId) {
  const { settings } = useApp();
  const [rows, reload] = useRows('indemnities', { eq: { client_id: clientId || NONE }, order: ['accepted_at', 'desc'] }, [clientId]);
  const current = rows.find((r) => Number(r.version) === Number(settings.indemnity_version || 1));
  return { current, latest: rows[0], all: rows, reload };
}

export function IndemnityAnswers({ row, questionnaire }) {
  const sig = useUrl(row.signature_path);
  return (
    <div className="col gap-s small">
      {(questionnaire || []).map((q) => {
        const a = row.answers?.[q.key] || {};
        return <div key={q.key} className="row between" style={{ alignItems: 'flex-start' }}><span className="grow">{q.q}</span><b className={a.a === 'yes' ? 'st-bad' : 'muted'} style={{ marginLeft: 8 }}>{a.a === 'yes' ? 'Yes' : a.a === 'no' ? 'No' : '–'}</b>{a.d && <span className="st-bad" style={{ marginLeft: 6 }}>{a.d}</span>}</div>;
      })}
      {row.answers?.other && <div>Other: {row.answers.other}</div>}
      <div className="muted">Signed by {row.signer_name} · version {row.version} · {fmtDateTime(row.accepted_at)}{row.captured_by ? ' · captured in the salon' : ''}</div>
      {sig && <img src={sig} alt="Signature" style={{ maxHeight: 70, background: '#fff', borderRadius: 8, alignSelf: 'flex-start' }} />}
    </div>
  );
}

export default function Indemnity() {
  const { clientId } = useParams();
  const { settings, client: me, profile, isStaff, toast } = useApp();
  const nav = useNavigate();
  const [cs] = useRows('clients', { eq: { id: clientId || me?.id || NONE } }, [clientId, me?.id]);
  const client = cs[0];
  const { current } = useIndemnity(client?.id);
  const [answers, setAnswers] = useState({});
  const [other, setOther] = useState('');
  const [name, setName] = useState('');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const pad = useRef();
  const qs = settings.questionnaire || [];
  const setA = (k, patch) => setAnswers({ ...answers, [k]: { ...(answers[k] || {}), ...patch } });

  async function submit() {
    if (qs.some((q) => !answers[q.key]?.a)) return toast('Please answer every question');
    if (qs.some((q) => answers[q.key]?.a === 'yes' && !answers[q.key]?.d)) return toast('Please give details where you answered Yes');
    if (!name.trim()) return toast('Please type your full name');
    if (!agree) return toast('Please tick that you accept the indemnity');
    if (pad.current.isEmpty()) return toast('Please sign in the box');
    setBusy(true);
    try {
      const path = `signatures/${client.id}/${rand()}.png`;
      await api.upload(path, await pad.current.toBlob(), 'image/png');
      await api.insert('indemnities', { client_id: client.id, version: Number(settings.indemnity_version || 1), signer_name: name.trim(), signature_path: path, answers: { ...answers, other }, captured_by: isStaff ? profile.id : null, accepted_at: new Date().toISOString() });
      const allergy = answers.allergies?.a === 'yes' ? answers.allergies.d : '';
      if (allergy && !(client.allergies || '').includes(allergy)) await api.update('clients', client.id, { allergies: [client.allergies, allergy].filter(Boolean).join('; ') }).catch(() => {});
      toast('Thank you – indemnity accepted');
      nav(isStaff ? `/clients/${client.id}` : '/book');
    } catch (e) { toast(e.message); }
    setBusy(false);
  }

  if (!client) return <Page title="Indemnity" back />;
  return (
    <Page title="Indemnity" back>
      {current && <div className="card goldline mb small">✅ {isStaff ? client.full_name + ' has' : 'You have'} accepted the current indemnity (version {current.version}). You can sign again if anything has changed.</div>}
      {isStaff && <div className="demo-bar mb">Signing in the salon for <b>{client.full_name}</b>. Hand the phone or tablet to the client.</div>}
      <div className="card" style={{ maxHeight: 300, overflow: 'auto', whiteSpace: 'pre-wrap', fontSize: '.85rem' }}>{settings.indemnity_text}</div>
      <div className="card mt col">
        <h2>Health questions</h2>
        <div className="small muted">So we can treat you safely. Only Karin and the staff she allows can see your answers.</div>
        {qs.map((q) => (
          <div key={q.key} className="col gap-s" style={{ borderBottom: '1px dashed var(--line)', paddingBottom: 10 }}>
            <div className="small">{q.q}</div>
            <div className="row gap-s">
              {['no', 'yes'].map((v) => <span key={v} className={'chip' + (answers[q.key]?.a === v ? ' on' : '')} onClick={() => setA(q.key, { a: v })}>{v === 'yes' ? 'Yes' : 'No'}</span>)}
            </div>
            {answers[q.key]?.a === 'yes' && <input placeholder="Please give details" value={answers[q.key]?.d || ''} onChange={(e) => setA(q.key, { d: e.target.value })} />}
          </div>
        ))}
        <Field label="Anything else we should know? (optional)"><input value={other} onChange={(e) => setOther(e.target.value)} /></Field>
      </div>
      <div className="card mt col">
        <Field label="Full name"><input value={name} onChange={(e) => setName(e.target.value)} placeholder={client.full_name} /></Field>
        <SignaturePad ref={pad} />
        <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />I have read and accept the indemnity above, and my answers are true.</label>
        <button className="btn gold" disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Accept and sign'}</button>
      </div>
    </Page>
  );
}
