// Links between the web app and the Android app. They are the same app on the same database, so one
// account works in both. Website links (shared bookings, specials, email links) open in the Android app
// when it is installed (Android App Links), otherwise in the browser.
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { CONFIG } from '../config.js';
import { api } from './backend/index.js';
import { useApp } from './app.jsx';

export const isNative = () => Capacitor.isNativePlatform();
export function platform() {
  if (isNative()) return 'android-app';
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'android-web';
  if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios-web';
  return 'desktop';
}
export const installedAsWebApp = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

/** The public web address of a screen, e.g. webLink('/specials'). */
export const webLink = (path = '/') => CONFIG.webUrl.replace(/\/?$/, '/') + (path === '/' ? '' : '#' + path);

/** Share a link to the app (or one screen of it) with the phone's share sheet, or copy it. */
export async function shareLink(path = '/', text = `${CONFIG.appName} – book, see our work and chat to Karin.`) {
  const url = webLink(path);
  try {
    if (isNative()) { const { Share } = await import('@capacitor/share'); await Share.share({ title: CONFIG.appName, text, url }); return 'shared'; }
    if (navigator.share) { await navigator.share({ title: CONFIG.appName, text, url }); return 'shared'; }
  } catch (e) { if (e?.name === 'AbortError' || /cancel/i.test(e?.message || '')) return 'cancelled'; }
  await navigator.clipboard?.writeText(url).catch(() => {});
  return 'copied';
}

/** Open a web page outside the app (Play Store, the website) */
export function openOutside(url) {
  window.open(url, '_blank', 'noopener');
}

/** In the Android app: a tapped website link opens the matching screen; an email link signs the person in. */
export function useDeepLinks() {
  const nav = useNavigate();
  const { reloadUser, setRecovery } = useApp();
  useEffect(() => {
    if (!isNative()) return;
    let remove = () => {};
    const open = async (url) => {
      if (!url) return;
      let hash = '';
      try { hash = new URL(url).hash; } catch { return; }
      if (/access_token=/.test(hash)) {
        const type = await api.auth.fromLink(hash).catch(() => null);
        await reloadUser();
        if (type === 'recovery') setRecovery(true);
        nav('/');
      } else if (hash.startsWith('#/')) nav(hash.slice(1));
    };
    (async () => {
      const { App } = await import('@capacitor/app');
      const h = await App.addListener('appUrlOpen', ({ url }) => open(url));
      const launch = await App.getLaunchUrl().catch(() => null);
      if (launch?.url) open(launch.url);
      remove = () => h.remove();
    })().catch((e) => console.warn('links', e));
    return () => remove();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
