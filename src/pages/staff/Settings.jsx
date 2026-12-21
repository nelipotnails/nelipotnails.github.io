import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp, useRows } from '../../lib/app.jsx';
import { backupPending, connectOneDrive, disconnectOneDrive, oneDriveAccount } from '../../lib/onedrive.js';
import { fmtDate } from '../../lib/util.js';
import { CONFIG, DEMO } from '../../config.js';
import { Capacitor } from '@capacitor/core';
import { Field, Page } from '../../components/ui.jsx';
import BackupPanel from './BackupPanel.jsx';

const GROUPS = [
  ['Business details', [['business_name', 'Business name'], ['owner_name', 'Owner name'], ['tagline', 'Tagline'], ['phone', 'Phone'], ['whatsapp', 'WhatsApp number'], ['email', 'Email'], ['instagram', 'Instagram name'], ['instagram_url', 'Instagram link'], ['tiktok', 'TikTok'], ['address', 'Address / directions']]],
  ['Home screen', [['announcement', 'Announcement banner (leave empty to hide)', 'area']]],
  ['Bookings', [['slot_step', 'Booking times every (minutes)', 'number'], ['booking_lead_hours', 'Minimum notice for a booking (hours)', 'number'], ['booking_days_ahead', 'How far ahead clients can book (days)', 'number'], ['fill_weeks', 'Fill due after (weeks)', 'number'], ['cancellation_policy', 'Cancellation policy', 'area']]],
  ['Payments', [['deposit_note', 'Deposit / EFT note shown when booking', 'area'], ['payment_link', 'Online payment link (e.g. Yoco, SnapScan, PayFast – optional)']]],
  ['Loyalty, referrals & reviews', [['loyalty_every', 'Loyalty reward every … visits', 'number'], ['loyalty_reward', 'Loyalty reward description'], ['referral_reward_value', 'Referral reward voucher (R)', 'number'], ['google_review_link', 'Google review link (optional)']]],
  ['Appointment reminders', [['reminder_hours', 'First reminder – hours before', 'number'], ['reminder2_hours', 'Second reminder – hours before (0 = none)', 'number'], ['reminder_text', 'WhatsApp reminder text ({name}, {when}, {services} are filled in)', 'area']]],
  ['On-location bookings', [['travel_fee_base', 'Call-out fee (R)', 'number'], ['travel_fee_per_km', 'Per km after the free distance (R)', 'number'], ['travel_free_km', 'Free distance (km)', 'number'], ['travel_buffer_min', 'Travel time added to the booking (minutes)', 'number']]],
  ['Bookkeeping & tax', [['trading_name', 'Trading name on invoices'], ['vat_number', 'VAT number (if registered)'], ['vat_rate', 'VAT rate (%)', 'number'], ['home_office_pct', 'Home office share of home costs (%)', 'number'], ['vehicle_rate_per_km', 'Vehicle claim rate per km (R) – check SARS', 'number'], ['financial_year_start_month', 'Tax year starts in month (3 = March)', 'number'], ['bank_details', 'Banking details printed on invoices and quotes', 'area'], ['invoice_footer', 'Footer on receipts and invoices']]],
  ['Watermark', [['watermark_text', 'Watermark text (with the logo)']]],
];

