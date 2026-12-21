// Phone push notifications (Android app). Every in-app notification is also sent as a push by the
// Supabase "send-push" function (see supabase/push.sql). On the web the bell icon is used instead.
import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { api } from './backend/index.js';
import { useApp } from './app.jsx';
import { DEMO } from '../config.js';

export function usePush() {
  const { user } = useApp();
  useEffect(() => {
    // Push needs Firebase (google-services.json) in the Android build. Without it, register()
    // makes Android close the app, so only use push when the build says Firebase is set up.
    if (!user || DEMO || !Capacitor.isNativePlatform() || import.meta.env.VITE_PUSH !== 'true') return;
    let cleanup = () => {};
    (async () => {
      const { PushNotifications } = await import('@capacitor/push-notifications');
      let perm = await PushNotifications.checkPermissions();
      if (perm.receive === 'prompt') perm = await PushNotifications.requestPermissions();
      if (perm.receive !== 'granted') return;
      const a = await PushNotifications.addListener('registration', async ({ value }) => {
        const existing = await api.select('device_tokens', { eq: { token: value } }).catch(() => []);
        if (!existing.length) await api.insert('device_tokens', { user_id: user.id, token: value, platform: 'android' }).catch(() => {});
      });
      const b = await PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
        const link = notification.data?.link; if (link) window.location.hash = '#' + link;
      });
      await PushNotifications.register();
      cleanup = () => { a.remove(); b.remove(); };
    })().catch((e) => console.warn('push', e));
    return () => cleanup();
  }, [user]);
}
