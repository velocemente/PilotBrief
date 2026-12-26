import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { isNode, type AirportCard, type NotamNode, type NotamRow } from '../../core/airports';
import type { Flight } from '../../core/flight';
import { richText } from '../../core/richtext';
import type { Level } from '../../core/types';
import { useApp } from '../state';
import { levelFill, mono, radius, sp, useColors, useLayout } from '../theme';
import { Badge, Button, Disclosure, Dot, Field, Heading, Icon, LaunchRow, Raw, ReportSheet, Row, shade, Sheet, T } from '../ui';

const STATUS: Record<Level, string> = { green: 'CLEAR', yellow: 'REVIEW', red: 'ALERT', unknown: 'NO DATA' };

// Every airport is a card, open at first. Reports open in their own window, so the place in the list is kept.
export function AirportsTab({ flight, first }: { flight: Flight; first: string | null }) {
  const { gutter } = useLayout();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const shown = useRef(false);
  const list = flight.airports();
  if (!list.length) return <View style={{ padding: sp.xl }}><T tone="soft">The OFP lists no airports.</T></View>;
  return (
    <ScrollView ref={scroll} contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: sp.s, paddingBottom: 44, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 1000, gap: sp.l }}>
        {list.map(a => (
          <View key={`${a.icao}${a.role}`} onLayout={e => {
            if (a.icao !== first || shown.current) return;
            shown.current = true;
            scroll.current?.scrollTo({ y: e.nativeEvent.layout.y, animated: false });
          }}><Airport a={a} flight={flight} /></View>
        ))}
      </View>
    </ScrollView>
  );
}

