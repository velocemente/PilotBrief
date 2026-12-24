// Airport cards: which NOTAMs go in which group, in the order the PWA draws them (src/edit.html,
// renderAptIssues / renderNotamGroups). The levels and labels are the rules' own.
import type { AirportEval, AirportRef, AirportText, CurfewEval, Engine, Level, NotamItem } from './types.ts';

export interface NotamRow { level: Level; label: string; raw: string }
export interface NotamNode { label: string; level: Level; rows: NotamRow[]; groups: NotamNode[]; open: boolean }
export interface RemarkRow { dot: 'blue' | 'yellow' | null; text: string }
export interface AirportCard {
  icao: string; role: string; time: string | null; window: string | null;
  color: Level; isEwins: boolean; alert: boolean;
  badges: { label: 'NOTAM' | 'WX' | 'CURFEW'; level: Level }[];
  overall: Level;
  weather: { level: Level; text: string }[];
  notams: (NotamNode | NotamRow)[];
  curfew: CurfewEval;
  remarks: RemarkRow[];
  weatherText: string; notamText: string; remarksWeather: string[];
}

const RANK: Record<string, number> = { red: 2, yellow: 1, green: 0, unknown: 0 };
export const worse = (a: Level, b: Level): Level => (RANK[b] > RANK[a] ? b : a);
const worstOf = (items: { level: Level }[]): Level => items.reduce<Level>((w, i) => worse(w, i.level), 'green');

const SUB: [string, string][] = [
  ['CLOSED', 'Closed'], ['TKOF_MIN', 'Takeoff Minimums / ODP'], ['APPROACH', 'Approach / Navaid'],
  ['LIGHTING', 'Runway Lighting'], ['PROCEDURE', 'Procedure Changes'], ['OTHER', 'Other'],
];
function subCategory(item: NotamItem): string {
  const l = `${item.label || ''} ${item.rowLabel || ''}`.toUpperCase();
  if (/\bCLSD\b/.test(l)) return 'CLOSED';
  if (/\bTKOF\s+MIN\b|\bTAKEOFF\s+MIN|\bODP\b|\bMIN\s+CLIMB\b|\bFT\/NM\b/.test(l)) return 'TKOF_MIN';
  if (/\bPAPI\b|\bVASI\b|\bALS\b|\bALSF\b|\bMALSR?\b|\bSSALR?\b|\bREIL\b|\bTDZ\b|\bRCLL\b|\bLGTS?\b|\bLIGHT|\bLEAD\s+OFF|\bTKOF\s+HOLD/.test(l)) return 'LIGHTING';
  if (/\bILS\b|\bLOC\b|\bGLS\b|\bG\/S\b|\bGLIDE|\bRNAV\b|\bRNP\b|\bVOR\b|\bNDB\b|\bGPS\b|\bGNSS\b|\bRAIM\b|\bDME\b|\bVORTAC\b|\bMARKER\b|\bOM\b|\bMM\b|\bIM\b|\bLOM\b|\bLMM\b|\bCAT\s+I/.test(l)) return 'APPROACH';
  if (/PROC\b|ALT\s+MA|ALT\s+MINS|DSPLCD|THR\b|CHANGE|CHG\b|\bSTAR\b|\bSID\b/.test(l)) return 'PROCEDURE';
  return 'OTHER';
}
function runwayOrder(key: string): number {
  const m = key.match(/^RWY-(\d{2})([LCR]?)/);
  return m ? Number(m[1]) * 10 + ({ L: 0, C: 1, R: 2, '': 1 } as Record<string, number>)[m[2]] : 9999;
}
const row = (i: NotamItem): NotamRow => ({ level: i.level, label: i.rowLabel || i.label || '', raw: (i.notamRaw || '').trim() });

export function notamTree(ev: AirportEval): (NotamNode | NotamRow)[] {
  const out: (NotamNode | NotamRow)[] = [];
  const flat = (label: string, items: NotamItem[], open: boolean, level = worstOf(items)): NotamNode =>
    ({ label, level, rows: items.map(row), groups: [], open });

  if (ev.starIssues.length) out.push(flat('STARs', ev.starIssues, true, 'yellow'));

  const groups = [...ev.rwyGroups.entries()]
    .map(([key, g]) => ({ key, g, items: (g.items || []).filter(i => i.level === 'red' || i.level === 'yellow') }))
    .filter(x => x.items.length);

  groups.filter(x => x.g.groupType === 'runway').sort((a, b) => runwayOrder(a.key) - runwayOrder(b.key)).forEach(({ key, g, items }) => {
    const node: NotamNode = { label: g.rwy ? `RWY ${g.rwy}` : key.replace('RWY-', 'RWY '), level: worstOf(items), rows: [], groups: [], open: false };
    for (const [cat, label] of SUB) {
      const own = items.filter(i => subCategory(i) === cat);
      // A category with one NOTAM is still kept as a group of one, so the order stays the PWA's.
      if (own.length) node.groups.push(flat(own.length === 1 ? '' : `${label} (${own.length})`, own, false));
    }
    out.push(node);
  });

  if (ev.sidIssues.length) out.push(flat('SIDs', ev.sidIssues, true, 'yellow'));

  const order = (k: string) => (k === 'TAXIWAYS' ? 0 : 1);
  groups.filter(x => x.g.groupType !== 'runway').sort((a, b) => order(a.key) - order(b.key)).forEach(({ g, items }) => {
    if (g.groupType === 'taxiway') out.push(flat('Taxiway NOTAMs', items, false, 'yellow'));
    else if (items.length === 1) out.push(row(items[0]));
    else out.push(flat('General NOTAMs', items, false));
  });
  return out;
}