export default function Settings() {
  const { settings, saveSettings, toast } = useApp();
  const nav = useNavigate();
  const [f, setF] = useState(settings);
  const [od, setOd] = useState(null);
  const [prog, setProg] = useState('');
  const [albums] = useRows('albums');
  const [clients] = useRows('clients');
  const [media] = useRows('media');
  const [log] = useRows('backup_log', { order: ['created_at', 'desc'], limit: 8 });
  useEffect(() => { oneDriveAccount().then(setOd).catch(() => setOd(null)); }, []);
  const pending = media.filter((m) => !m.backed_up).length;
  const lines = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean);
  const [depText, setDepText] = useState((settings.departments || []).join('\n'));
  const [catText, setCatText] = useState((settings.expense_categories || []).join('\n'));
  const [indText, setIndText] = useState(settings.indemnity_text || '');
  const [qText, setQText] = useState((settings.questionnaire || []).map((q) => q.q).join('\n'));
  async function saveIndemnity(newVersion) {
    const old = settings.questionnaire || [];
    const questionnaire = lines(qText).map((q, i) => ({ key: old.find((o) => o.q === q)?.key || 'q' + (i + 1) + '_' + Date.now().toString(36), q }));
    await saveSettings({ indemnity_text: indText, questionnaire, ...(newVersion ? { indemnity_version: Number(settings.indemnity_version || 1) + 1 } : {}) });
    toast(newVersion ? 'New version saved – every client will be asked to sign again' : 'Saved');
  }

  async function save() {
    const patch = {};
    GROUPS.forEach(([, fields]) => fields.forEach(([k, , t]) => { patch[k] = t === 'number' ? Number(f[k]) || 0 : f[k]; }));
    patch.onedrive_folder = f.onedrive_folder;
    patch.vat_registered = !!f.vat_registered;
    patch.departments = lines(depText); patch.expense_categories = lines(catText);
    await saveSettings(patch); toast('Settings saved');
  }
  async function connect() { try { setOd(await connectOneDrive()); toast('OneDrive connected'); } catch (e) { toast(e.message); } }
  async function runBackup() {
    setProg('Starting…');
    const r = await backupPending({ albums, clients, settings }, (d, t) => setProg(`${d} of ${t}`));
    setProg(''); toast(r.total ? `Backed up ${r.done} of ${r.total}${r.failed ? `, ${r.failed} failed` : ''}` : 'Everything is already backed up');
  }

  return (
    <Page title="Settings" back>
      <div className="grid tiles mb">
        <div className="tile" onClick={() => nav('/permissions')}><span className="ic">🔐</span>Permissions</div>
        <div className="tile" onClick={() => nav('/staff')}><span className="ic">👩‍🎨</span>Team & roles</div>
        <div className="tile" onClick={() => nav('/availability')}><span className="ic">🗓️</span>Availability</div>
        <div className="tile" onClick={() => nav('/prices')}><span className="ic">🏷️</span>Price list</div>
        <div className="tile" onClick={() => document.getElementById('backup')?.scrollIntoView({ behavior: 'smooth' })}><span className="ic">💾</span>Backup & restore</div>
      </div>

      <div className="card col goldline">
        <h2>☁️ OneDrive backup</h2>
        <div className="small muted">Every photo and video is copied to <b>OneDrive / {f.onedrive_folder || 'Nelipot Nails and Beauty'} / Albums / &lt;album name&gt;</b>. Photos get the caption, client name and date printed below the picture; videos get a matching text file.</div>
        {od ? <div className="small">Connected as <b>{od}</b>{DEMO && ' (demo – nothing is really uploaded)'}</div> : <div className="small st-wait">Not connected</div>}
        <Field label="OneDrive folder name"><input value={f.onedrive_folder || ''} onChange={(e) => setF({ ...f, onedrive_folder: e.target.value })} /></Field>
        <div className="row wrap">
          {od ? <button className="btn" onClick={async () => { await disconnectOneDrive(); setOd(null); }}>Disconnect</button> : <button className="btn teal" onClick={connect}>Connect OneDrive</button>}
          <button className="btn gold" disabled={!od || !!prog} onClick={runBackup}>{prog ? `Backing up ${prog}` : `Back up now (${pending} waiting)`}</button>
        </div>
        {Capacitor.isNativePlatform() && !od && <div className="tiny st-wait">Microsoft sign-in opens best in a browser: connect OneDrive once from the web version of the app (phone or laptop browser), then tap “Back up now” there to copy photos uploaded from the Android app.</div>}
        {!DEMO && !CONFIG.msClientId && <div className="tiny st-bad">The app still needs its Microsoft app ID – see README step 4.</div>}
        {log.length > 0 && <div className="tiny muted">Last backups: {log.map((l) => `${l.path.split('/').slice(-2).join('/')} (${fmtDate(l.created_at)})`).join(' · ')}</div>}
      </div>

      <BackupPanel />
      <div className="card mt col">
        <h2>Departments (services you offer)</h2>
        <div className="small muted">One per line, e.g. Nails, Make-up, Lashes &amp; brows, Waxing. Services and staff are linked to these.</div>
        <textarea value={depText} onChange={(e) => setDepText(e.target.value)} style={{ minHeight: 140 }} />
      </div>
      <div className="card mt col">
        <h2>Indemnity & health questions</h2>
        <div className="small muted">Current version: {settings.indemnity_version || 1}. Small fixes: Save. Real changes: Save as new version – then every client must sign again before booking.</div>
        <textarea value={indText} onChange={(e) => setIndText(e.target.value)} style={{ minHeight: 220 }} />
        <Field label="Health questions (one per line, answered Yes / No)"><textarea value={qText} onChange={(e) => setQText(e.target.value)} style={{ minHeight: 160 }} /></Field>
        <div className="row wrap"><button className="btn" onClick={() => saveIndemnity(false)}>Save</button><button className="btn gold" onClick={() => saveIndemnity(true)}>Save as new version</button></div>
      </div>
      <div className="card mt col">
        <h2>Expense categories</h2>
        <textarea value={catText} onChange={(e) => setCatText(e.target.value)} style={{ minHeight: 160 }} />
        <label className="check"><input type="checkbox" checked={!!f.vat_registered} onChange={(e) => setF({ ...f, vat_registered: e.target.checked })} />Registered for VAT (invoices show VAT and become tax invoices)</label>
      </div>
      {GROUPS.map(([title, fields]) => (
        <div className="card mt col" key={title}>
          <h2>{title}</h2>
          <div className="form-grid">
            {fields.map(([k, label, t]) => (
              <Field key={k} label={label}>
                {t === 'area' ? <textarea value={f[k] || ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} /> : <input type={t === 'number' ? 'number' : 'text'} value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}
              </Field>
            ))}
          </div>
        </div>
      ))}
      <div style={{ position: 'sticky', bottom: 'calc(var(--nav-h) + 12px)', marginTop: 14 }}><button className="btn gold block" onClick={save}>Save settings</button></div>
    </Page>
  );
}