function Airport({ a, flight }: { a: AirportCard; flight: Flight }) {
  const { change } = useApp();
  const c = useColors();
  const { pad, compact } = useLayout();
  const [open, setOpen] = useState(true);
  const [paste, setPaste] = useState<'notams' | 'weather' | null>(null);
  const [report, setReport] = useState<{ title: string; text: string } | null>(null);
  const inside = a.curfew.delta === 0;
  const m = a.curfew.delta;
  const data = flight.engine.airportData[a.icao] ?? {};
  const seen = () => { if (a.alert) change(f => f.seenAlert(a.icao)); };
  const reports = [
    { title: 'Weather', text: a.weatherText }, { title: 'NOTAMs', text: a.notamText }, { title: 'Remarks Weather', text: a.remarksWeather.join('\n\n') },
  ].filter(r => r.text.trim());
  return (
    <View style={[{ borderRadius: radius.l, overflow: 'hidden', backgroundColor: c.card }, shade(c.dark), a.color === 'red' && { borderLeftWidth: 3, borderLeftColor: c.red }]}>
      <Pressable onPress={() => { seen(); setOpen(!open); }} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${a.icao}, ${a.role}, ${STATUS[a.color]}${a.alert ? ', status changed' : ''}`}
        style={({ pressed }) => ({ minHeight: 70, paddingHorizontal: pad, paddingVertical: sp.m, flexDirection: 'row', alignItems: 'center', gap: compact ? 8 : 15, opacity: pressed ? 0.6 : 1 })}>
        <Dot level={a.color} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: sp.s }}><T bold tone={a.alert ? 'red' : 'main'} style={{ fontSize: 21 }}>{a.icao}</T>{a.alert ? <Icon name="alert" size={16} color={c.redText} /> : null}</View>
          <T size="caption" tone="soft" style={{ letterSpacing: 0.8 }}>{a.role}</T>
        </View>
        <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
          {a.time ? <T num bold size="small">{a.time}</T> : null}
          {a.window ? <T num size={compact ? 'tiny' : 'caption'} tone="soft">{a.window}</T> : null}
        </View>
        {a.isEwins && !compact ? <Badge level="unknown" label="EWINS" /> : null}<Badge level={a.color} label={STATUS[a.color]} />
        <Icon name={open ? 'down' : 'open'} size={16} color={c.text2} />
      </Pressable>
      {open ? (
        <View style={{ borderTopWidth: 1, borderTopColor: c.line, paddingBottom: sp.xs }}>
          {a.isEwins && compact ? <View style={{ paddingHorizontal: pad, paddingTop: sp.s, alignItems: 'flex-start' }}><Badge level="unknown" label="EWINS" /></View> : null}
          {a.alert ? (
            <Pressable onPress={seen} accessibilityRole="button" style={{ marginHorizontal: pad, marginTop: sp.s, minHeight: 44, borderRadius: radius.s, paddingHorizontal: sp.m, backgroundColor: c.redFill, flexDirection: 'row', alignItems: 'center' }}>
              <T size="small" bold tone="red" style={{ flex: 1 }}>Status changed</T><T size="small" bold tone="red">Mark as seen</T>
            </Pressable>
          ) : null}
          {a.curfew.color !== 'none' ? (
            <Disclosure first title={`Curfew${inside ? ': ETA inside curfew' : m ? `: ${m >= 60 ? `${Math.floor(m / 60)} hr ` : ''}${m % 60 ? `${m % 60} min ` : ''}to window` : ''}`} level={a.curfew.color}><Raw columns text={a.curfew.detail || 'Check times'} /></Disclosure>
          ) : null}
          <View style={{ paddingHorizontal: pad, paddingVertical: sp.s, gap: sp.s }}>
            {a.weather.length ? a.weather.map((w, i) => (
              <View key={i} style={{ borderRadius: radius.s, paddingHorizontal: 14, paddingVertical: 11, backgroundColor: a.color === 'unknown' ? c.fill : levelFill(c, w.level) }}>
                <T size="small" selectable tone={a.color === 'unknown' ? 'soft' : w.level}>{w.level === 'green' ? '✓ ' : ''}{richText(w.text.replace(/^\s*(?:🔴|🟡|🟢|✓)\s*/u, '')).map((p, k) => <T key={k} size="small" bold={!!p.tone} tone={p.tone ?? (a.color === 'unknown' ? 'soft' : w.level)}>{p.text}</T>)}</T>
              </View>
            )) : <T tone="soft" size="small">No weather for this airport.</T>}
          </View>
          {a.notams.length ? a.notams.map((n, i) => <Notam key={i} n={n} first={!i} />)
            : <T tone="soft" size="small" style={{ paddingHorizontal: pad, paddingBottom: sp.m }}>{data.notams?.trim() ? 'No NOTAM needs review at the planned time. The full list is below.' : 'No NOTAMs for this airport.'}</T>}
          {a.remarks.length ? (
            <View style={{ marginHorizontal: pad, paddingVertical: sp.m, gap: sp.s, borderTopWidth: 1, borderTopColor: c.line }}>
              <Heading soft>Company remarks</Heading>
              {a.remarks.map((r, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: sp.m }}>
                  <View style={{ width: 14, paddingTop: 5 }}>{r.dot === 'yellow' ? <Dot level="yellow" /> : null}</View>
                  <T size="small" selectable bold={r.dot === 'yellow'} style={{ flex: 1 }}>{r.text}</T>
                </View>
              ))}
            </View>
          ) : null}
          {reports.map(r => <LaunchRow key={r.title} title={r.title} onPress={() => setReport(r)} />)}
          <Disclosure title="Update NOTAM / WX">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: sp.s, paddingHorizontal: pad, paddingBottom: sp.m }}>
              <Button kind="soft" icon="paste" label="Paste newer NOTAMs" onPress={() => setPaste('notams')} style={{ flexGrow: 1 }} />
              <Button kind="soft" icon="paste" label="Paste newer weather" onPress={() => setPaste('weather')} style={{ flexGrow: 1 }} />
            </View>
          </Disclosure>
        </View>
      ) : null}
      {report ? <ReportSheet context={`${a.icao} · ${a.role}`} title={report.title} text={report.text} onClose={() => setReport(null)} /> : null}
      {paste ? <PasteSheet key={paste} icao={a.icao} field={paste} current={data[paste] ?? ''} onClose={() => setPaste(null)} /> : null}
    </View>
  );
}

function Notam({ n, indent = 0, first }: { n: NotamNode | NotamRow; indent?: number; first?: boolean }) {
  const { pad } = useLayout();
  if (!isNode(n)) return n.raw ? <Disclosure first={first} title={n.label} level={n.level} indent={indent}><Raw text={n.raw} indent={indent} /></Disclosure>
    : <View style={{ paddingHorizontal: pad }}><Row label={n.label} last /></View>;
  const inner = <>{n.rows.map((r, i) => <Notam key={`r${i}`} n={r} indent={indent + 14} />)}{n.groups.map((g, i) => <Notam key={`g${i}`} n={g} indent={indent + 14} />)}</>;
  // A category holding one NOTAM shows the NOTAM itself.
  if (!n.label) return <>{n.rows.map((r, i) => <Notam key={i} n={r} indent={indent} />)}</>;
  return <Disclosure first={first} title={n.label} level={n.level} startOpen={n.open} indent={indent}>{inner}</Disclosure>;
}

function PasteSheet({ icao, field, current, onClose }: { icao: string; field: 'notams' | 'weather'; current: string; onClose: () => void }) {
  const { change } = useApp();
  const [text, setText] = useState(current);
  const what = field === 'weather' ? 'weather' : 'NOTAMs';
  return (
    <Sheet visible title={`${icao} ${what}`} onClose={onClose}
      action={<Button kind="plain" label="Accept" disabled={text === current} style={{ paddingHorizontal: 0 }} onPress={() => { change(f => f.setAirportText(icao, field, text)); onClose(); }} />}>
      <T size="small" tone="soft">{`This text is what the app checks. Replace it with newer ${what}; the PDF under OFP does not change.`}</T>
      <Field label={`${icao} ${what}`} value={text} onChange={setText} multiline textAlignVertical="top" autoCapitalize="characters" style={{ minHeight: 360, fontFamily: mono, fontSize: 16 }} />
    </Sheet>
  );
}
