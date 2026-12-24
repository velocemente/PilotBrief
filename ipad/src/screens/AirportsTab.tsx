import { useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { isNode, type AirportCard, type NotamNode, type NotamRow } from '../../core/airports';
import type { Flight } from '../../core/flight';
import { richText } from '../../core/richtext';
import type { Level } from '../../core/types';
import { useApp } from '../state';
import { levelColor, mono, radius, sp, useColors } from '../theme';
import { Badge, Button, Card, Disclosure, Dot, Field, Icon, Raw, Row, Sheet, T } from '../ui';

const STATUS: Record<Level, string> = { green: 'CLEAR', yellow: 'REVIEW', red: 'ALERT', unknown: 'NO DATA' };

// Wide screen: the list stays beside the airport. Narrow: the list sits above it.
export function AirportsTab({ flight, first }: { flight: Flight; first: string | null }) {
  const { change } = useApp();
  const c = useColors();
  const wide = useWindowDimensions().width >= 900;
  const list = flight.airports();
  const [at, setAt] = useState(Math.max(0, list.findIndex(a => a.icao === first)));
  const a = list[Math.min(at, list.length - 1)];
  if (!a) return <View style={{ padding: sp.xl }}><T tone="soft">The OFP lists no airports.</T></View>;
  const pick = (i: number) => { setAt(i); if (list[i].alert) change(f => f.seenAlert(list[i].icao)); };
  const items = list.map((x, i) => (
    <Pressable key={`${x.icao}${x.role}`} onPress={() => pick(i)} accessibilityRole="tab" accessibilityState={{ selected: i === at }} accessibilityLabel={`${x.icao}, ${x.role}, ${STATUS[x.color]}${x.alert ? ', status changed' : ''}`}
      style={({ pressed }) => ({ minHeight: 60, padding: sp.m, borderRadius: radius.m, borderLeftWidth: 5, borderLeftColor: levelColor(c, x.color), backgroundColor: i === at ? c.tintFill : c.card, opacity: pressed ? 0.6 : 1, minWidth: 148 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: sp.s }}><T mono bold tone={x.alert ? 'red' : 'main'}>{x.icao}</T>{x.alert ? <Icon name="alert" size={14} color={c.redText} /> : null}<View style={{ flex: 1 }} /><T size="tiny" bold tone={x.color}>{STATUS[x.color]}</T></View>
      <T size="caption" tone="soft">{x.role}{x.time ? `  ·  ${x.time}` : ''}</T>
    </Pressable>
  ));
  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
      {wide ? <ScrollView style={{ width: 250, flexGrow: 0 }} contentContainerStyle={{ gap: sp.s, padding: sp.l, paddingRight: 0 }}>{items}</ScrollView>
        : <ScrollView horizontal style={{ flexGrow: 0 }} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: sp.s, padding: sp.l, paddingBottom: 0 }}>{items}</ScrollView>}
      <ScrollView key={`${a.icao}${a.role}`} style={{ flex: 1 }} contentContainerStyle={{ padding: sp.l, alignItems: 'center' }}><Airport a={a} flight={flight} /></ScrollView>
    </View>
  );
}

