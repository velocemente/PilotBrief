import type { Flight } from '../../core/flight';
import { useApp } from '../state';
import { mono } from '../theme';
import { Card, CopyButton, Note, Row, T } from '../ui';
import { Page } from './Briefing';

export function AlternatesTab({ flight }: { flight: Flight }) {
  const { change } = useApp();
  const { altRoutes, etpPoints } = flight.S;
  const routes = altRoutes ?? [], etps = etpPoints ?? [];
  if (!routes.length && !etps.length) return <Page left={<T tone="soft" style={{ textAlign: 'center' }}>The OFP lists no alternate routes or ETPs.</T>} />;
  return (
    <Page left={<>
      {routes.map((r, i) => (
        <Card key={i} title={r.title} right={<CopyButton text={r.route} label={`Copy ${r.title}`} />}>
          {r.mora ? <T size="small" bold tone="soft" style={{ paddingBottom: 8 }}>{`MORA ${r.mora} ft`}</T> : null}
          <Note label={`${r.title} route`} value={r.route} autoCorrect={false} spellCheck={false} autoCapitalize="characters" style={{ fontFamily: mono, fontSize: 15 }}
            onChange={v => change(f => { f.S.altRoutes[i].route = v; })} />
        </Card>
      ))}
      {etps.length ? <Card title="ETP coordinates">{etps.map((p, i) => <Row key={p.name} label={p.name} last={i === etps.length - 1}><T mono bold selectable>{p.lat}  {p.lon}</T><CopyButton text={`${p.lat} ${p.lon}`} label={`Copy ${p.name}`} /></Row>)}</Card> : null}
    </>} />
  );
}
