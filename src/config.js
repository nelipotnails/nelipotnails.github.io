// App-wide settings. Live values come from the .env file at build time (see README).
export const CONFIG = {
  appName: 'Nelipot Nails and Beauty',
  version: '1.0.0',
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
  // Azure app registration (client id) used for Karin's OneDrive backup
  msClientId: import.meta.env.VITE_MS_CLIENT_ID || '',
  // The Butcher Apps branding
  brand: 'The Butcher Apps',
  builder: 'Willie "the Butcher" Benadie',
  supportEmail: 'thebutchers.apps@gmail.com',
  // The web app and the Android app are the same app on the same database: one account works in both.
  // webUrl: where the web app lives (a free GitHub organisation address, no personal names in it).
  webUrl: import.meta.env.VITE_WEB_URL || 'https://nelipot-nails.github.io/',
  androidId: 'za.co.butcher.nelipotnails',
  // Set VITE_PLAY_STORE_LIVE=1 once the app is on Google Play; until then the Play buttons are hidden.
  playStoreLive: import.meta.env.VITE_PLAY_STORE_LIVE === '1',
};
CONFIG.playStoreUrl = `https://play.google.com/store/apps/details?id=${CONFIG.androidId}`;

const params = new URLSearchParams(window.location.search);
// Demo mode: no server configured, or ?demo in the address. Demo data lives only on this device.
export const DEMO = !CONFIG.supabaseUrl || params.has('demo');
