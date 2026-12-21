// Demo-only sample data (the live database starts from supabase/seed.sql: price list, settings and roles only).
import { watermarkPhoto, thumbnail } from './media.js';
import { PRICE_LIST, DEFAULT_SETTINGS, DEFAULT_ROLES, EXAMPLE_BEAUTY } from './defaults.js';
export { PRICE_LIST, DEFAULT_SETTINGS };

const DEMO_PICS = [
  // file, caption, album, staff, client index (null = none), visibility, before file
  ['teal-gold-glitter', 'Teal & gold glitter overlay', 'Nail art', 'u-karin', 0],
  ['classic-french', 'Classic French on almond sculptures', 'Nails', 'u-karin', 1],
  ['nude-ombre', 'Nude ombré', 'Nails', 'u-thandi', 2, 'public', 'natural-before'],
  ['ruby-chrome', 'Ruby chrome', 'Nails', 'u-thandi', 4],
  ['spring-florals', 'Spring florals – hand painted', 'Nail art', 'u-karin', null],
  ['black-gold-marble', 'Black & gold marble', 'Nail art', 'u-thandi', 3],
  ['lilac-jelly', 'Lilac jelly overlay', 'Nails', 'u-karin', 0, 'client'],
  ['emerald-cat-eye', 'Emerald cat-eye', 'Nails', 'u-karin', 1],
  ['eyeshadow-palette', 'Soft bronze evening eyes – palette used', 'Make-up', 'u-mia', 2],
  ['lip-swatches', 'Bridal party lip shades', 'Make-up', 'u-mia', null],
];

const iso = (d) => d.toISOString();
const day = (d) => d.toISOString().slice(0, 10);
function at(daysFromToday, h, m = 0) { const d = new Date(); d.setDate(d.getDate() + daysFromToday); d.setHours(h, m, 0, 0); return d; }
function nextWorkday(from, wd = [2, 3, 4, 5, 6]) { let d = from; while (!wd.includes(new Date(Date.now() + d * 864e5).getDay())) d++; return d; }
function monthDay(monthOffset, dd) { const d = new Date(); d.setMonth(d.getMonth() + monthOffset); return `1990-${String(d.getMonth() + 1).padStart(2, '0')}-${String(dd).padStart(2, '0')}`; }

