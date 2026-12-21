// What visitors see before signing in – only the sections Karin made visible to "Anyone".
import { useNavigate } from 'react-router-dom';
import { useApp, useRows } from '../lib/app.jsx';
import { waLink } from '../lib/util.js';
import { Brand, Img } from '../components/ui.jsx';
import { SpecialCard, isLive } from './Specials.jsx';
import { AppBanner } from '../components/GetTheApp.jsx';

export default function GuestHome() {
  const { settings, can } = useApp();
  const nav = useNavigate();
  const [specials] = useRows('specials');
  const [media] = useRows('media', { eq: { visibility: 'public' }, order: ['created_at', 'desc'], limit: 9 });
  const live = specials.filter(isLive);
  const tiles = [
    can('gallery') && ['/gallery', '💅', 'Gallery'], can('prices') && ['/prices', '🏷️', 'Price list'], can('specials') && ['/specials', '🎁', 'Specials', live.length],
    can('team_public') && ['/team', '👩‍🎨', 'Meet the team'], can('reviews') && ['/reviews', '⭐', 'Reviews'],
    can('qualifications') && ['/qualifications', '🎓', 'Qualifications'], can('aftercare') && ['/aftercare', '🧴', 'Aftercare'], can('about') && ['/about', 'ℹ️', 'About & contact'],
  ].filter(Boolean);
  return (
    <div className="page stack">
      <div className="hero">
        <h1 className="gold-text">Welcome!</h1>
        <p>{settings.tagline}</p>
        <div className="row wrap mt"><button className="btn gold" onClick={() => nav('/login')}>Register to book</button><button className="btn" onClick={() => nav('/login')}>Sign in</button></div>
      </div>
      <AppBanner />
      {settings.announcement && <div className="card goldline">📣 {settings.announcement}</div>}
      <div className="grid tiles">{tiles.map(([to, ic, label, n]) => <div key={to} className="tile" onClick={() => nav(to)}><span className="ic">{ic}</span>{label}{n > 0 && <span className="badge">{n}</span>}</div>)}</div>
      {can('specials') && live.length > 0 && <div><h2 className="cat-title" style={{ fontSize: '2rem' }}>Specials</h2><div className="grid two">{live.slice(0, 2).map((s) => <SpecialCard key={s.id} s={s} onBook={() => nav('/login')} />)}</div></div>}
      {can('gallery') && media.length > 0 && (
        <div>
          <div className="row between"><h2 className="cat-title" style={{ fontSize: '2rem' }}>Our work</h2><a onClick={() => nav('/gallery')} style={{ cursor: 'pointer' }}>See all ›</a></div>
          <div className="gallery" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(100px,1fr))' }}>{media.slice(0, 6).map((m) => <div className="g" key={m.id} onClick={() => nav('/gallery')}><Img path={m.thumb_path || m.path} alt={m.caption} /></div>)}</div>
        </div>
      )}
      {can('about') && settings.whatsapp && <a className="btn block" href={waLink(settings.whatsapp, 'Hi Karin! I found you on the Nelipot Nails app.')} target="_blank" rel="noreferrer">🟢 WhatsApp Karin</a>}
      <Brand />
    </div>
  );
}
