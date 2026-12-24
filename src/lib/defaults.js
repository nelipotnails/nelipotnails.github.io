// Karin's 2023 price list and the starting settings (used by the demo and by supabase/seed.sql).
import { DEFAULT_PERMISSIONS, DEFAULT_ROLES } from './permissions.js';
export { DEFAULT_ROLES };

export const PRICE_LIST = [
  // department: which part of the business; mobile: can be done at the client's place
  { category: 'Overlays', name: 'Biogel Clear/Colour Overlay', department: 'Nails', price_from: 350, duration_min: 75 },
  { category: 'Overlays', name: 'Evo Clear/Colour Overlay', department: 'Nails', price_from: 350, duration_min: 75 },
  { category: 'Overlays', name: 'French Overlay Options', department: 'Nails', price_from: 20, price_to: 40, price_text: 'R20 – R40 extra', duration_min: 15, is_addon: true },
  { category: 'Overlays', name: 'Nailart per nail', department: 'Nails', price_from: 5, price_to: 50, price_text: 'R5 – R50+', duration_min: 15, is_addon: true, note: 'Depending on detail – please specify before your appointment what you would like to have done.' },
  { category: 'Sculptures & Extensions', name: 'Sculptures/Extensions/Fullcovertips', department: 'Nails', price_from: 450, duration_min: 120 },
  { category: 'Sculptures & Extensions', name: 'Biolygel Sculptures (Acrylic Gel)', department: 'Nails', price_from: 500, duration_min: 120 },
  { category: 'Fills', name: 'Fill', department: 'Nails', price_from: 350, price_to: 400, duration_min: 90, note: 'Depending on length.' },
  { category: 'Soak-offs & Maintenance', name: 'Soak-off (my work)', department: 'Nails', price_from: 50, duration_min: 30 },
  { category: 'Soak-offs & Maintenance', name: 'Soak-off and Maintenance', department: 'Nails', price_from: 120, duration_min: 45, note: 'Removal / Express Preparation / Ethos Nourishing Nailcare.' },
  { category: 'Soak-offs & Maintenance', name: 'Soak-off of nails not done by me', department: 'Nails', price_text: 'POA', duration_min: 45, note: 'Depending on product and amount of time it takes to remove.' },
  { category: 'Repairs', name: 'Silk repair for natural nail', department: 'Nails', price_from: 20, price_to: 30, duration_min: 15, is_addon: true, note: 'Depending on nail damage.' },
  { category: 'Repairs', name: 'Sculpture/Tip Repair', department: 'Nails', price_from: 35, price_to: 50, duration_min: 20, is_addon: true },
];

// Example beauty services for the demo only (Karin adds her own real ones in the app)
export const EXAMPLE_BEAUTY = [
  { category: 'Make-up', name: 'Day make-up', department: 'Make-up', price_from: 450, duration_min: 60, mobile: true, note: 'Example – Karin to update' },
  { category: 'Make-up', name: 'Evening / matric dance make-up', department: 'Make-up', price_from: 650, duration_min: 75, mobile: true },
  { category: 'Make-up', name: 'Bridal make-up (incl. trial)', department: 'Make-up', price_from: 1500, duration_min: 120, mobile: true },
  { category: 'Lashes & brows', name: 'Lash lift and tint', department: 'Lashes & brows', price_from: 380, duration_min: 60, note: 'Patch test 48 hours before first treatment' },
  { category: 'Lashes & brows', name: 'Brow shape and tint', department: 'Lashes & brows', price_from: 180, duration_min: 30 },
  { category: 'Waxing', name: 'Full leg wax', department: 'Waxing', price_from: 320, duration_min: 45 },
];

export const DEPARTMENTS = ['Nails', 'Make-up', 'Lashes & brows', 'Skin care', 'Waxing', 'Massage', 'Hair'];

export const EXPENSE_CATEGORIES = ['Stock purchases', 'Equipment & tools', 'Rent / home office', 'Electricity & water', 'Phone & internet', 'Marketing & advertising', 'Training & courses', 'Vehicle & travel', 'Bank & card fees', 'Insurance', 'Salaries & commission', 'Repairs & maintenance', 'Cleaning & laundry', 'Software & subscriptions', 'Professional fees', 'Other'];
export const HOME_OFFICE_CATEGORIES = ['Rent / home office', 'Electricity & water', 'Repairs & maintenance', 'Cleaning & laundry'];

