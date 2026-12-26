// The briefing as text, for the share button: the PWA's list (composeShareText), with this app's figures.
// No crew names and no report text of airports.
import type { Flight } from './flight.ts';
import { ddgItems, permitText, tlrLabel } from './notes.ts';
import { formatNumber } from './numbers.ts';
import { utcDateTime } from './safety.ts';
import type { Figure } from './loadsheet.ts';

const clock = (t: string) => `${t.slice(0, 2)}:${t.slice(2)}Z`;
const dur = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;

export function shareText(flight: Flight, now: string): string {
  const S = flight.S;
  const { figures: f, ldgw } = flight.loadSheet();
  const out: string[] = [];
  const line = (label: string, value: string | null | undefined) => { if (value?.trim()) out.push(`${label}: ${value.trim()}`); };
  const block = (label: string, value: string | null | undefined) => { if (value?.trim()) out.push(label, ...value.trim().split('\n').map(l => `  ${l}`)); };
  const part = (label: string) => out.push('', `── ${label} ──`);
  // The published figure stays beside a changed one.
  const figure = (label: string, x: Figure) => { if (x.value !== null) out.push(`${label}: ${formatNumber(x.value)}${x.changed && x.published !== null ? ` (OFP ${formatNumber(x.published)})` : ''}`); };
  const time = (label: string, value: string, was: string) => { if (value?.length === 4) out.push(`${label}: ${clock(value)}${was && was !== value ? ` (OFP ${clock(was)})` : ''}`); };

  out.push(`PILOTBRIEF  ${S.fltNum}  ${S.date || 'no date'}`, `${S.origIcao} → ${S.destIcao}`);
  time('OUT', S.outZ, flight.publishedTimes.outZ);
  time('IN', S.etaDest, flight.publishedTimes.etaDest);
  line('ETOPS', S.etopsSpec); line('ETOPS ENTRY', S.etopsEntry);

  part('PREFLIGHT');
  line('SLOT', S.slotTime);
  out.push(`FUEL AND WEIGHT (${flight.unit})`);
  figure('Block', f.block); figure('MIN', f.min); figure('REMF', f.remf);
  if (S.ballastFuel) line('Ballast', formatNumber(S.ballastFuel));
  figure('ZFW', f.zfw); figure('TOGW', f.togw); figure('LDGW', ldgw);
  if (S.hasVzfwCkLimit) out.push('MTOW LTD BY VZFW/CK');
  line('STAB', S.stabTrim);
  const oei = S.oeiData.find(d => d.rwy === S.oeiSelectedRwy);
  if (oei) line(`OEI RWY ${oei.rwy}`, oei.coChart ? `SEE CO CHART ${oei.coChartNote ?? ''}` : oei.special && oei.proc ? oei.proc : oei.efp);
  else if (!S.oeiData.length) line('OEI', S.oeiVal);
  block('DDG', ddgItems(S).map(i => [i.code, i.desc, tlrLabel(i)].filter(Boolean).join('  ')).join('\n'));
  block('OVERFLIGHTS', permitText(S));
  if (S.hasPerishables) out.push('PERISHABLES');
  if (S.dotExemption) out.push(`${S.dotExemption.number}${S.dotExemption.altRequired ? " ALT REQ'D" : ''}`);
  line('DEP ATIS', [S.preAtisLetter, S.preAtisNotes].filter(Boolean).join('  '));
  line('DEP PARKING', S.preParkingNotes);
  block('NOTES', S.userNotes);

  part('ENROUTE');
  if (S.porWpt) line('POR', `${S.porWpt}${S.porMinf ? `  MINF ${S.porMinf}` : ''}`);
  const rest = flight.rest();
  if (rest) {
    out.push(`REST  TOC ${clock(rest.tocZ)} → ${clock(rest.restEndZ)}  ${dur(rest.totalMins)}  Crew ${rest.operatingCount}`);
    const blocks = rest.operatingCount === 3 ? rest.blocks3 : S.restSchedView === 'quarters' ? rest.blocksQ : rest.blocksH;
    for (const b of blocks ?? []) out.push(`  ${b.label}  ${clock(b.startZ)} → ${clock(b.endZ)}  ${dur(b.durationMins)}`);
  }
  block('ETP', (S.etpPoints ?? []).map(p => `${p.name}  ${p.lat} ${p.lon}`).join('\n'));
  block('ALTERNATE ROUTES', (S.altRoutes ?? []).map(r => `${r.title}${r.mora ? `  MORA ${r.mora}` : ''}\n  ${r.route}`).join('\n'));
  block('SCRATCHPAD', S.enrouteScratch);

  part('DESCENT');
  line('AIRPORT', S.descentAirport || S.destIcao);
  figure('REMF', f.remf); figure('ALT 1', f.alt1); figure('FRES', f.fres); figure('GA', f.ga);
  line('ARR ATIS', [S.descAtisLetter, S.descAtisNotes].filter(Boolean).join('  '));
  line('ARR PARKING', S.descParkingNotes);
  if (S.fcirAsap) { out.push(''); out.push(flight.safetyText()); }

  out.push('', `PilotBrief ${utcDateTime(now)}`);
  return out.join('\n');
}
