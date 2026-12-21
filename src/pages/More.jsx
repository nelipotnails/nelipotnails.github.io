import { useNavigate } from 'react-router-dom';
import { api } from '../lib/backend/index.js';
import { useApp, useRows } from '../lib/app.jsx';
import { DEMO } from '../config.js';
import { NONE } from '../lib/util.js';
import { Brand, Page } from '../components/ui.jsx';

export default function More() {
  const { isStaff, profile, can, ask } = useApp();
  const nav = useNavigate();
  const [pending] = useRows('comments', can('moderate') ? { eq: { status: 'pending' } } : { eq: { id: NONE } }, [isStaff]);
  const [pendingR] = useRows('reviews', can('moderate') ? { eq: { status: 'pending' } } : { eq: { id: NONE } }, [isStaff]);
  const [stock] = useRows('stock_items', can('stock') || can('stock_manage') ? { eq: { active: true } } : { eq: { id: NONE } }, [isStaff]);
  const low = stock.filter((s) => Number(s.qty) <= Number(s.min_qty)).length;
  const booked = profile?.role === 'owner' || (profile?.departments || []).length;

  const groups = isStaff ? [
    ['Work', [
      (booked || can('calendar_all')) && ['/calendar', '🗓️', 'Calendar'],
      ['/availability', '⏰', 'Working hours'],
      can('gallery_upload') && ['/gallery', '💅', 'Gallery'],
      can('moderate') && ['/moderation', '✅', 'Approve comments & reviews', pending.length + pendingR.length],
      can('marketing') && ['/broadcasts', '📣', 'Broadcasts'],
    ]],
    ['Money', [
      (can('till') || can('vouchers')) && ['/till', '🛍', 'Till, vouchers & packages'],
      (can('books_view') || can('commission_own')) && ['/books', '📒', 'Bookkeeping'],
      can('reports') && ['/reports', '📊', 'Reports'],
      (can('stock') || can('stock_manage')) && ['/stock', '📦', 'Stock & orders', low],
    ]],
    ['Content', [
      ['/prices', '🏷️', 'Services & prices'],
      ['/specials', '🎁', 'Specials'],
      ['/qualifications', '🎓', 'Qualifications'],
      ['/team', '👩‍🎨', 'Meet the team'],
      ['/aftercare', '🧴', 'Aftercare tips'],
      ['/reviews', '⭐', 'Reviews'],
    ]],
    ['Admin', [
      can('team') && ['/staff', '👥', 'Team & roles'],
      can('settings') && ['/permissions', '🔐', 'Permissions'],
      can('settings') && ['/settings', '⚙️', 'Settings & backup'],
      ['/profile', '🙋', 'My profile'],
      ['/about', 'ℹ️', 'About & help'],
    ]],
  ] : [
    ['', [
      ['/wallet', '👛', 'Vouchers, packages & receipts'],
      can('specials') && ['/specials', '🎁', 'Specials'],
      can('prices') && ['/prices', '🏷️', 'Price list'],
      ['/my-bookings', '📅', 'My bookings'],
      ['/group-booking', '👰', 'Group & bridal booking'],
      ['/loyalty', '⭐', 'Loyalty card'],
      ['/wallet', '🤝', 'Refer a friend'],
      can('team_public') && ['/team', '👩‍🎨', 'Meet the team'],
      can('reviews') && ['/reviews', '💬', 'Reviews'],
      can('aftercare') && ['/aftercare', '🧴', 'Aftercare'],
      can('qualifications') && ['/qualifications', '🎓', 'Qualifications'],
      ['/indemnity', '📝', 'Indemnity & health'],
      ['/profile', '🙋', 'My profile'],
      can('about') && ['/about', 'ℹ️', 'About & help'],
    ]],
  ];

  return (
    <Page title="More">
      <div className="small muted mb">Signed in as <b>{profile?.full_name}</b> ({profile?.role === 'owner' ? 'owner' : profile?.role === 'staff' ? profile.title || 'team' : 'client'})</div>
      {groups.map(([g, items]) => (
        <div key={g || 'x'} className="mb">
          {g && <h3 className="cat-title" style={{ fontSize: '1.6rem' }}>{g}</h3>}
          <div className="grid tiles">
            {items.filter(Boolean).map(([to, ic, label, n], i) => <div key={to + i} className="tile" onClick={() => nav(to)}><span className="ic">{ic}</span>{label}{n > 0 && <span className="badge">{n}</span>}</div>)}
          </div>
        </div>
      ))}
      <div className="row mt wrap">
        <button className="btn" onClick={() => api.auth.signOut()}>Sign out</button>
        {DEMO && <button className="btn danger" onClick={async () => { if (await ask('Reset the demo data on this device?', { ok: 'Reset', danger: true })) { await api.resetDemo(); location.reload(); } }}>Reset demo</button>}
      </div>
      <Brand />
    </Page>
  );
}
