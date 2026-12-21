// Who can see and do what.
// 1) VISIBILITY: what visitors and clients may see (Anyone / Clients / Staff only).
// 2) CAPABILITIES: what each staff role may do. Karin (owner) can always do everything.
// The live database enforces the same rules (perm_ok() and has_cap() in supabase/schema.sql).

export const LEVELS = [
  { key: 'public', label: 'Anyone', hint: 'No sign-in needed' },
  { key: 'clients', label: 'Clients', hint: 'Signed-in clients' },
  { key: 'staff', label: 'Staff only', hint: 'Hidden from clients' },
];
const RANK = { public: 0, clients: 1, staff: 2, karin: 2 };
const ROLE_RANK = { guest: 0, customer: 1, staff: 2, owner: 3 };

export const VISIBILITY = [
  { key: 'about', label: 'About & contact details', def: 'public', options: ['public', 'clients'] },
  { key: 'prices', label: 'Price list', def: 'public', options: ['public', 'clients', 'staff'] },
  { key: 'specials', label: 'Specials', def: 'public', options: ['public', 'clients', 'staff'] },
  { key: 'gallery', label: 'Gallery (photos marked “everyone”)', def: 'public', options: ['public', 'clients', 'staff'] },
  { key: 'comments', label: 'Approved comments on photos', def: 'public', options: ['public', 'clients', 'staff'] },
  { key: 'reviews', label: 'Reviews and star ratings', def: 'public', options: ['public', 'clients', 'staff'] },
  { key: 'qualifications', label: 'Qualifications', def: 'public', options: ['public', 'clients', 'staff'] },
  { key: 'team_public', label: 'Our team (names and photos)', def: 'public', options: ['public', 'clients', 'staff'] },
  { key: 'aftercare', label: 'Aftercare tips', def: 'clients', options: ['public', 'clients'] },
  { key: 'staff_names', label: 'Choose a staff member when booking', def: 'clients', options: ['clients', 'staff'] },
];
export const CLIENT_FIXED = [
  'Book appointments, group and on-location bookings, waiting list',
  'Ask Karin chat',
  'Own bookings, payments, receipts, vouchers, packages, loyalty card and photos',
  'Indemnity and health questionnaire (must accept before booking)',
];

export const CAPS = [
  { group: 'Bookings & calendar', items: [
    ['calendar_all', 'See everyone’s calendar (otherwise only their own)'],
    ['bookings_manage', 'Add, move and cancel bookings for anyone'],
    ['bookings_confirm', 'Confirm or decline booking requests'],
    ['availability_all', 'Set working hours for everyone'],
    ['waitlist', 'Manage the waiting list and group bookings'],
  ] },
  { group: 'Clients', items: [
    ['clients_view', 'Open the client database'],
    ['clients_edit', 'Add and edit clients, sign indemnities with walk-ins'],
    ['private_notes', 'See private notes, health questionnaires and indemnities'],
    ['chat', 'Answer Ask Karin chats'],
  ] },
  { group: 'Gallery, content & marketing', items: [
    ['gallery_upload', 'Upload photos and videos'],
    ['moderate', 'Approve comments and reviews'],
    ['content_edit', 'Edit services, prices, specials, qualifications, aftercare, indemnity'],
    ['marketing', 'Send broadcast messages to clients'],
  ] },
  { group: 'Money', items: [
    ['till', 'Take payments, sell products, issue receipts'],
    ['vouchers', 'Sell gift vouchers and packages'],
    ['books_view', 'See bookkeeping (income, expenses, purchases)'],
    ['books_edit', 'Capture expenses, purchases, cash-ups and logbook'],
    ['reports', 'See all reports'],
    ['commission_own', 'See their own commission'],
    ['commission_all', 'See and pay everyone’s commission'],
  ] },
  { group: 'Stock', items: [
    ['stock', 'Use stock and the order list'],
    ['stock_manage', 'Add products, edit prices, receive orders'],
  ] },
  { group: 'Admin', items: [
    ['team', 'Manage the team and roles'],
    ['settings', 'Change settings, permissions and backup'],
  ] },
];
export const ALL_CAPS = CAPS.flatMap((g) => g.items.map(([k]) => k));

const STAFF_BASE = ['clients_view', 'chat', 'gallery_upload', 'till', 'stock', 'commission_own'];
export const DEFAULT_ROLES = [
  { key: 'co_owner', name: 'Co-owner', sort: 1, perms: [...ALL_CAPS] },
  { key: 'secretary', name: 'Secretary / receptionist', sort: 2, perms: ['calendar_all', 'bookings_manage', 'bookings_confirm', 'availability_all', 'waitlist', 'clients_view', 'clients_edit', 'chat', 'till', 'vouchers', 'gallery_upload', 'stock'] },
  { key: 'accountant', name: 'Accountant / bookkeeper', sort: 3, perms: ['books_view', 'books_edit', 'reports', 'commission_all', 'stock'] },
  { key: 'nail_tech', name: 'Nail technician', sort: 4, perms: [...STAFF_BASE] },
  { key: 'makeup_artist', name: 'Make-up artist', sort: 5, perms: [...STAFF_BASE] },
  { key: 'beautician', name: 'Beautician', sort: 6, perms: [...STAFF_BASE] },
];

export const DEFAULT_PERMISSIONS = Object.fromEntries(VISIBILITY.map((s) => [s.key, s.def]));

export function levelOf(settings, key) {
  const s = VISIBILITY.find((x) => x.key === key);
  if (!s) return 'staff';
  const v = settings?.permissions?.[key] || s.def;
  return v === 'karin' ? 'staff' : v;
}

// role: guest | customer | staff | owner; perms: the staff member's role capabilities
export function allowed(settings, role, key, perms = []) {
  if (role === 'owner') return true;
  if (ALL_CAPS.includes(key)) return role === 'staff' && perms.includes(key);
  if (!VISIBILITY.some((v) => v.key === key)) return false; // unknown permission: owner only
  return (ROLE_RANK[role] ?? 0) >= RANK[levelOf(settings, key)];
}
