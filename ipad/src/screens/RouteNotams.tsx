// Route NOTAMs and hazards as printed, one group per block of the OFP.
import type { Flight } from '../../core/flight';
import { Card, Disclosure, Raw } from '../ui';

interface Index { fir?: { open?: boolean; companyOpen?: boolean }[]; haz?: { open?: boolean }[]; apt?: Record<string, string> }
const SECTIONS = [['route', 'Route'], ['fir', 'FIR'], ['airway', 'Airway'], ['waypoint', 'Waypoint'], ['geographic', 'Geographic']] as const;

export function RouteNotams({ flight }: { flight: Flight }) {
  const S = flight.S;
  const ix = S.rawIndex as Index | null | undefined;
  const raw = ix ? flight.raw : null;
  const carded = new Set(flight.airports().map(a => a.icao));
  // The FIR blocks as printed take the place of the parser's one combined FIR text, never both.
  const sections = SECTIONS.filter(([k]) => S.enrouteNotams?.[k]?.trim() && !(raw && k === 'fir'));
  const others = raw ? Object.entries(raw.apt).filter(([icao]) => !carded.has(icao)) : [];
  if (!sections.length && !raw?.fir.length && !raw?.haz.length && !others.length) return null;
  return (
    <Card title="Route NOTAMs" flush>
      {sections.map(([k, label]) => <Disclosure key={k} title={`${label} company NOTAMs`} level="yellow"><Raw text={S.enrouteNotams![k]} /></Disclosure>)}
      {raw?.fir.map((b, i) => [
        <Disclosure key={`f${i}`} title={`FIR ${b.code || b.name} NOTAMs`} startOpen={ix?.fir?.[i]?.open}><Raw text={b.raw} /></Disclosure>,
        b.company.length ? <Disclosure key={`c${i}`} title="Company NOTAMs" indent={12} startOpen={ix?.fir?.[i]?.companyOpen}>{b.company.map((t, n) => <Raw key={n} text={t} indent={12} />)}</Disclosure> : null,
      ])}
      {raw?.haz.map((h, i) => <Disclosure key={`h${i}`} title={`FIR ${h.code || h.name} hazards`} startOpen={ix?.haz?.[i]?.open}><Raw text={h.text} /></Disclosure>)}
      {others.length ? (
        <Disclosure title="Other briefing airports">
          {others.map(([icao, t]) => <Disclosure key={icao} title={icao} indent={12}>{t.notams ? <Raw text={t.notams} indent={12} /> : null}{t.weather ? <Raw text={t.weather} indent={12} /> : null}</Disclosure>)}
        </Disclosure>
      ) : null}
    </Card>
  );
}
