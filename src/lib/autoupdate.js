// Keeps the app up to date by itself.
// Android app: asks Google Play on start and whenever the app comes back to the front. If a newer
//   version is on Play, Google's own update screen downloads and installs it, then the app restarts.
// Website: checks version.json every few minutes and when the tab comes back; when a new version is
//   published it reloads at a safe moment (tab in the background, or the next screen change).
import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { DEMO } from '../config.js';

/* global __BUILD_ID__ */
const BUILD = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : 'dev';
const EVERY = 5 * 60 * 1000;

async function checkPlay() {
  const { AppUpdate, AppUpdateAvailability, FlexibleUpdateInstallStatus } = await import('@capawesome/capacitor-app-update');
  const info = await AppUpdate.getAppUpdateInfo();
  if (info.updateAvailability !== AppUpdateAvailability.UPDATE_AVAILABLE) return;
  if (info.immediateUpdateAllowed) { await AppUpdate.performImmediateUpdate(); return; }
  if (info.flexibleUpdateAllowed) {
    const h = await AppUpdate.addListener('onFlexibleUpdateStateChange', (s) => {
      if (s.installStatus === FlexibleUpdateInstallStatus.DOWNLOADED) { h.remove(); AppUpdate.completeFlexibleUpdate().catch(() => {}); }
    });
    await AppUpdate.startFlexibleUpdate();
  }
}

export function useAutoUpdate() {
  useEffect(() => {
    if (DEMO) return undefined;
    if (Capacitor.isNativePlatform()) {
      let busy = false;
      const run = () => { if (busy) return; busy = true; checkPlay().catch((e) => console.warn('update', e)).finally(() => { busy = false; }); };
      run();
      let off = () => {};
      import('@capacitor/app').then(({ App }) => App.addListener('resume', run)).then((h) => { off = () => h.remove(); }).catch(() => {});
      return () => off();
    }
    // website
    if (BUILD === 'dev') return undefined;
    let pending = false;
    const reload = () => { if (pending) window.location.reload(); };
    async function check() {
      try {
        const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
        const v = await r.json();
        if (v.build && v.build !== BUILD) { pending = true; if (document.hidden) reload(); }
      } catch { /* offline – try again later */ }
    }
    const onVis = () => { if (document.hidden) reload(); else check(); };
    const t = setInterval(check, EVERY);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('hashchange', reload);
    check();
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('hashchange', reload); };
  }, []);
}