export async function buildSeed(be) {
  const raw = be._raw();
  const T = (name) => (raw.tables[name] ||= []);
  const add = (name, rows) => { const out = rows.map((r) => ({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...r })); T(name).push(...out); return out; };

  // ---------- team ----------
  add('roles', DEFAULT_ROLES.map((r) => ({ ...r, id: r.key })));
  const staff = [
    ['u-karin', 'karin@nelipotnails.demo', 'owner', null, 'Karin', 'Owner · nail technician', ['Nails'], '#d4a537', 'Owner of Nelipot Nails and Beauty. Loves detailed nail art and healthy natural nails.', 0, 0],
    ['u-thandi', 'thandi@nelipotnails.demo', 'staff', 'nail_tech', 'Thandi (example)', 'Nail technician', ['Nails'], '#2ec4b6', 'Overlays, chrome and marble nail art.', 40, 10],
    ['u-mia', 'mia@nelipotnails.demo', 'staff', 'makeup_artist', 'Mia (example)', 'Make-up artist', ['Make-up', 'Lashes & brows'], '#e57399', 'Bridal and evening make-up, lash lifts and brows. Travels to you.', 40, 10],
    ['u-precious', 'precious@nelipotnails.demo', 'staff', 'secretary', 'Precious (example)', 'Receptionist', [], '#8e7cf0', 'The friendly voice on WhatsApp – bookings, changes and gift vouchers.', 0, 0],
    ['u-sonja', 'sonja@nelipotnails.demo', 'staff', 'accountant', 'Sonja (example)', 'Bookkeeper', [], '#5fb3f0', 'Keeps the books, stock and SARS paperwork in order.', 0, 0],
  ];
  staff.forEach(([id, email]) => raw.users.push({ id, email, password: 'demo1234' }));
  raw.users.push({ id: 'u-lerato', email: 'lerato@example.com', password: 'demo1234' });
  add('profiles', staff.map(([id, email, role, staff_role, full_name, title, departments, color, bio, commission_pct, retail_commission_pct]) => (
    { id, email, role, staff_role, full_name, title, departments, color, bio, commission_pct, retail_commission_pct, phone: '082 000 0000', photo_path: '', active: true })));
  T('profiles').find((p) => p.id === 'u-karin').phone = '083 469 9838';
  add('profiles', [{ id: 'u-lerato', email: 'lerato@example.com', role: 'customer', full_name: 'Lerato Mokoena', phone: '072 111 2233', active: true }]);
  T('settings').push({ id: 'main', ...DEFAULT_SETTINGS });

  const services = add('services', [...PRICE_LIST, ...EXAMPLE_BEAUTY].map((s, i) => ({ price_to: null, price_text: '', note: '', is_addon: false, mobile: false, active: true, sort: i, ...s })));
  const svc = (n) => services.find((s) => s.name.startsWith(n));

  // ---------- clients ----------
  const clients = add('clients', [
    { user_id: 'u-lerato', full_name: 'Lerato Mokoena', phone: '072 111 2233', email: 'lerato@example.com', birthday: monthDay(0, 28), allergies: '', preferences: 'Short almond, loves nude and chrome.', marketing_opt_in: true },
    { full_name: 'Anika van Wyk', phone: '082 555 0101', email: 'anika@example.com', birthday: monthDay(1, 3), allergies: 'Sensitive to acetone fumes – open window.', preferences: 'Long coffin sculptures.', marketing_opt_in: true },
    { full_name: 'Zanele Dube', phone: '083 222 4455', email: 'zanele@example.com', birthday: monthDay(0, 12), allergies: '', preferences: 'Bright colours, nail art on ring finger. Getting married soon!', marketing_opt_in: true },
    { full_name: 'Michelle Botha', phone: '076 333 7788', email: '', birthday: monthDay(4, 19), allergies: '', preferences: 'Classic French.', marketing_opt_in: false },
    { full_name: 'Priya Naidoo', phone: '084 999 1212', email: 'priya@example.com', birthday: monthDay(7, 8), allergies: '', preferences: 'Biogel overlay, natural length.', marketing_opt_in: true },
    { full_name: 'Elmarie Pretorius', phone: '071 404 5050', email: '', birthday: monthDay(2, 25), allergies: 'Latex', preferences: 'Short square, red.', marketing_opt_in: false },
  ].map((c, i) => ({ address: '', popia_consent: true, patch_test_on: null, referral_code: ['LERA7X', 'ANIK2Q', 'ZANE5M', 'MICH8P', 'PRIY3K', 'ELMA9T'][i], referred_by: null, created_at: at(-200 + i * 25, 9).toISOString(), ...c })));
  const [lerato, anika, zanele, michelle, priya, elmarie] = clients;
  priya.referred_by = lerato.id;
  zanele.patch_test_on = day(at(-30, 9));
  add('referrals', [{ referrer_id: lerato.id, referred_id: priya.id, status: 'pending' }]);
  T('client_notes').push({ id: lerato.id, notes: 'Prefers Saturday mornings.' }, { id: michelle.id, notes: 'Walk-in client, no app yet.' });
  const okAnswers = { allergies: { a: 'no' }, pregnant: { a: 'no' }, diabetes: { a: 'no' }, skin: { a: 'no' }, meds: { a: 'no' }, eyes: { a: 'no' }, reaction: { a: 'no' } };
  add('indemnities', [lerato, anika, zanele, priya, elmarie].map((c) => ({ client_id: c.id, version: 1, signer_name: c.full_name, signature_path: '', answers: c === anika ? { ...okAnswers, allergies: { a: 'yes', d: 'Acetone fumes make me dizzy' } } : c === elmarie ? { ...okAnswers, allergies: { a: 'yes', d: 'Latex' } } : okAnswers, captured_by: c.user_id ? null : 'u-karin', accepted_at: at(-60, 10).toISOString() })));

  // ---------- availability ----------
  add('availability_rules', [2, 3, 4, 5].map((wd) => ({ staff_id: 'u-karin', weekday: wd, start_time: '08:00', end_time: '17:00' })));
  add('availability_rules', [{ staff_id: 'u-karin', weekday: 6, start_time: '08:00', end_time: '13:00' }]);
  add('availability_rules', [1, 2, 3, 4, 5].map((wd) => ({ staff_id: 'u-thandi', weekday: wd, start_time: '09:00', end_time: '16:00' })));
  add('availability_rules', [3, 4, 5, 6].map((wd) => ({ staff_id: 'u-mia', weekday: wd, start_time: '09:00', end_time: '17:00' })));
  add('availability_exceptions', [{ staff_id: 'u-karin', date: day(at(9, 9)), closed: true, note: 'Nail training course' }]);

  // ---------- appointments ----------
  const appt = (client, staffId, list, d0, h, status, extra = {}) => {
    const dur = list.reduce((a, s) => a + s.duration_min, 0) + (extra.location === 'client' ? 30 : 0);
    const start = at(d0, h); const end = new Date(start.getTime() + dur * 60000);
    return { client_id: client.id, staff_id: staffId, service_ids: list.map((s) => s.id), service_names: list.map((s) => s.name).join(', '), start_at: iso(start), end_at: iso(end), status, customer_note: '', owner_note: '', price: list.reduce((a, s) => a + (s.price_from || 0), 0), location: 'salon', address: '', distance_km: 0, travel_fee: 0, group_id: null, person_name: '', client_package_id: null, reviewed: status === 'completed', ...extra };
  };
  const hist = add('appointments', [
    appt(lerato, 'u-karin', [svc('Biogel')], -63, 9, 'completed'), appt(lerato, 'u-karin', [svc('Fill')], -42, 9, 'completed', { price: 380 }), appt(lerato, 'u-karin', [svc('Fill'), svc('Nailart')], -21, 10, 'completed', { price: 420 }),
    appt(anika, 'u-karin', [svc('Sculptures/')], -50, 11, 'completed'), appt(anika, 'u-karin', [svc('Fill')], -28, 11, 'completed', { price: 400 }),
    appt(zanele, 'u-thandi', [svc('Evo'), svc('Nailart')], -35, 13, 'completed', { price: 400 }), appt(zanele, 'u-thandi', [svc('Fill')], -14, 13, 'completed', { price: 360 }),
    appt(michelle, 'u-karin', [svc('Biolygel')], -40, 14, 'completed'), appt(michelle, 'u-karin', [svc('Soak-off and')], -9, 15, 'no_show', { price: 0 }),
    appt(priya, 'u-thandi', [svc('Biogel')], -26, 10, 'completed'),
    appt(elmarie, 'u-karin', [svc('Evo')], -18, 12, 'completed'), appt(elmarie, 'u-karin', [svc('Silk')], -4, 12, 'completed', { price: 25 }),
    appt(zanele, 'u-mia', [svc('Evening')], -33, 15, 'completed', { location: 'client', address: '12 Protea St, Midrand', distance_km: 18, travel_fee: 198, price: 848 }),
    appt(anika, 'u-mia', [svc('Lash lift')], -12, 10, 'completed'),
    appt(priya, 'u-mia', [svc('Brow')], -61, 11, 'completed'),
  ]);
  // a few months of regular trade so the books and reports have something to show
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pool = [[svc('Fill'), 'u-karin', 380], [svc('Biogel'), 'u-karin', 350], [svc('Fill'), 'u-thandi', 360], [svc('Evo'), 'u-thandi', 350], [svc('Sculptures/'), 'u-karin', 450], [svc('Day make-up'), 'u-mia', 450], [svc('Lash lift'), 'u-mia', 380], [svc('Brow'), 'u-mia', 180], [svc('Soak-off and'), 'u-thandi', 120]];
  const busy = [];
  for (let dd = -95; dd <= -1; dd++) {
    const wd = new Date(Date.now() + dd * 864e5).getDay(); if (wd === 0 || wd === 1) continue;
    const n = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) { const [sv, st, pr] = pool[Math.floor(rnd() * pool.length)]; busy.push(appt(clients[Math.floor(rnd() * clients.length)], st, [sv], dd, 9 + k * 2 + (st === 'u-mia' ? 1 : 0), 'completed', { price: pr })); }
  }
  hist.push(...add('appointments', busy));
  const methods = ['Cash', 'Card', 'EFT', 'Card', 'SnapScan / Zapper'];
  hist.filter((a) => a.status === 'completed').forEach((a, i) => {
    add('payments', [{ appointment_id: a.id, client_id: a.client_id, amount: a.price, method: methods[i % 5], kind: 'payment', recorded_by: a.staff_id, created_at: a.end_at }]);
    if (i % 3 === 0) add('payments', [{ appointment_id: a.id, client_id: a.client_id, amount: 30, method: 'Cash', kind: 'tip', recorded_by: a.staff_id, created_at: a.end_at }]);
  });
  const d1 = nextWorkday(1), d2 = nextWorkday(d1 + 1), d3 = nextWorkday(d2 + 1);
  add('appointments', [
    appt(lerato, 'u-karin', [svc('Fill'), svc('French')], d1, 9, 'confirmed', { price: 380, customer_note: 'Same nude colour please, with a French tip.' }),
    appt(anika, 'u-karin', [svc('Fill')], d2, 11, 'requested', { price: 400, customer_note: 'Would love this design for my wedding anniversary!' }),
    appt(zanele, 'u-thandi', [svc('Evo'), svc('Nailart')], d3, 13, 'requested', { price: 400 }),
    appt(priya, 'u-thandi', [svc('Fill')], d2, 10, 'confirmed', { price: 350 }),
    appt(priya, 'u-mia', [svc('Day make-up')], d1, 14, 'confirmed', { location: 'client', address: '5 Jacaranda Ave, Centurion', distance_km: 25, travel_fee: 240, price: 690 }),
    appt(elmarie, 'u-karin', [svc('Fill')], 0, 14, 'confirmed', { price: 380 }),
    appt(zanele, 'u-thandi', [svc('Soak-off and')], 0, 15, 'confirmed', { price: 120 }),
    appt(lerato, 'u-mia', [svc('Brow')], 0, 11, 'confirmed', { price: 180 }),
  ]);
  const doneToday = add('appointments', [appt(anika, 'u-karin', [svc('Sculptures/'), svc('Nailart')], 0, 9, 'completed', { price: 520 })])[0];
  add('payments', [{ appointment_id: doneToday.id, client_id: anika.id, amount: 520, method: 'Card', kind: 'payment', recorded_by: 'u-karin', created_at: doneToday.end_at }]);

  // group / bridal booking request
  const wedding = day(at(nextWorkday(24, [6]), 9));
  add('group_bookings', [{ client_id: zanele.id, event_type: 'Wedding', event_date: wedding, ready_by: '13:00', location: 'client', address: 'Oakfield Farm, Muldersdrift', distance_km: 35, people: [
    { name: 'Zanele (bride)', service_ids: [svc('Bridal').id, svc('Lash lift').id] }, { name: 'Thuli (bridesmaid)', service_ids: [svc('Evening').id] },
    { name: 'Nomsa (bridesmaid)', service_ids: [svc('Evening').id] }, { name: 'Mom', service_ids: [svc('Day make-up').id] }], notes: 'Ceremony at 14:00. Natural, glowy look please.', status: 'requested', quote_total: 0 }]);
  add('waitlist', [{ client_id: michelle.id, date: day(at(d2, 9)), service_ids: [svc('Fill').id], service_names: 'Fill', staff_id: 'u-karin', time_from: '08:00', time_to: '12:00', note: 'Mornings only', status: 'waiting' }]);

  // ---------- vouchers, packages, retail ----------
  const yr = (n) => day(at(n, 9));
  const v1 = add('vouchers', [
    { code: 'GIFT7K2M', value: 500, balance: 500, client_id: anika.id, recipient_name: 'Anika’s sister Carla', source: 'sold', expires_on: yr(330), note: 'Birthday gift' },
    { code: 'GIFT3H9P', value: 400, balance: 120, client_id: lerato.id, recipient_name: 'Lerato', source: 'gift', expires_on: yr(200), note: '' },
  ]);
  add('payments', [{ voucher_id: v1[0].id, client_id: anika.id, amount: 500, method: 'Card', kind: 'voucher_sale', recorded_by: 'u-karin', created_at: at(-20, 12).toISOString() }]);
  const tpl = add('package_templates', [
    { name: '5 Fills package', service_id: svc('Fill').id, sessions: 5, price: 1650, valid_days: 180, description: 'Five fills for the price of four and a half – save R100.', active: true },
    { name: 'Brow maintenance (4 sessions)', service_id: svc('Brow').id, sessions: 4, price: 640, valid_days: 150, description: 'Shape and tint every 4 weeks.', active: true },
  ]);
  const pk = add('client_packages', [{ client_id: elmarie.id, template_id: tpl[0].id, name: tpl[0].name, service_id: svc('Fill').id, sessions_total: 5, sessions_left: 3, price: 1650, expires_on: yr(120), created_at: at(-50, 10).toISOString() }]);
  add('payments', [{ client_package_id: pk[0].id, client_id: elmarie.id, amount: 1650, method: 'EFT', kind: 'package_sale', recorded_by: 'u-karin', created_at: at(-50, 10).toISOString() }]);

  const stock = add('stock_items', [
    ['Biogel clear base', 'Bio Sculpture', 'Gels', 'pot', 3, 2, 3, 'Bio Sculpture rep', 180, null],
    ['Evo colour gel – Nude Blush', 'Bio Sculpture', 'Colour gels', 'pot', 1, 1, 2, 'Bio Sculpture rep', 165, null],
    ['Biolygel clear', 'Biolygel', 'Gels', 'tube', 2, 2, 2, 'Nail supply store', 320, null],
    ['Top coat (no wipe)', 'Bio Sculpture', 'Gels', 'bottle', 4, 2, 2, 'Bio Sculpture rep', 150, null],
    ['Full cover tips – almond', 'Generic', 'Tips & forms', 'box', 0, 1, 2, 'Nail supply store', 95, null],
    ['Acetone 1L', 'Generic', 'Removal', 'bottle', 2, 1, 2, 'Pharmacy', 85, null],
    ['Lint-free wipes', 'Generic', 'Consumables', 'pack', 6, 3, 4, 'Nail supply store', 45, null],
    ['Foundation – shade range', 'Example brand', 'Make-up', 'set', 1, 1, 1, 'Make-up wholesaler', 950, null],
    ['Lash lift kit', 'Example brand', 'Lashes & brows', 'kit', 1, 1, 1, 'Make-up wholesaler', 780, null],
    ['Cuticle oil (retail)', 'Ethos', 'Retail', 'bottle', 8, 4, 6, 'Ethos supplier', 60, 120],
    ['Hand cream (retail)', 'Ethos', 'Retail', 'tube', 5, 3, 6, 'Ethos supplier', 70, 145],
    ['Gloves (medium)', 'Generic', 'Hygiene', 'box of 100', 1, 1, 2, 'Pharmacy', 110, null],
  ].map(([name, brand, category, unit, qty, min_qty, reorder_qty, supplier, cost, sell_price]) => ({ name, brand, category, unit, qty, min_qty, reorder_qty, supplier, supplier_contact: supplier === 'Ethos supplier' ? 'orders@example.com' : '', cost, sell_price, retail: !!sell_price, notes: '', active: true })));
  const oil = stock[9], cream = stock[10];
  [[lerato, [[oil, 1]], 'u-karin', -21], [anika, [[oil, 1], [cream, 1]], 'u-karin', -28], [zanele, [[cream, 1]], 'u-thandi', -14], [null, [[oil, 2]], 'u-karin', -2]].forEach(([c, items, by, d]) => {
    const total = items.reduce((t, [it, q]) => t + it.sell_price * q, 0);
    const sale = add('sales', [{ client_id: c?.id || null, appointment_id: null, items: items.map(([it, q]) => ({ item_id: it.id, name: it.name, qty: q, price: it.sell_price })), total, staff_id: by, created_at: at(d, 15).toISOString() }])[0];
    add('payments', [{ sale_id: sale.id, client_id: c?.id || null, amount: total, method: 'Card', kind: 'retail', recorded_by: by, created_at: at(d, 15).toISOString() }]);
  });
  add('order_items', [
    { item_id: stock[4].id, name: stock[4].name, qty: 2, supplier: stock[4].supplier, status: 'to_order', note: '' },
    { item_id: stock[2].id, name: stock[2].name, qty: 2, supplier: stock[2].supplier, status: 'ordered', note: '', ordered_at: at(-2, 10).toISOString() },
  ]);

  // ---------- bookkeeping ----------
  const purchases = add('purchases', [
    { date: day(at(-45, 9)), supplier: 'Bio Sculpture rep', invoice_no: 'BS-10442', items: [{ item_id: stock[0].id, name: stock[0].name, qty: 3, unit_cost: 180 }, { item_id: stock[3].id, name: stock[3].name, qty: 2, unit_cost: 150 }], total: 840, vat_amount: 0, paid: true, receipt_path: '' },
    { date: day(at(-16, 9)), supplier: 'Ethos supplier', invoice_no: 'ETH-2281', items: [{ item_id: oil.id, name: oil.name, qty: 6, unit_cost: 60 }, { item_id: cream.id, name: cream.name, qty: 6, unit_cost: 70 }], total: 780, vat_amount: 0, paid: false, receipt_path: '' },
  ]);
  const exp = (dd, category, supplier, description, amount, extra = {}) => ({ date: day(at(dd, 9)), category, supplier, description, amount, vat_amount: 0, method: 'EFT', paid: true, due_date: null, receipt_path: '', recurring: 'none', purchase_id: null, created_by: 'u-karin', ...extra });
  const expenses = [];
  for (const m of [-60, -30, 0]) {
    expenses.push(exp(m - 2, 'Rent / home office', 'Home', 'Home rent (business share worked out in reports)', 9500, { recurring: 'monthly' }));
    expenses.push(exp(m - 1, 'Electricity & water', 'City Power', 'Electricity and water', 2100, { recurring: 'monthly' }));
    expenses.push(exp(m - 1, 'Phone & internet', 'Vodacom', 'Cellphone and fibre', 899, { recurring: 'monthly' }));
    expenses.push(exp(m - 3, 'Bank & card fees', 'Bank', 'Bank charges and card machine fees', 245));
  }
  expenses.push(exp(-45, 'Stock purchases', 'Bio Sculpture rep', 'Invoice BS-10442', 840, { purchase_id: purchases[0].id }));
  expenses.push(exp(-16, 'Stock purchases', 'Ethos supplier', 'Invoice ETH-2281', 780, { purchase_id: purchases[1].id, paid: false, due_date: day(at(14, 9)), method: 'EFT' }));
  expenses.push(exp(-38, 'Marketing & advertising', 'Facebook', 'Boosted post – festive specials', 350, { method: 'Card' }));
  expenses.push(exp(-25, 'Training & courses', 'Nail academy', 'Advanced nail art course deposit', 1200));
  expenses.push(exp(-10, 'Equipment & tools', 'Beauty supplier', 'New LED lamp', 1450, { method: 'Card' }));
  expenses.push(exp(-30, 'Salaries & commission', 'Thandi (example)', 'Commission – previous month', 1180, { commission_staff_id: 'u-thandi' }));
  const ex = add('expenses', expenses);
  purchases[0].expense_id = ex.find((e) => e.purchase_id === purchases[0].id).id; purchases[1].expense_id = ex.find((e) => e.purchase_id === purchases[1].id).id;
  add('commission_payments', [{ staff_id: 'u-thandi', period_from: day(at(-60, 9)), period_to: day(at(-31, 9)), amount: 1180, expense_id: ex.find((e) => e.commission_staff_id).id }]);
  add('cashups', [{ date: day(at(-1, 9)), expected: 660, counted: 650, difference: -10, note: 'R10 short – change given', created_by: 'u-karin' }]);
  add('logbook', [
    { date: day(at(-33, 9)), from_place: 'Home studio', to_place: 'Midrand (client)', purpose: 'On-location make-up – Zanele', km: 36, business: true, created_by: 'u-mia' },
    { date: day(at(-16, 9)), from_place: 'Home studio', to_place: 'Ethos supplier', purpose: 'Collect stock', km: 22, business: true, created_by: 'u-karin' },
    { date: day(at(-25, 9)), from_place: 'Home studio', to_place: 'Nail academy', purpose: 'Training course', km: 48, business: true, created_by: 'u-karin' },
  ]);
  T('settings')[0].next_receipt_no = 4; T('settings')[0].next_quote_no = 2; T('settings')[0].next_invoice_no = 2;
  add('documents', [
    { type: 'receipt', number: 'REC-0001', client_id: anika.id, appointment_id: doneToday.id, lines: [{ text: 'Sculptures + nail art', qty: 1, price: 520 }], subtotal: 520, vat_amount: 0, total: 520, status: 'paid', created_by: 'u-karin', created_at: doneToday.end_at },
    { type: 'invoice', number: 'INV-0001', client_id: zanele.id, lines: [{ text: 'Evening make-up on location', qty: 1, price: 650 }, { text: 'Travel fee (18 km)', qty: 1, price: 198 }], subtotal: 848, vat_amount: 0, total: 848, status: 'paid', created_by: 'u-mia', created_at: at(-33, 18).toISOString() },
  ]);

  // staff photos (illustrated placeholders – Karin uploads real ones)
  for (const [id, f] of [['u-karin', 'karin'], ['u-thandi', 'thandi'], ['u-mia', 'mia'], ['u-precious', 'precious'], ['u-sonja', 'sonja']]) {
    const path = `team/${f}.jpg`; await be.upload(path, await (await fetch(`${import.meta.env.BASE_URL}demo/staff-${f}.jpg`)).blob());
    T('profiles').find((x) => x.id === id).photo_path = path;
  }

  // ---------- gallery ----------
  const albums = add('albums', [{ name: 'Nails', sort: 1 }, { name: 'Make-up', sort: 2 }, { name: 'Lashes & brows', sort: 3 }, { name: 'Nail art', sort: 4 }, { name: 'Specials', sort: 5 }]);
  const wm = DEFAULT_SETTINGS.watermark_text;
  const pic = async (file) => watermarkPhoto(await (await fetch(`${import.meta.env.BASE_URL}demo/${file}.jpg`)).blob(), wm);
  for (let i = 0; i < DEMO_PICS.length; i++) {
    const [file, caption, album, staffId, ci, visibility = 'public', before] = DEMO_PICS[i];
    const w = await pic(file); const th = await thumbnail(w); const id = crypto.randomUUID();
    await be.upload(`media/${id}.jpg`, w); await be.upload(`thumbs/${id}.jpg`, th);
    let before_path = null;
    if (before) { before_path = `media/${id}-before.jpg`; await be.upload(before_path, await pic(before)); }
    add('media', [{ id, album_id: albums.find((a) => a.name === album).id, client_id: ci === null ? null : clients[ci].id, staff_id: staffId, type: 'photo', path: `media/${id}.jpg`, thumb_path: `thumbs/${id}.jpg`, before_path, caption, services: '', visibility, uploaded_by: staffId, backed_up: i < 6, created_at: new Date(Date.now() - (DEMO_PICS.length - i) * 4 * 864e5).toISOString() }]);
  }
  const media = T('media');
  add('comments', [
    { media_id: media[0].id, user_id: 'u-lerato', author_name: 'Lerato Mokoena', body: 'Obsessed with this colour! 😍', status: 'approved' },
    { media_id: media[2].id, user_id: 'u-lerato', author_name: 'Lerato Mokoena', body: 'Can I get this for my next fill?', status: 'pending' },
    { media_id: media[1].id, user_id: null, author_name: 'Anika van Wyk', body: 'Love my nails, thank you Karin!', status: 'approved' },
  ]);
  add('reviews', [
    { client_id: lerato.id, appointment_id: hist[2].id, staff_id: 'u-karin', user_id: 'u-lerato', author_name: 'Lerato M.', rating: 5, body: 'Karin is so precise and the nail art lasted three weeks. Best in town!', status: 'approved', created_at: at(-20, 18).toISOString() },
    { client_id: zanele.id, appointment_id: hist[12].id, staff_id: 'u-mia', user_id: null, author_name: 'Zanele D.', rating: 5, body: 'Mia came to my house and my make-up stayed perfect all night.', status: 'approved', created_at: at(-32, 18).toISOString() },
    { client_id: anika.id, appointment_id: hist[13].id, staff_id: 'u-mia', user_id: null, author_name: 'Anika v.W.', rating: 4, body: 'Lovely lash lift, very relaxing.', status: 'approved', created_at: at(-11, 18).toISOString() },
    { client_id: priya.id, appointment_id: hist[9].id, staff_id: 'u-thandi', user_id: null, author_name: 'Priya N.', rating: 5, body: 'Thandi was so gentle with my natural nails.', status: 'pending', created_at: at(-1, 18).toISOString() },
  ]);
  add('backup_log', media.filter((m) => m.backed_up).map((m) => ({ media_id: m.id, path: `Nelipot Nails and Beauty/Albums/${albums.find((a) => a.id === m.album_id).name}/${m.caption}.jpg`, ok: true })));

  // ---------- specials, qualifications ----------
  await be.upload('specials/festive.jpg', await thumbnail(await pic('teal-gold-glitter'), 900));
  add('specials', [
    { title: 'Festive Sparkle Special', description: 'Biogel overlay with gold glitter accent nails – perfect for the festive season.', price_text: 'R390 (save R40)', image_path: 'specials/festive.jpg', valid_from: day(new Date()), valid_to: day(at(30, 9)), active: true, service_id: svc('Biogel').id },
    { title: 'Matric Dance Glam', description: 'Evening make-up plus a gel overlay – book together and save R150.', price_text: 'Save R150', image_path: '', valid_from: day(new Date()), valid_to: day(at(45, 9)), active: true, service_id: svc('Evening').id },
  ]);
  add('qualifications', [
    { staff_id: 'u-karin', title: 'Nail Technician Diploma (example – Karin to update)', institution: 'Training academy name', year: '2019', description: 'Overlays, sculptures, hygiene and nail health.', cert_path: '', sort: 1 },
    { staff_id: 'u-karin', title: 'Biolygel Certified Technician (example)', institution: 'Product supplier', year: '2021', description: 'Acrylic gel sculptures and fills.', cert_path: '', sort: 2 },
    { staff_id: 'u-thandi', title: 'Gel Overlay Certificate (example)', institution: 'Bio Sculpture', year: '2022', description: 'Biogel and Evo overlays.', cert_path: '', sort: 3 },
    { staff_id: 'u-mia', title: 'Professional Make-up Artistry (example)', institution: 'Make-up school', year: '2020', description: 'Bridal, editorial and evening make-up.', cert_path: '', sort: 4 },
    { staff_id: 'u-mia', title: 'Lash Lift & Tint (example)', institution: 'Lash academy', year: '2023', description: 'Includes patch testing and eye safety.', cert_path: '', sort: 5 },
  ]);

  // ---------- chat, notifications, broadcasts ----------
  add('messages', [
    { client_id: lerato.id, sender: 'customer', sender_id: 'u-lerato', body: 'Hi Karin! Is it okay if I bring my own colour for my fill?', created_at: at(-2, 18, 10).toISOString(), read_at: at(-2, 19).toISOString() },
    { client_id: lerato.id, sender: 'staff', sender_id: 'u-karin', body: 'Hi Lerato! Of course, bring it along 💅', created_at: at(-2, 19, 2).toISOString(), read_at: at(-2, 19, 30).toISOString() },
    { client_id: anika.id, sender: 'customer', sender_id: null, body: 'Do you have space on Saturday for a soak-off?', created_at: at(0, 8, 15).toISOString(), read_at: null },
  ]);
  add('notifications', [{ user_id: 'u-lerato', title: 'Booking confirmed', body: 'Karin confirmed your fill appointment.', link: '/my-bookings', read: false }]);
  add('broadcasts', [{ title: 'Festive Sparkle Special 🎄', body: 'Biogel overlay with gold glitter accents for R390 until the end of January. Book in the app!', link: '/specials', audience: { who: 'opted_in' }, sent_count: 4, created_by: 'u-karin', created_at: at(-3, 12).toISOString() }]);
}