function Airport({ a, flight }: { a: AirportCard; flight: Flight }) {
  const [paste, setPaste] = useState<'notams' | 'weather' | null>(null);
  const inside = a.curfew.delta === 0;
  const m = a.curfew.delta;
  const data = flight.engine.airportData[a.icao] ?? {};
  return (
    <View style={{ width: '100%', maxWidth: 860, gap: sp.l }}>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: sp.m, flexWrap: 'wrap' }}>
          <T size="title" bold mono>{a.icao}</T><T tone="soft">{a.role}</T>
          <View style={{ flex: 1 }} />
          {a.isEwins ? <Badge level="unknown" label="EWINS" /> : null}<Badge level={a.color} label={STATUS[a.color]} />
        </View>
        {a.time || a.window ? <T mono size="small" tone="soft">{[a.time, a.window].filter(Boolean).join('   ')}</T> : null}
      </Card>
      {a.curfew.color !== 'none' ? (
        <Card flush>
          <Disclosure first title={`Curfew${inside ? ': ETA inside curfew' : m ? `: ${m >= 60 ? `${Math.floor(m / 60)} hr ` : ''}${m % 60 ? `${m % 60} min ` : ''}to window` : ''}`} level={a.curfew.color}><Raw text={a.curfew.detail || 'Check times'} /></Disclosure>
        </Card>
      ) : null}
      <Card title="Weather" flush>
        <View style={{ paddingHorizontal: sp.l, paddingBottom: sp.m, gap: sp.s }}>
          {a.weather.length ? a.weather.map((w, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: sp.m }}>
              <View style={{ paddingTop: 6 }}><Dot level={w.level} /></View>
              <T size="small" selectable style={{ flex: 1 }}>{richText(w.text.replace(/^\s*(?:🔴|🟡|🟢)\s*/u, '')).map((p, k) => <T key={k} size="small" bold={!!p.tone} tone={p.tone ?? 'main'}>{p.text}</T>)}</T>
            </View>
          )) : <T tone="soft" size="small">No weather for this airport.</T>}
        </View>
        {a.remarksWeather.length ? <Disclosure title="Weather in the OFP remarks">{a.remarksWeather.map((t, i) => <Raw key={i} text={t} />)}</Disclosure> : null}
        <Disclosure title="Weather as printed">
          {a.weatherText ? <Raw text={a.weatherText} /> : null}
          <Button kind="plain" icon="paste" label="Paste newer weather" onPress={() => setPaste('weather')} style={{ alignSelf: 'flex-start' }} />
        </Disclosure>
      </Card>
      <Card title="NOTAMs" flush>
        {a.notams.length ? a.notams.map((n, i) => <Notam key={i} n={n} />) : <T tone="soft" size="small" style={{ paddingHorizontal: sp.l, paddingBottom: sp.m }}>{data.notams?.trim() ? 'No NOTAM needs review at the planned time. The full list is below.' : 'No NOTAMs for this airport.'}</T>}
        <Disclosure title="All NOTAMs as printed">
          {a.notamText ? <Raw text={a.notamText} /> : null}
          <Button kind="plain" icon="paste" label="Paste newer NOTAMs" onPress={() => setPaste('notams')} style={{ alignSelf: 'flex-start' }} />
        </Disclosure>
      </Card>
      {a.remarks.length ? (
        <Card title="Company remarks">
          <View style={{ gap: sp.s }}>{a.remarks.map((r, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: sp.m }}>
              <View style={{ width: 10, paddingTop: 6 }}>{r.dot === 'yellow' ? <Dot level="yellow" /> : null}</View>
              <T size="small" selectable bold={r.dot === 'yellow'} style={{ flex: 1 }}>{r.text}</T>
            </View>
          ))}</View>
        </Card>
      ) : null}
      {paste ? <PasteSheet key={paste} icao={a.icao} field={paste} current={data[paste] ?? ''} onClose={() => setPaste(null)} /> : null}
    </View>
  );
}

function Notam({ n, indent = 0 }: { n: NotamNode | NotamRow; indent?: number }) {
  if (!isNode(n)) return n.raw ? <Disclosure title={n.label} level={n.level} indent={indent}><Raw text={n.raw} indent={indent} /></Disclosure>
    : <Row label={n.label} last />;
  const inner = <>{n.rows.map((r, i) => <Notam key={`r${i}`} n={r} indent={indent + 14} />)}{n.groups.map((g, i) => <Notam key={`g${i}`} n={g} indent={indent + 14} />)}</>;
  // A category holding one NOTAM shows the NOTAM itself.
  if (!n.label) return <>{n.rows.map((r, i) => <Notam key={i} n={r} indent={indent} />)}</>;
  return <Disclosure title={n.label} level={n.level} startOpen={n.open} indent={indent}>{inner}</Disclosure>;
}

function PasteSheet({ icao, field, current, onClose }: { icao: string; field: 'notams' | 'weather'; current: string; onClose: () => void }) {
  const { change } = useApp();
  const [text, setText] = useState(current);
  const what = field === 'weather' ? 'weather' : 'NOTAMs';
  return (
    <Sheet visible title={`${icao} ${what}`} onClose={onClose}
      action={<Button kind="plain" label="Accept" disabled={text === current} style={{ paddingHorizontal: 0 }} onPress={() => { change(f => f.setAirportText(icao, field, text)); onClose(); }} />}>
      <T size="small" tone="soft">{`This text is what the app checks. Replace it with newer ${what}; the text under OFP stays as printed.`}</T>
      <Field label={`${icao} ${what}`} value={text} onChange={setText} multiline textAlignVertical="top" autoCapitalize="characters" style={{ minHeight: 360, fontFamily: mono, fontSize: 14 }} />
    </Sheet>
  );
}
