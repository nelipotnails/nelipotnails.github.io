-- Nelipot Nails and Beauty starting data: run once after schema.sql

insert into roles (key, name, perms, sort) values
  ('co_owner', 'Co-owner', ARRAY['calendar_all', 'bookings_manage', 'bookings_confirm', 'availability_all', 'waitlist', 'clients_view', 'clients_edit', 'private_notes', 'chat', 'gallery_upload', 'moderate', 'content_edit', 'marketing', 'till', 'vouchers', 'books_view', 'books_edit', 'reports', 'commission_own', 'commission_all', 'stock', 'stock_manage', 'team', 'settings'], 1),
  ('secretary', 'Secretary / receptionist', ARRAY['calendar_all', 'bookings_manage', 'bookings_confirm', 'availability_all', 'waitlist', 'clients_view', 'clients_edit', 'chat', 'till', 'vouchers', 'gallery_upload', 'stock'], 2),
  ('accountant', 'Accountant / bookkeeper', ARRAY['books_view', 'books_edit', 'reports', 'commission_all', 'stock'], 3),
  ('nail_tech', 'Nail technician', ARRAY['clients_view', 'chat', 'gallery_upload', 'till', 'stock', 'commission_own'], 4),
  ('makeup_artist', 'Make-up artist', ARRAY['clients_view', 'chat', 'gallery_upload', 'till', 'stock', 'commission_own'], 5),
  ('beautician', 'Beautician', ARRAY['clients_view', 'chat', 'gallery_upload', 'till', 'stock', 'commission_own'], 6)
  on conflict (key) do nothing;

