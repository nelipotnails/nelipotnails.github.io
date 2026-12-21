import { HashRouter, Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { useApp, useRows } from './lib/app.jsx';
import { NONE } from './lib/util.js';
import { useDeepLinks } from './lib/links.js';
import SetNewPassword from './components/SetNewPassword.jsx';
import Auth from './pages/Auth.jsx';
import GuestHome from './pages/GuestHome.jsx';
import Notifications from './pages/Notifications.jsx';
import About from './pages/About.jsx';
import Gallery from './pages/Gallery.jsx';
import PriceList from './pages/PriceList.jsx';
import Specials from './pages/Specials.jsx';
import Qualifications from './pages/Qualifications.jsx';
import Aftercare from './pages/Aftercare.jsx';
import { CustomerChat, StaffInbox, StaffThread } from './pages/Chat.jsx';
import CustomerHome from './pages/customer/Home.jsx';
import Book from './pages/customer/Book.jsx';
import MyBookings from './pages/customer/MyBookings.jsx';
import Loyalty from './pages/customer/Loyalty.jsx';
import Profile from './pages/customer/Profile.jsx';
import More from './pages/More.jsx';
import Dashboard from './pages/staff/Dashboard.jsx';
import Bookings from './pages/staff/Bookings.jsx';
import Availability from './pages/staff/Availability.jsx';
import Clients, { ClientDetail } from './pages/staff/Clients.jsx';
import Moderation from './pages/staff/Comments.jsx';
import Calendar from './pages/staff/Calendar.jsx';
import Books from './pages/staff/Books.jsx';
import Till from './pages/staff/Till.jsx';
import Broadcasts from './pages/staff/Broadcasts.jsx';
import OurTeam, { Member } from './pages/OurTeam.jsx';
import Reviews from './pages/Reviews.jsx';
import Indemnity from './pages/Indemnity.jsx';
import Wallet from './pages/customer/Wallet.jsx';
import GroupBooking from './pages/customer/GroupBooking.jsx';
import { usePush } from './lib/push.js';
import { useAutoUpdate } from './lib/autoupdate.js';
import Stock from './pages/staff/Stock.jsx';
import Reports from './pages/staff/Reports.jsx';
import Team from './pages/staff/Team.jsx';
import Settings from './pages/staff/Settings.jsx';
import Permissions from './pages/staff/Permissions.jsx';

const BASE = import.meta.env.BASE_URL;

function TopBar() {
  const { user, settings } = useApp();
  const nav = useNavigate();
  const [notes] = useRows('notifications', { eq: { user_id: user?.id || NONE, read: false } }, [user?.id]);
  return (
    <header className="topbar">
      <a className="brand" onClick={() => nav('/')} style={{ cursor: 'pointer' }}>
        <img src={BASE + 'icon-192.png'} alt="Nelipot Nails and Beauty logo" />
        <span className="col" style={{ gap: 0 }}><span className="script gold-text">{(settings?.business_name || 'Nelipot Nails').replace(/ and Beauty$/, '')}</span>{/ and Beauty$/.test(settings?.business_name || '') && <span className="tiny" style={{ color: 'var(--teal)', letterSpacing: '.18em', marginTop: -4 }}>AND BEAUTY</span>}</span>
      </a>
      <div className="actions">
        {user
          ? <button className="iconbtn" onClick={() => nav('/notifications')} aria-label="Notifications">🔔{notes.length > 0 && <span className="badge">{notes.length}</span>}</button>
          : <button className="btn sm gold" onClick={() => nav('/login')}>Sign in</button>}
      </div>
    </header>
  );
}

function BottomNav() {
  const { user, isStaff, client, can } = useApp();
  const [unreadCust] = useRows('messages', { eq: { client_id: client?.id || NONE, sender: 'staff', read_at: null } }, [client?.id]);
  const [unreadStaff] = useRows('messages', isStaff ? { eq: { sender: 'customer', read_at: null } } : { eq: { id: NONE } }, [isStaff]);
  const [requests] = useRows('appointments', isStaff ? { eq: { status: 'requested' } } : { eq: { id: NONE } }, [isStaff]);
  const { profile } = useApp();
  const booked = profile?.role === 'owner' || (profile?.departments || []).length > 0;
  let items;
  if (!user) items = [['/', '🏠', 'Home'], can('gallery') && ['/gallery', '💅', 'Gallery'], can('prices') && ['/prices', '🏷️', 'Prices'], can('specials') && ['/specials', '🎁', 'Specials'], ['/login', '🔑', 'Sign in']];
  else if (isStaff) {
    const calendar = (booked || can('calendar_all')) && ['/calendar', '🗓️', 'Calendar'];
    const bookings = (booked || can('bookings_manage')) && ['/bookings', '📅', 'Bookings', can('bookings_confirm') ? requests.length : 0];
    const fourth = can('chat') ? ['/inbox', '💬', 'Chats', unreadStaff.length] : can('clients_view') ? ['/clients', '👥', 'Clients'] : null;
    const money = !calendar && can('books_view') ? [['/books', '📒', 'Books'], can('reports') && ['/reports', '📊', 'Reports']] : [];
    items = [['/', '🏠', 'Home'], calendar, bookings, ...money, fourth, ['/more', '☰', 'More']].filter(Boolean).slice(0, 5);
  }
  else items = [['/', '🏠', 'Home'], can('gallery') && ['/gallery', '💅', 'Gallery'], ['/book', '📅', 'Book'], ['/chat', '💬', 'Ask Karin', unreadCust.length], ['/more', '☰', 'More']];
  return (
    <nav className="bottomnav"><div className="inner">
      {items.filter(Boolean).map(([to, ic, label, n]) => (
        <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
          <span className="ic">{ic}</span>{label}{n > 0 && <span className="badge">{n}</span>}
        </NavLink>
      ))}
    </div></nav>
  );
}

function Shell() {
  const { user, isStaff, can } = useApp();
  usePush();
  useDeepLinks();
  useAutoUpdate();
  const gate = (key, el) => (can(key) ? el : <Navigate to={user ? '/' : '/login'} />);
  const any = (keys, el) => (keys.some((k) => can(k)) ? el : <Navigate to="/" />);
  return (
    <div className="app">
      <TopBar />
      <SetNewPassword />
      <Routes>
        <Route path="/" element={!user ? <GuestHome /> : isStaff ? <Dashboard /> : <CustomerHome />} />
        <Route path="/login" element={user ? <Navigate to="/" /> : <Auth />} />
        <Route path="/gallery" element={gate('gallery', <Gallery />)} />
        <Route path="/prices" element={isStaff ? <PriceList /> : gate('prices', <PriceList />)} />
        <Route path="/team" element={gate('team_public', <OurTeam />)} />
        <Route path="/team/:id" element={gate('team_public', <Member />)} />
        <Route path="/reviews" element={gate('reviews', <Reviews />)} />
        <Route path="/indemnity" element={<Indemnity />} />
        <Route path="/specials" element={gate('specials', <Specials />)} />
        <Route path="/qualifications" element={gate('qualifications', <Qualifications />)} />
        <Route path="/aftercare" element={gate('aftercare', <Aftercare />)} />
        <Route path="/about" element={gate('about', <About />)} />
        {user && <>
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/more" element={<More />} />
          <Route path="/profile" element={<Profile />} />
        </>}
        {user && !isStaff && <>
          <Route path="/book" element={<Book />} />
          <Route path="/my-bookings" element={<MyBookings />} />
          <Route path="/chat" element={<CustomerChat />} />
          <Route path="/loyalty" element={<Loyalty />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/group-booking" element={<GroupBooking />} />
        </>}
        {isStaff && <>
          <Route path="/bookings" element={<Bookings />} />
          <Route path="/availability" element={<Availability />} />
          <Route path="/clients" element={gate('clients_view', <Clients />)} />
          <Route path="/clients/:id" element={gate('clients_view', <ClientDetail />)} />
          <Route path="/inbox" element={gate('chat', <StaffInbox />)} />
          <Route path="/inbox/:id" element={gate('chat', <StaffThread />)} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/indemnity/:clientId" element={any(['clients_edit', 'private_notes'], <Indemnity />)} />
          <Route path="/stock" element={any(['stock', 'stock_manage'], <Stock />)} />
          <Route path="/till" element={any(['till', 'vouchers'], <Till />)} />
          <Route path="/books" element={any(['books_view', 'commission_own', 'commission_all'], <Books />)} />
          <Route path="/reports" element={gate('reports', <Reports />)} />
          <Route path="/moderation" element={gate('moderate', <Moderation />)} />
          <Route path="/comments" element={<Navigate to="/moderation" />} />
          <Route path="/broadcasts" element={gate('marketing', <Broadcasts />)} />
          <Route path="/staff" element={gate('team', <Team />)} />
          <Route path="/settings" element={gate('settings', <Settings />)} />
          <Route path="/permissions" element={gate('settings', <Permissions />)} />
        </>}
        <Route path="*" element={/access_token=/.test(window.location.hash) ? null : <Navigate to={user ? '/' : '/login'} />} />
      </Routes>
      <BottomNav />
    </div>
  );
}

export default function App() {
  const { ready, settings } = useApp();
  if (!ready || !settings) return <div className="auth"><div className="center"><div className="script gold-text" style={{ fontSize: '3rem' }}>Nelipot Nails and Beauty</div><p className="muted">Loading…</p></div></div>;
  return <HashRouter><Shell /></HashRouter>;
}
