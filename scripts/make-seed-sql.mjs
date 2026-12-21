// Generates supabase/seed.sql from src/lib/defaults.js:  node scripts/make-seed-sql.mjs
import { writeFileSync } from 'node:fs';
import { PRICE_LIST, DEFAULT_SETTINGS, DEFAULT_ROLES } from '../src/lib/defaults.js';

const TEXT_ARRAYS = ['departments', 'expense_categories', 'perms'];
const str = (v) => `'${String(v).replace(/'/g, "''")}'`;
const q = (v, col) => {
  if (v === null || v === undefined) return 'null';
  if (Array.isArray(v) && TEXT_ARRAYS.includes(col)) return v.length ? `ARRAY[${v.map(str).join(', ')}]` : `'{}'::text[]`;
  if (typeof v === 'object') return `${str(JSON.stringify(v))}::jsonb`;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return str(v);
};
const cols = Object.keys(DEFAULT_SETTINGS);
let sql = `-- Nelipot Nails and Beauty starting data: run once after schema.sql\n\n`;
sql += `insert into roles (key, name, perms, sort) values\n` + DEFAULT_ROLES.map((r) => `  (${str(r.key)}, ${str(r.name)}, ${q(r.perms, 'perms')}, ${r.sort})`).join(',\n') + `\n  on conflict (key) do nothing;\n\n`;
sql += `insert into settings (id, ${cols.join(', ')}) values ('main', ${cols.map((c) => q(DEFAULT_SETTINGS[c], c)).join(', ')})\n  on conflict (id) do nothing;\n\n`;
sql += `insert into services (department, category, name, price_from, price_to, price_text, note, duration_min, is_addon, mobile, active, sort) values\n`;
sql += PRICE_LIST.map((s, i) => `  (${[s.department || 'Nails', s.category, s.name, s.price_from ?? null, s.price_to ?? null, s.price_text || '', s.note || '', s.duration_min, !!s.is_addon, !!s.mobile, true, i].map((v) => q(v)).join(', ')})`).join(',\n') + ';\n\n';
sql += `insert into albums (name, sort) values ('Nails', 1), ('Make-up', 2), ('Lashes & brows', 3), ('Nail art', 4), ('Specials', 5);\n\n`;
sql += `-- After Karin has registered in the app, make her the owner (use her email):\n-- update profiles set role = 'owner' where email = 'karin@example.com';\n`;
writeFileSync(new URL('../supabase/seed.sql', import.meta.url), sql);
console.log('supabase/seed.sql written');
