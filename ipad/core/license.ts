// License keys. A key is a small signed text the app checks by itself, so it works without a network:
//   PB1.<payload>.<signature>     payload = base64url JSON, signature = ECDSA P-256 over "PB1.<payload>"
//
// Keys are for test builds and, later, for operators that hold a contract. Individual users of the App Store
// version buy inside the app (App Store guideline 3.1.1), so a key marked "beta" is refused there.
import { p256 } from '@noble/curves/nist.js';
import trusted from './license-keys.json' with { type: 'json' };

export type Channel = 'beta' | 'store';
export type Plan = 'individual' | 'operator';
export interface License { id: string; holder: string; operator: string; plan: Plan; issued: string; expires?: string }
export interface SigningKey { id: string; channels: string[]; publicKey: string }
export type LicenseCheck =
  | { status: 'valid' | 'expired'; license: License }
  | { status: 'refused'; reason: string };

const refuse = (reason: string): LicenseCheck => ({ status: 'refused', reason });

function fromBase64url(s: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(s) || s.length % 4 === 1) return null;
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let bits = 0, held = 0, n = 0;
  for (const c of s) {
    bits = ((bits << 6) | abc.indexOf(c)) & 0xffffff; held += 6;
    if (held >= 8) { held -= 8; out[n++] = (bits >> held) & 255; }
  }
  return out;
}
const ascii = (s: string) => Uint8Array.from(s, c => c.charCodeAt(0));
const utf8 = (b: Uint8Array) => decodeURIComponent([...b].map(x => '%' + x.toString(16).padStart(2, '0')).join(''));
const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

// today is the UTC date, YYYY-MM-DD. A license is good through its last day.
export function checkLicense(text: string, channel: Channel, today: string, keys: SigningKey[] = trusted.keys): LicenseCheck {
  // Mail apps wrap long lines: spaces and line breaks inside a pasted key are ignored.
  const token = text.replace(/\s+/g, '');
  if (!token) return refuse('Enter your license key.');
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'PB1') return refuse('This is not a PilotBrief license key. It starts with PB1.');
  const body = fromBase64url(parts[1]);
  const sig = fromBase64url(parts[2]);
  if (!body || !sig || sig.length !== 64) return refuse('This license key is incomplete. Copy the whole key and paste it again.');

  const signed = ascii(`${parts[0]}.${parts[1]}`);
  const key = keys.find(k => {
    try { return p256.verify(sig, signed, fromBase64url(k.publicKey)!, { lowS: false }); } catch { return false; }
  });
  if (!key) return refuse('This license key is not valid. Copy the whole key and paste it again.');
  if (!key.channels.includes(channel)) return refuse('This license key is for test versions of PilotBrief only.');

  let l: License;
  try { l = JSON.parse(utf8(body)); } catch { return refuse('This license key is not valid.'); }
  if (!l || !l.id || !l.holder || !l.operator || !['individual', 'operator'].includes(l.plan) || !isDate(l.issued) || (l.expires !== undefined && !isDate(l.expires))) {
    return refuse('This license key needs a newer version of PilotBrief.');
  }
  return { status: l.expires && l.expires < today ? 'expired' : 'valid', license: l };
}