insert into settings (id, business_name, owner_name, tagline, phone, whatsapp, instagram, instagram_url, tiktok, email, address, price_list_visible, price_list_title, price_list_footer, watermark_text, slot_step, booking_lead_hours, booking_days_ahead, cancellation_policy, deposit_note, payment_link, loyalty_every, loyalty_reward, fill_weeks, announcement, aftercare, onedrive_folder, permissions, departments, indemnity_text, indemnity_version, questionnaire, trading_name, vat_registered, vat_number, vat_rate, expense_categories, home_office_pct, vehicle_rate_per_km, invoice_footer, bank_details, next_invoice_no, next_receipt_no, next_quote_no, financial_year_start_month, travel_fee_base, travel_fee_per_km, travel_free_km, travel_buffer_min, referral_reward_value, google_review_link, review_prompt, reminder_hours, reminder2_hours, staff_agenda, reminder_text, last_backup_at, auto_backup) values ('main', 'Nelipot Nails and Beauty', 'Karin', 'Nails, make-up and beauty – done with love.', '083 469 9838', '083 469 9838', 'Nelipot Nails', 'https://www.instagram.com/', 'Coming soon!', '', 'Address shared when your booking is confirmed', true, 'Price list', 'Appointments can be made in the app, or on WhatsApp 083 469 9838.', 'Nelipot Nails and Beauty', 30, 2, 60, 'Please give at least 24 hours notice if you need to cancel or move your appointment. Late cancellations and no-shows may be asked for a deposit on their next booking.', 'A deposit may be requested for long sculpture appointments. EFT details are sent on WhatsApp.', '', 10, 'Your 10th visit gets R100 off!', 3, '', 'Nails: avoid hot water and harsh chemicals for the first 24 hours.
Apply cuticle oil every day – it keeps the product flexible and your natural nails healthy.
Wear gloves when cleaning or gardening.
Never pick or peel product off – book a soak-off instead.
Book your fill every 2–3 weeks to prevent lifting and breaks.
Contact Karin straight away if you notice lifting or a green spot.', 'Nelipot Nails and Beauty', '{"about":"public","prices":"public","specials":"public","gallery":"public","comments":"public","reviews":"public","qualifications":"public","team_public":"public","aftercare":"clients","staff_names":"clients"}'::jsonb, ARRAY['Nails', 'Make-up', 'Lashes & brows', 'Skin care', 'Waxing', 'Massage', 'Hair'], 'Client indemnity and consent – Nelipot Nails and Beauty

1. I confirm that the information I give in the health questionnaire is true and complete, and I will tell the salon before every treatment if anything changes.
2. I understand that beauty treatments (including nail enhancements, make-up, lash and brow treatments and waxing) can cause allergic reactions, sensitivity, irritation or damage to the natural nail, skin or eyes, even when done correctly. A patch test may be needed.
3. I will follow the aftercare advice I am given. Problems caused by not following aftercare, by picking or peeling product, or by work done elsewhere are not the salon''s responsibility.
4. I accept the treatment at my own risk and, to the extent the law allows, I indemnify and hold Nelipot Nails and Beauty, its owner and staff harmless against any claim for loss, injury or damage arising from the treatment, except where caused by their gross negligence.
5. I agree to the cancellation policy and that photos of my nails or make-up may be taken for my record and, if I allow it, for the gallery.
6. I consent to Nelipot Nails and Beauty keeping my details and health information to treat me safely, as allowed by the Protection of Personal Information Act (POPIA). I may ask for it to be corrected or deleted.

(Template – Karin, please have this checked by a legal adviser before you rely on it.)', 1, '[{"key":"allergies","q":"Do you have any allergies (e.g. acrylates, latex, acetone, fragrance, make-up or lash glue)?"},{"key":"pregnant","q":"Are you pregnant or breastfeeding?"},{"key":"diabetes","q":"Do you have diabetes, circulation problems or a heart condition?"},{"key":"skin","q":"Do you have a skin or nail condition (eczema, psoriasis, fungal infection) or any cuts or open wounds on the area?"},{"key":"meds","q":"Do you take medication that affects your skin or blood (e.g. blood thinners, Roaccutane, steroids)?"},{"key":"eyes","q":"Do you wear contact lenses or have an eye condition? (lashes, brows and make-up)"},{"key":"reaction","q":"Have you ever had a reaction to a beauty treatment?"}]'::jsonb, 'Nelipot Nails and Beauty', false, '', 15, ARRAY['Stock purchases', 'Equipment & tools', 'Rent / home office', 'Electricity & water', 'Phone & internet', 'Marketing & advertising', 'Training & courses', 'Vehicle & travel', 'Bank & card fees', 'Insurance', 'Salaries & commission', 'Repairs & maintenance', 'Cleaning & laundry', 'Software & subscriptions', 'Professional fees', 'Other'], 15, 4.84, 'Thank you for choosing Nelipot Nails and Beauty!', '', 1, 1, 1, 3, 150, 6, 10, 30, 50, '', true, 24, 2, true, 'Hi {name}! Just a reminder of your appointment at Nelipot Nails and Beauty on {when} for {services}. Reply here if you need to change it. See you soon!', null, true)
  on conflict (id) do nothing;

insert into services (department, category, name, price_from, price_to, price_text, note, duration_min, is_addon, mobile, active, sort) values
  ('Nails', 'Overlays', 'Biogel Clear/Colour Overlay', 350, null, '', '', 75, false, false, true, 0),
  ('Nails', 'Overlays', 'Evo Clear/Colour Overlay', 350, null, '', '', 75, false, false, true, 1),
  ('Nails', 'Overlays', 'French Overlay Options', 20, 40, 'R20 – R40 extra', '', 15, true, false, true, 2),
  ('Nails', 'Overlays', 'Nailart per nail', 5, 50, 'R5 – R50+', 'Depending on detail – please specify before your appointment what you would like to have done.', 15, true, false, true, 3),
  ('Nails', 'Sculptures & Extensions', 'Sculptures/Extensions/Fullcovertips', 450, null, '', '', 120, false, false, true, 4),
  ('Nails', 'Sculptures & Extensions', 'Biolygel Sculptures (Acrylic Gel)', 500, null, '', '', 120, false, false, true, 5),
  ('Nails', 'Fills', 'Fill', 350, 400, '', 'Depending on length.', 90, false, false, true, 6),
  ('Nails', 'Soak-offs & Maintenance', 'Soak-off (my work)', 50, null, '', '', 30, false, false, true, 7),
  ('Nails', 'Soak-offs & Maintenance', 'Soak-off and Maintenance', 120, null, '', 'Removal / Express Preparation / Ethos Nourishing Nailcare.', 45, false, false, true, 8),
  ('Nails', 'Soak-offs & Maintenance', 'Soak-off of nails not done by me', null, null, 'POA', 'Depending on product and amount of time it takes to remove.', 45, false, false, true, 9),
  ('Nails', 'Repairs', 'Silk repair for natural nail', 20, 30, '', 'Depending on nail damage.', 15, true, false, true, 10),
  ('Nails', 'Repairs', 'Sculpture/Tip Repair', 35, 50, '', '', 20, true, false, true, 11);

insert into albums (name, sort) values ('Nails', 1), ('Make-up', 2), ('Lashes & brows', 3), ('Nail art', 4), ('Specials', 5);

-- After Karin has registered in the app, make her the owner (use her email):
-- update profiles set role = 'owner' where email = 'karin@example.com';
