// The record behind the safety report button: when it was turned on (UTC) and where the iPad was.
// The time is recorded at once. The position comes later or not at all, so it always carries its own time
// and accuracy, and a missing position is said, never estimated.
export interface Fix { lat: number; lon: number; accuracyM: number; at: string }
export type Place = { status: 'waiting' } | { status: 'fix'; fix: Fix } | { status: 'denied' } | { status: 'none' };
export interface SafetyEvent { at: string; place: Place }

const MAX_AGE_MS = 10_000;        // an older position belongs to somewhere else: 10 seconds is over 2 km in cruise
const GOOD_M = 100;               // take it at once
export const SETTLE_MS = 30_000;  // otherwise wait this long for a better one
export const GIVE_UP_MS = 300_000; // a GPS start without a network can take minutes

export function usable(fix: Fix, activatedAt: string): boolean {
  return Number.isFinite(fix.lat) && Number.isFinite(fix.lon) && Math.abs(fix.lat) <= 90 && Math.abs(fix.lon) <= 180
    && Number.isFinite(fix.accuracyM) && fix.accuracyM >= 0      // iOS reports an invalid position as negative
    && Date.parse(fix.at) >= Date.parse(activatedAt) - MAX_AGE_MS;
}
export const isGood = (fix: Fix) => fix.accuracyM <= GOOD_M;
export const better = (a: Fix | null, b: Fix): Fix => (a && a.accuracyM <= b.accuracyM ? a : b);

// N3546.9 E14023.5: degrees and minutes to a tenth, as crews write a position.
export function formatPosition(lat: number, lon: number): string {
  const part = (v: number, digits: number, plus: string, minus: string) => {
    const tenths = Math.round(Math.abs(v) * 600);
    const deg = Math.floor(tenths / 600);
    return `${v < 0 && tenths ? minus : plus}${String(deg).padStart(digits, '0')}${((tenths - deg * 600) / 10).toFixed(1).padStart(4, '0')}`;
  };
  return `${part(lat, 2, 'N', 'S')} ${part(lon, 3, 'E', 'W')}`;
}
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const utcTime = (iso: string) => `${iso.slice(11, 19)}Z`;
export const utcDateTime = (iso: string) => `${iso.slice(8, 10)} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)} ${utcTime(iso)}`;

export function placeText(place: Place): string {
  if (place.status === 'waiting') return 'Getting the location…';
  if (place.status === 'denied') return 'Location not available: location access is off';
  if (place.status === 'none') return 'Location not available: no position was received';
  const { fix } = place;
  const accuracy = fix.accuracyM < 1000 ? `${Math.max(1, Math.round(fix.accuracyM))} m` : `${(fix.accuracyM / 1000).toFixed(1)} km`;
  return `${formatPosition(fix.lat, fix.lon)} (±${accuracy}, position at ${utcTime(fix.at)})`;
}

export function reportText(name: string, events: SafetyEvent[], narrative: string): string {
  return [...events.map(e => `${name} on: ${utcDateTime(e.at)}\n${placeText(e.place)}`), narrative.trim()].filter(Boolean).join('\n\n');
}
