// Client wallet: gift vouchers, packages, receipts and the refer-a-friend code.
import { useApp, useRows } from '../../lib/app.jsx';
import { downloadDocument } from '../../lib/money.js';
import { fmtDate, money, NONE, waLink } from '../../lib/util.js';
import { Empty, Page, Section } from '../../components/ui.jsx';

export default function Wallet() {
  const { client, settings, toast } = useApp();
  const id = client?.id || NONE;
  const [vouchers] = useRows('vouchers', { eq: { client_id: id } }, [id]);
  const [pkgs] = useRows('client_packages', { eq: { client_id: id } }, [id]);
  const [docs] = useRows('documents', { eq: { client_id: id }, order: ['created_at', 'desc'] }, [id]);
  const [refs] = useRows('referrals', { eq: { referrer_id: id } }, [id]);
  const today = new Date().toISOString().slice(0, 10);
  const share = `Book at ${settings.business_name} with my code ${client?.referral_code} when you register – we both win! 💅`;
  return (
    <Page title="My wallet" back>
      <Section title="🎁 Gift vouchers">
        {vouchers.length === 0 ? <div className="muted small">No vouchers yet.</div> : vouchers.map((v) => (
          <div key={v.id} className="card goldline mb" style={{ background: 'linear-gradient(135deg, rgba(214,166,58,.18), rgba(60,201,187,.12))' }}>
            <div className="row between"><span className="script gold-text" style={{ fontSize: '1.7rem' }}>Gift voucher</span><b style={{ fontSize: '1.3rem' }}>{money(v.balance)}</b></div>
            <div className="small" style={{ letterSpacing: '.12em', fontWeight: 600 }}>{v.code}</div>
            <div className="tiny muted">{v.source === 'referral' ? 'Referral reward' : v.recipient_name ? 'For ' + v.recipient_name : ''}{v.expires_on ? ` · valid until ${fmtDate(v.expires_on)}` : ''}{v.expires_on && v.expires_on < today ? ' · expired' : ''}</div>
          </div>
        ))}
        <div className="tiny muted">Show the code when you pay – it can be used for any service or product.</div>
      </Section>
      <Section title="📦 Packages" className="mt">
        {pkgs.length === 0 ? <div className="muted small">No packages yet – ask about our money-saving packages.</div> : pkgs.map((p) => (
          <div key={p.id} className="row between" style={{ padding: '6px 0' }}><span><b>{p.name}</b><div className="tiny muted">expires {fmtDate(p.expires_on)}</div></span>
            <span className="row gap-s">{Array.from({ length: p.sessions_total }, (_, i) => <span key={i} style={{ width: 14, height: 14, borderRadius: 7, background: i < p.sessions_total - p.sessions_left ? 'var(--line)' : 'var(--gold)' }} />)}<b>{p.sessions_left} left</b></span></div>
        ))}
      </Section>
      <Section title="🤝 Refer a friend" className="mt">
        <div className="col">
          <div className="small">Give friends your code. When they register with it and finish their first visit, you get a <b>{money(settings.referral_reward_value)}</b> voucher.</div>
          <div className="card center" style={{ fontSize: '1.6rem', letterSpacing: '.2em', fontWeight: 600 }}>{client?.referral_code}</div>
          <div className="row wrap">
            <a className="btn sm teal" href={waLink('', share)} target="_blank" rel="noreferrer">Share on WhatsApp</a>
            <button className="btn sm" onClick={async () => { try { await navigator.clipboard.writeText(share); toast('Copied'); } catch { toast(client?.referral_code); } }}>Copy</button>
          </div>
          <div className="tiny muted">{refs.length} friends joined · {refs.filter((r) => r.status === 'rewarded').length} rewards earned</div>
        </div>
      </Section>
      <Section title="🧾 Receipts, invoices & quotes" className="mt">
        {docs.length === 0 ? <Empty icon="🧾">Nothing yet.</Empty> : docs.map((d) => (
          <div key={d.id} className="row between small" style={{ padding: '6px 0', borderBottom: '1px dashed var(--line)' }}>
            <span><b>{d.number}</b> · {fmtDate(d.created_at)}<div className="tiny muted">{d.lines.map((l) => l.text).join(', ')}</div></span>
            <span className="row gap-s"><b>{money(d.total)}</b><button className="btn sm" onClick={async () => toast(await downloadDocument(d, { client, settings }))}>PDF</button></span>
          </div>
        ))}
      </Section>
    </Page>
  );
}