export const QUESTIONNAIRE = [
  { key: 'allergies', q: 'Do you have any allergies (e.g. acrylates, latex, acetone, fragrance, make-up or lash glue)?' },
  { key: 'pregnant', q: 'Are you pregnant or breastfeeding?' },
  { key: 'diabetes', q: 'Do you have diabetes, circulation problems or a heart condition?' },
  { key: 'skin', q: 'Do you have a skin or nail condition (eczema, psoriasis, fungal infection) or any cuts or open wounds on the area?' },
  { key: 'meds', q: 'Do you take medication that affects your skin or blood (e.g. blood thinners, Roaccutane, steroids)?' },
  { key: 'eyes', q: 'Do you wear contact lenses or have an eye condition? (lashes, brows and make-up)' },
  { key: 'reaction', q: 'Have you ever had a reaction to a beauty treatment?' },
];

export const INDEMNITY_TEXT = `Client indemnity and consent – Nelipot Nails and Beauty

1. I confirm that the information I give in the health questionnaire is true and complete, and I will tell the salon before every treatment if anything changes.
2. I understand that beauty treatments (including nail enhancements, make-up, lash and brow treatments and waxing) can cause allergic reactions, sensitivity, irritation or damage to the natural nail, skin or eyes, even when done correctly. A patch test may be needed.
3. I will follow the aftercare advice I am given. Problems caused by not following aftercare, by picking or peeling product, or by work done elsewhere are not the salon's responsibility.
4. I accept the treatment at my own risk and, to the extent the law allows, I indemnify and hold Nelipot Nails and Beauty, its owner and staff harmless against any claim for loss, injury or damage arising from the treatment, except where caused by their gross negligence.
5. I agree to the cancellation policy and that photos of my nails or make-up may be taken for my record and, if I allow it, for the gallery.
6. I consent to Nelipot Nails and Beauty keeping my details and health information to treat me safely, as allowed by the Protection of Personal Information Act (POPIA). I may ask for it to be corrected or deleted.

(Template – Karin, please have this checked by a legal adviser before you rely on it.)`;

export const DEFAULT_SETTINGS = {
  business_name: 'Nelipot Nails and Beauty',
  owner_name: 'Karin',
  tagline: 'Nails, make-up and beauty – done with love.',
  phone: '083 469 9838',
  whatsapp: '083 469 9838',
  instagram: 'Nelipot Nails',
  instagram_url: 'https://www.instagram.com/',
  tiktok: 'https://www.tiktok.com/@nelipot_nails',
  email: 'nelipotnailsandbeauty@gmail.com',
  address: 'Potchefstroom · street address shared when your booking is confirmed',
  price_list_visible: true,
  price_list_title: 'Price list',
  price_list_footer: 'Appointments can be made in the app, or on WhatsApp 083 469 9838.',
  watermark_text: 'Nelipot Nails and Beauty',
  slot_step: 30,
  booking_lead_hours: 2,
  booking_days_ahead: 60,
  cancellation_policy: 'Please give at least 24 hours notice if you need to cancel or move your appointment. Late cancellations and no-shows may be asked for a deposit on their next booking.',
  deposit_note: 'A deposit may be requested for long sculpture appointments. EFT details are sent on WhatsApp.',
  payment_link: '',
  loyalty_every: 10,
  loyalty_reward: 'Your 10th visit gets R100 off!',
  fill_weeks: 3,
  announcement: '',
  aftercare: 'Nails: avoid hot water and harsh chemicals for the first 24 hours.\nApply cuticle oil every day – it keeps the product flexible and your natural nails healthy.\nWear gloves when cleaning or gardening.\nNever pick or peel product off – book a soak-off instead.\nBook your fill every 2–3 weeks to prevent lifting and breaks.\nContact Karin straight away if you notice lifting or a green spot.',
  onedrive_folder: 'Nelipot Nails and Beauty',
  permissions: DEFAULT_PERMISSIONS,
  departments: DEPARTMENTS,
  // indemnity
  indemnity_text: INDEMNITY_TEXT,
  indemnity_version: 1,
  questionnaire: QUESTIONNAIRE,
  // bookkeeping
  trading_name: 'Nelipot Nails and Beauty',
  vat_registered: false,
  vat_number: '',
  vat_rate: 15,
  expense_categories: EXPENSE_CATEGORIES,
  home_office_pct: 15,
  vehicle_rate_per_km: 4.84,
  invoice_footer: 'Thank you for choosing Nelipot Nails and Beauty!',
  bank_details: '',
  next_invoice_no: 1,
  next_receipt_no: 1,
  next_quote_no: 1,
  financial_year_start_month: 3,
  // on-location
  travel_fee_base: 150,
  travel_fee_per_km: 6,
  travel_free_km: 10,
  travel_buffer_min: 30,
  // marketing
  referral_reward_value: 50,
  google_review_link: '',
  review_prompt: true,
  // reminders
  reminder_hours: 24,
  reminder2_hours: 2,
  staff_agenda: true,
  reminder_text: 'Hi {name}! Just a reminder of your appointment at Nelipot Nails and Beauty on {when} for {services}. Reply here if you need to change it. See you soon!',
  // backup
  last_backup_at: null,
  auto_backup: true,
};

