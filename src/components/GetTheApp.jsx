// "Use it anywhere": links between the web app and the Android app, shown where it helps.
import { useEffect, useState } from 'react';
import { CONFIG } from '../config.js';
import { installedAsWebApp, openOutside, platform, shareLink, webLink } from '../lib/links.js';
import { useApp } from '../lib/app.jsx';

function Qr({ text, size = 150 }) {
  const [src, setSrc] = useState('');
  useEffect(() => { import('qrcode').then((Q) => Q.toDataURL(text, { margin: 1, width: size * 2, color: { dark: '#0b0d0d', light: '#ffffff' } })).then(setSrc).catch(() => {}); }, [text, size]);
  return src ? <img src={src} alt="QR code for the web app" width={size} height={size} style={{ borderRadius: 12, background: '#fff', padding: 6 }} /> : null;
}

const PlayButton = () => (
  <button className="btn gold" style={{ maxWidth: '100%', whiteSpace: 'normal' }} onClick={() => openOutside(CONFIG.playStoreUrl)}>▶ Get it on Google Play</button>
);

/** Full card for About / More. */
export function GetTheApp() {
  const { toast } = useApp();
  const p = platform();
  const host = CONFIG.webUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const share = async () => { const r = await shareLink('/'); if (r === 'copied') toast('Link copied'); };
  return (
    <div className="card mt col" id="get-the-app">
      <h2>Use it anywhere</h2>
      <div className="small muted">The Android app and the web app are the same app: sign in with the same email and password and you see the same bookings, chats, photos and wallet on your phone, tablet or computer.</div>
      {p === 'android-app' && <>
        <div className="item" style={{ cursor: 'default' }}><span>🌐</span><div className="grow"><div className="t">On a computer or iPhone</div><div className="s">Open <b>{host}</b> in any browser</div></div></div>
        <div className="row wrap gap-s"><button className="btn teal" onClick={share}>📤 Share the app</button><button className="btn" onClick={() => openOutside(CONFIG.webUrl)}>Open the web app</button>{CONFIG.playStoreLive && <button className="btn" onClick={() => openOutside(CONFIG.playStoreUrl)}>⭐ Rate us</button>}</div>
      </>}
      {p === 'android-web' && <>
        {CONFIG.playStoreLive ? <><div className="small">Get the Android app for phone notifications and reminders. Links to {host} then open straight in the app.</div><PlayButton /></> : <div className="small">The Android app is coming to Google Play soon. Until then, add this page to your home screen: tap ⋮ then <b>Add to Home screen</b>.</div>}
        <button className="btn teal" onClick={share}>📤 Share the app</button>
      </>}
      {p === 'ios-web' && <>
        {installedAsWebApp() ? <div className="small">✓ You are using the app from your home screen.</div> : <div className="small">On iPhone, use the web app: tap the <b>Share</b> button (the square with an arrow) in Safari, then <b>Add to Home Screen</b>. It opens full screen like an app.</div>}
        <button className="btn teal" onClick={share}>📤 Share the app</button>
      </>}
      {p === 'desktop' && (
        <div className="row wrap" style={{ alignItems: 'center', gap: 16 }}>
          <Qr text={webLink('/')} />
          <div className="col grow" style={{ minWidth: 180, flex: 1, overflow: 'hidden' }}>
            <div className="small">Scan with your phone to open the app there{CONFIG.playStoreLive ? ', or get the Android app from Google Play' : ''}.</div>
            <div className="small">Web address: <a href={CONFIG.webUrl} target="_blank" rel="noreferrer">{host}</a></div>
            <div className="col gap-s" style={{ alignItems: 'flex-start' }}>{CONFIG.playStoreLive && <PlayButton />}<button className="btn teal" onClick={share}>📋 Copy link</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Small banner for visitors on an Android phone's browser once the app is on Google Play. */
export function AppBanner() {
  const [hide, setHide] = useState(() => { try { return localStorage.getItem('nn-hide-app-banner') === '1'; } catch { return false; } });
  if (hide || platform() !== 'android-web' || !CONFIG.playStoreLive) return null;
  const close = () => { setHide(true); try { localStorage.setItem('nn-hide-app-banner', '1'); } catch { /* ignore */ } };
  return (
    <div className="card row goldline" style={{ alignItems: 'center' }}>
      <img src={import.meta.env.BASE_URL + 'icon-192.png'} alt="" width="40" height="40" style={{ borderRadius: 10 }} />
      <div className="grow small"><b>Get the Android app</b><br />Reminders and notifications on your phone.</div>
      <button className="btn sm gold" onClick={() => openOutside(CONFIG.playStoreUrl)}>Get it</button>
      <button className="btn sm ghost" aria-label="Close" onClick={close}>✕</button>
    </div>
  );
}