export const isNode = (x: NotamNode | NotamRow): x is NotamNode => 'rows' in x;

// The Company Remarks rows (src/edit.html, renderAptOpsNotes).
function remarkRows(e: Engine, icao: string, data: AirportText): RemarkRow[] {
  const rows: RemarkRow[] = [];
  const plain = (text: string, approach = false): RemarkRow =>
    ({ dot: approach || e._isAlertRemark(text) ? 'yellow' : /^- /.test(text) ? null : 'blue', text });

  let sub = '';
  for (const r of data.remarks ?? []) {
    if (!r?.text) continue;
    if (r.subHeading && r.subHeading !== sub) rows.push(plain(r.subHeading));
    sub = r.subHeading || '';
    rows.push(plain(r.text));
  }
  for (const c of e.S.catIiIiiRestrictions ?? []) if (c.airport === icao && c.text) rows.push(plain(c.text, true));

  const entries = data.opsNotes ? e._opsNoteEntries(icao, e._opsNoteBody(icao, data.opsNotes.body)) : [];
  let carry = false;
  const isFrame = (t: string) => /^(?:SUBJECT:|[*\-_=\s]+$)/.test(t);
  entries.forEach((en, i) => {
    if (en.kind === 'etops') { carry = false; rows.push({ dot: 'blue', text: e._SUITABLE_APT_LINE }); return; }
    const parts = en.parts ?? [];
    const text = parts.join(' ');
    const next = entries[i + 1];
    const nextText = next?.kind === 'plain' ? next.parts?.[0] ?? '' : '';
    const split = en.kind === 'plain' && /\b(?:TAKE-?OFF|LANDING)\b/i.test(text) && /\bNOT\s*$/i.test(text) && /^(?:ALLOWED|PERMITTED)\b/i.test(nextText);
    const alert = e._isAlertRemark(text) || split || (carry && en.kind === 'plain' && !isFrame(text));
    carry = alert && en.kind === 'plain' && !/[.!?:]$/.test(text) && !isFrame(text);
    if (alert) parts.forEach(p => rows.push({ dot: 'yellow', text: p }));
    else rows.push({ dot: en.kind === 'dash' ? null : 'blue', text });
  });
  return rows;
}

const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}${String(min % 60).padStart(2, '0')}`;
function evalWindow(a: AirportRef): string | null {
  if (a.wxWindow) return `EVAL ${a.wxWindow.replace('Z-', 'Z–')}`;
  if (!a.eta || a.eta.length !== 4) return null;
  const m = Number(a.eta.slice(0, 2)) * 60 + Number(a.eta.slice(2));
  return `EVAL ${hhmm((m + 1380) % 1440)}–${hhmm((m + 60) % 1440)}Z`;
}

export function airportCard(e: Engine, a: AirportRef): AirportCard {
  const data = e.airportData[a.icao] ?? {};
  const ev = e.evalAirport(a.icao, a.eta, data.notams, data.weather, a.wxWindow, a.role, e.S.acftType);
  const curfew = e.evalCurfew(a.icao, a.eta, a.role);
  const cat: Record<'WX' | 'NOTAM', Level> = { WX: 'green', NOTAM: 'green' };
  ev.issues.forEach(i => { const c = e._issueCategory(i); if (c === 'WX' || c === 'NOTAM') cat[c] = worse(cat[c], i.level); });
  const badges: AirportCard['badges'] = [];
  if (RANK[cat.NOTAM]) badges.push({ label: 'NOTAM', level: cat.NOTAM });
  if (RANK[cat.WX]) badges.push({ label: 'WX', level: cat.WX });
  if (curfew.color === 'red' || curfew.color === 'yellow') badges.push({ label: 'CURFEW', level: curfew.color });
  const raw = e._rawViews?.apt[a.icao];
  return {
    icao: a.icao, role: a.role,
    time: a.role === 'ORIG' ? (a.depTime ? `DEP ${a.depTime}Z` : null) : (a.eta ? `ETA ${a.eta}Z` : null),
    window: evalWindow(a),
    color: ev.color, isEwins: ev.isEwins, alert: e._aptAlerts.has(a.icao),
    badges, overall: ev.color === 'unknown' && !badges.length ? 'unknown' : worstOf(badges),
    weather: ev.wxIssues, notams: notamTree(ev), curfew, remarks: remarkRows(e, a.icao, data),
    weatherText: raw?.weather || data.weather || '', notamText: raw?.notams || data.notams || '',
    remarksWeather: (data.remarksWeather ?? []).map(w => [w.source, w.text].filter(Boolean).join('\n')),
  };
}
