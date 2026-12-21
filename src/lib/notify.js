import { api } from './backend/index.js';

// In-app notification to a client (only if they use the app).
export async function notifyClient(clientId, title, body, link) {
  const c = await api.get('clients', clientId);
  if (c?.user_id) await api.insert('notifications', { user_id: c.user_id, title, body, link, read: false });
  return c;
}
