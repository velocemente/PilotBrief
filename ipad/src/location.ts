// Where the iPad is, asked for only when the safety report is turned on. Works without a network on iPads with GPS.
import * as Location from 'expo-location';
import { better, GIVE_UP_MS, isGood, SETTLE_MS, usable, type Fix, type Place } from '../core/safety';

const toFix = (p: Location.LocationObject): Fix => ({
  lat: p.coords.latitude, lon: p.coords.longitude, accuracyM: p.coords.accuracy ?? NaN, at: new Date(p.timestamp).toISOString(),
});

export async function locate(activatedAt: string): Promise<Place> {
  try {
    let p = await Location.getForegroundPermissionsAsync();
    if (!p.granted && p.canAskAgain) p = await Location.requestForegroundPermissionsAsync();
    if (!p.granted || !(await Location.hasServicesEnabledAsync())) return { status: 'denied' };
  } catch { return { status: 'none' }; }
  return new Promise<Place>(resolve => {
    let best: Fix | null = null, settled = false, done = false;
    let watch: Location.LocationSubscription | null = null;
    const end = () => {
      if (done) return;
      done = true; clearTimeout(settle); clearTimeout(giveUp); watch?.remove();
      resolve(best ? { status: 'fix', fix: best } : { status: 'none' });
    };
    const offer = (p: Location.LocationObject | null) => {
      if (done || !p) return;
      const fix = toFix(p);
      if (!usable(fix, activatedAt)) return;
      best = better(best, fix);
      if (settled || isGood(best)) end();
    };
    const settle = setTimeout(() => { settled = true; if (best) end(); }, SETTLE_MS);
    const giveUp = setTimeout(end, GIVE_UP_MS);
    Location.getLastKnownPositionAsync().then(offer, () => {});
    Location.watchPositionAsync({ accuracy: Location.Accuracy.Highest, distanceInterval: 0 }, offer, end)
      .then(w => { watch = w; if (done) w.remove(); }, end);
  });
}
