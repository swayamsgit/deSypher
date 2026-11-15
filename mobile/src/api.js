import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
const KEY = 'desypher.server';
const DEFAULT = (process.env.EXPO_PUBLIC_API || '').replace(/\/+$/, '');
// HOSTED means the app was built against a public backend (no local "python server.py" setup needed).
export const HOSTED = !!DEFAULT;
let base = DEFAULT;
export const getServer = async () => { const v = await AsyncStorage.getItem(KEY); base = (v || DEFAULT).replace(/\/+$/, ''); return base; };
export const setServer = async (v) => { base = (v || '').trim().replace(/\/+$/, ''); if (base && !/^https?:\/\//.test(base)) base = 'http://' + base; await AsyncStorage.setItem(KEY, base); return base; };
export const server = () => base;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function unreachable() {
  return new Error(base
    ? (HOSTED
      ? 'The data server could not be reached. The free host sleeps when it has been quiet, and waking it can take about a minute - it may also just be a momentary network drop.'
      : `Could not reach ${base}. Is "python server.py" running on your computer, and are both devices on the same Wi-Fi?`)
    : 'No server address set yet. Open Settings and enter your computer address.');
}

// One automatic retry after a short pause covers the common free-host cold start and
// momentary network drops, without hammering the server. onStage('retry', n) lets the
// UI say honestly what is happening instead of spinning silently.
export async function api(path, params, opts) {
  const onStage = opts && opts.onStage;
  const q = params ? '?' + Object.entries(params).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&') : '';
  const url = `${base}/api/${path}${q}`;
  const MAX = 1; // retries after the first attempt
  for (let n = 0; n <= MAX; n++) {
    if (n > 0) { onStage && onStage('retry', n); await sleep(2500); }
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 90000);
    let r;
    try { r = await fetch(url, { signal: ctrl.signal }); }
    catch (e) { clearTimeout(t); if (n < MAX) continue; throw unreachable(); }
    clearTimeout(t);
    if (r.status >= 500 && n < MAX) continue;
    let j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error((j && (j.detail || j.error)) || `Server error ${r.status}`);
    return j;
  }
  throw unreachable();
}
