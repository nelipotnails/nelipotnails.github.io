import { DEMO } from '../../config.js';
import { demoBackend } from './demo.js';

let backend = demoBackend;
if (!DEMO) {
  const mod = await import('./supabase.js');
  backend = mod.supabaseBackend;
}
export default backend;
export const api = backend;
