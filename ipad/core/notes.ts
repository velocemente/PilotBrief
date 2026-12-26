// What the briefing lists besides numbers and times, worked out as the PWA does (src/render-descent.html).
import type { DdgItem, FlightState } from './types.ts';

// 25-series items (cabin) are left out by company policy.
export const ddgItems = (S: FlightState): DdgItem[] => (S.ddgItems ?? []).filter(i => !i.code.startsWith('25-'));
export const landingDdg = (S: FlightState): DdgItem[] => (S.ddgItems ?? []).filter(i => i.tlr === 'landing' || i.tlr === 'both');
export const tlrLabel = (i: DdgItem) => ({ takeoff: '*TLR Takeoff', landing: '*TLR Landing', both: '*TLR Takeoff & Landing', '': '' })[i.tlr] || '';
export const isCdl = (i: DdgItem) => !!i.code && i.code.startsWith('C');

const HEAD: Record<string, string> = { OVERFLIGHT: '--- OVERFLIGHT PERMITS', LANDING: '--- LANDING PERMIT', TAKEOFF: '--- TAKEOFF PERMIT' };
export function permitText(S: FlightState): string {
  if (!Array.isArray(S.permits)) return (S.overflightPerms ?? '').trim();
  let type = '';
  return S.permits.map(p => {
    const head = HEAD[p.type] && p.type !== type ? HEAD[p.type] : '';
    type = p.type;
    const entry = [p.country, p.type === 'ADC' ? p.adc : p.reference].filter(Boolean).join(' ');
    return [head, entry, p.route, p.restriction, p.type === 'ADC' ? '' : p.adc].filter(Boolean).join('\n');
  }).filter(Boolean).join('\n');
}

export interface CatLine { label: string; text: string; refused: boolean }
// CAT II/III at one airport. US airports are never authorised (OpSpec C060), whatever the OFP lists.
export function catLines(S: FlightState, icao: string): CatLine[] {
  const own = (S.catIiIiiApproaches?.[icao] ?? []).map(a => (/^[KP]/.test(icao)
    ? { label: 'NOT AUTHORIZED', text: 'OpSpec C060 — US airports', refused: true }
    : { label: `CAT ${a.cat || 'II/III'}`, text: a.rwys, refused: false }));
  const restricted = (S.catIiIiiRestrictions ?? []).filter(r => r?.airport === icao && r.text)
    .map(r => ({ label: `CAT ${r.category || 'II/III'}`, text: r.text, refused: true }));
  return [...own, ...restricted];
}

export function remarksOpen(S: FlightState, category: string | null): boolean {
  return (category || S.dispatchContact?.category) === 'REQUIRED' || (S.securityMessages ?? []).some(Boolean) || S.ofpRemarksOpen === true;
}
export const callsign = (S: FlightState) => {
  const n = S.fltNum.match(/^[A-Z]{2,4}(\d+)/i)?.[1];
  return S.verbalCallsign && n ? `${S.verbalCallsign} ${n}${S.isHeavy ? ' Heavy' : ''}` : '';
};
