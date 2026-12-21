import { useApp, useRows } from '../../lib/app.jsx';
import { NONE } from '../../lib/util.js';
import { Page } from '../../components/ui.jsx';

export function LoyaltyCard({ done, every, reward }) {
  const n = done % every;
  return (
    <div className="card goldline col">
      <div className="row between"><span className="script gold-text" style={{ fontSize: '2rem' }}>Nelipot Nails</span><span className="small muted">Loyalty card</span></div>
      <div className="stamps">
        {Array.from({ length: every }, (_, i) => <div key={i} className={'stamp' + (i < n ? ' on' : '')}>{i < n ? '💅' : i === every - 1 ? '🎁' : ''}</div>)}
      </div>
      <div className="center"><b>{n} of {every}</b> visits · {reward}</div>
      {done >= every && <div className="center small muted">Rewards earned so far: {Math.floor(done / every)}</div>}
    </div>
  );
}

export default function Loyalty() {
  const { client, settings } = useApp();
  const [appts] = useRows('appointments', { eq: { client_id: client?.id || NONE, status: 'completed' } }, [client?.id]);
  return (
    <Page title="Loyalty card" back>
      <LoyaltyCard done={appts.length} every={settings.loyalty_every || 10} reward={settings.loyalty_reward} />
      <p className="small muted center">A stamp is added automatically every time you complete a visit.</p>
    </Page>
  );
}
