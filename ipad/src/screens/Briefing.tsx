// The three phases, with the same content as the PWA's briefing screen.
import { type ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { AirportCard } from '../../core/airports';
import type { Flight, TextField } from '../../core/flight';
import type { Figure, NumberKey } from '../../core/loadsheet';
import { catLines, ddgItems, isCdl, landingDdg, permitText, remarksOpen, tlrLabel } from '../../core/notes';
import { formatDelta, formatNumber } from '../../core/numbers';
import { placeText, utcDateTime } from '../../core/safety';
import type { DdgItem, Level } from '../../core/types';
import { useApp } from '../state';
import { radius, sp, useColors, useLayout } from '../theme';
import { Badge, Card, CopyButton, Disclosure, Dot, Editable, Heading, Icon, Note, Pick, Row, T } from '../ui';
import type { Entry } from './EntrySheet';
import { NatCardView } from './NatCard';
import { RestCard } from './RestCard';
import { RouteNotams } from './RouteNotams';

interface Props { flight: Flight; edit: (e: Entry) => void; showAirport: (icao: string) => void }

// One column in reading order, as in the design.
export function Page({ children }: { children: ReactNode }) {
  const { gutter } = useLayout();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: sp.s, paddingBottom: 44, alignItems: 'center' }}>
        <View style={{ width: '100%', maxWidth: 1000, gap: sp.l }}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// A label in front of its field.
function Line({ label, children }: { label: string; children: ReactNode }) {
  const { compact } = useLayout();
  return <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: compact ? sp.s : 14 }}><T style={{ width: compact ? 50 : 68, paddingTop: 11, fontWeight: '500' }}>{label}</T><View style={{ flex: 1 }}>{children}</View></View>;
}

function useText(flight: Flight) {
  const { change } = useApp();
  return (field: TextField, label: string, extra?: { minHeight?: number; autoCapitalize?: 'characters'; maxLength?: number; multiline?: boolean; placeholder?: string; style?: object }) =>
    <Note label={label} value={String(flight.S[field] ?? '')} onChange={v => change(f => f.setText(field, v), true)} {...extra} />;
}

function AtisParking({ flight, arrival }: { flight: Flight; arrival?: boolean }) {
  const text = useText(flight);
  const c = useColors();
  const label = { fontSize: 19, fontWeight: '700', textAlign: 'center', padding: 0, color: c.tint, backgroundColor: c.tintFill, borderColor: c.tintFill, width: 46 };
  return (
    <View style={{ gap: sp.s }}>
      <Line label="ATIS">
        <View style={{ flexDirection: 'row', gap: sp.m }}>
          {text(arrival ? 'descAtisLetter' : 'preAtisLetter', 'ATIS letter', { autoCapitalize: 'characters', maxLength: 1, multiline: false, minHeight: 46, placeholder: '–', style: label })}
          {text(arrival ? 'descAtisNotes' : 'preAtisNotes', 'ATIS notes', { minHeight: 46, style: { flex: 1 } })}
        </View>
      </Line>
      <Line label="PARK">{text(arrival ? 'descParkingNotes' : 'preParkingNotes', 'Gate or stand', { minHeight: 46 })}</Line>
    </View>
  );
}

function FigureRow({ label, figure, k, edit, margin, limit, last, note }: { label: string; figure: Figure; k?: NumberKey; edit: (e: Entry) => void; margin?: Level; limit?: number | null; last?: boolean; note?: string }) {
  const { compact } = useLayout();
  const value = figure.value === null ? '—' : formatNumber(figure.value);
  const close = margin === 'red' || margin === 'yellow';
  const left = close && limit && figure.value !== null ? limit - figure.value : null;
  const was = figure.changed ? `OFP ${formatNumber(figure.published!)}` : undefined;
  const tone = margin && margin !== 'unknown' ? margin : 'main';
  return (
    <Row label={label} last={last} note={left !== null ? (left < 0 ? `${formatNumber(-left)} over the limit` : `${formatNumber(left)} below the limit`) : note}>
      {k ? <Editable label={label} value={value} note={was} tone={tone} onPress={() => edit({ kind: 'number', key: k })} />
        : <View style={{ alignItems: 'flex-end', paddingRight: compact ? 9 : sp.m + 1 }}><T num bold tone={tone} style={{ fontSize: compact ? 17 : 18 }}>{value}</T>{was ? <T size="tiny" num tone="soft">{was}</T> : null}</View>}
    </Row>
  );
}

function FuelAndWeights({ flight, edit }: { flight: Flight; edit: (e: Entry) => void }) {
  const c = useColors();
  const { compact } = useLayout();
  const S = flight.S;
  const s = flight.loadSheet();
  const p = flight.published;
  const f = s.figures;
  return (
    <Card title="OFP fuel & weight summary">
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1, paddingRight: compact ? sp.s : sp.xl }}>
          <Heading soft>{`Fuel (${flight.unit})`}</Heading>
          <FigureRow label="Block" k="block" figure={f.block} edit={edit} margin={s.margins.togw} />
          <FigureRow label="MIN" k="min" figure={f.min} edit={edit} note={s.minAdjust ? `${formatDelta(s.minAdjust)} for the higher ZFW` : undefined} />
          <FigureRow label="REMF" k="remf" figure={f.remf} edit={edit} last={!S.ballastFuel && S.addlFfAdj === null} />
          {S.ballastFuel ? <Row label="BALLAST" tone="yellow" last={S.addlFfAdj === null}><T num bold tone="yellow">{formatNumber(S.ballastFuel)}</T></Row> : null}
          {S.addlFfAdj !== null ? <Row label="FF ADJ" last><T num bold tone={S.addlFfAdj.startsWith('+') ? 'yellow' : 'green'}>{S.addlFfAdj}%</T></Row> : null}
        </View>
        <View style={{ flex: 1, paddingLeft: compact ? sp.s : sp.xl, borderLeftWidth: 1, borderLeftColor: c.line }}>
          <Heading soft>{`Weight (${flight.unit})`}</Heading>
          <FigureRow label="ZFW" k="zfw" figure={f.zfw} edit={edit} margin={s.margins.zfw} limit={p.zfwLimit} />
          <FigureRow label="TOGW" k="togw" figure={f.togw} edit={edit} margin={s.margins.togw} limit={p.togwLimit} />
          <FigureRow label="LDGW" figure={s.ldgw} edit={edit} margin={s.margins.ldgw} limit={p.ldgwLimit} last />
        </View>
      </View>
      {s.checkBlock ? <Warning level="red" text="CHECK BLOCK FUEL" /> : null}
      {S.hasVzfwCkLimit ? <Warning level="red" text="MTOW LTD BY VZFW/CK" /> : null}
    </Card>
  );
}

function Warning({ level, text }: { level: 'red' | 'yellow'; text: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: sp.s, padding: sp.m, marginTop: sp.s, borderRadius: radius.s, backgroundColor: level === 'red' ? c.redFill : c.yellowFill }}>
      <Icon name="alert" size={18} color={level === 'red' ? c.redText : c.yellowText} /><T bold size="small" tone={level} style={{ flex: 1 }}>{text}</T>
    </View>
  );
}

function Oei({ flight }: { flight: Flight }) {
  const { change } = useApp();
  const text = useText(flight);
  const S = flight.S;
  const sel = S.oeiData.find(d => d.rwy === S.oeiSelectedRwy);
  if (!S.oeiData.length) return <Line label="OEI">{text('oeiVal', 'Engine-out procedure', { minHeight: 46 })}</Line>;
  return (
    <Line label="OEI">
      <View style={{ gap: sp.xs }}>
        <Pick label="OEI runway" value={sel?.rwy ?? null} placeholder="Tap to select runway…" options={S.oeiData.map(d => ({ value: d.rwy, label: d.rwy }))} onChange={v => change(f => f.setText('oeiSelectedRwy', v))} />
        {sel?.coChart ? <T bold tone="red">SEE CO CHART</T> : sel ? <T selectable>{sel.special && sel.proc ? sel.proc : sel.efp}</T> : null}
        {sel?.coChart ? <Note key={sel.rwy} label="Company chart notes or procedure" value={sel.coChartNote} onChange={v => change(() => { sel.coChartNote = v; }, true)} /> : null}
      </View>
    </Line>
  );
}

export function AirportLine({ a, onPress }: { a: AirportCard; onPress?: () => void }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" accessibilityLabel={`${a.icao}, ${a.role}, ${a.badges.map(b => `${b.label} ${b.level}`).join(', ') || a.overall}`}
      style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: sp.m, opacity: pressed ? 0.6 : 1 })}>
      <Dot level={a.overall} />
      <T bold style={{ minWidth: 54 }}>{a.icao}</T>
      <T size="caption" tone="soft">{a.role}</T>
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', columnGap: sp.m }}>{a.badges.map(b => <T key={b.label} size="caption" bold tone={b.level}>{b.label}</T>)}</View>
      {onPress ? <Icon name="open" size={14} color={c.text3} /> : null}
    </Pressable>
  );
}

function Ddg({ items }: { items: DdgItem[] }) {
  if (!items.length) return <T tone="soft">None</T>;
  return (
    <View style={{ gap: sp.m }}>
      {items.map((i, n) => (
        <View key={n} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: sp.s }}>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: sp.s, flexWrap: 'wrap' }}>
              {i.code ? <T num bold selectable>{i.code}</T> : null}
              {isCdl(i) ? <Badge level="unknown" label="CDL" /> : null}
              {tlrLabel(i) ? <Badge level="yellow" label={tlrLabel(i)} /> : null}
            </View>
            <T size="small" selectable>{i.desc}</T>
            {(i.notes ?? []).filter(x => x?.text).map((x, k) => <T key={k} size="small" tone="soft" selectable>{x.text}</T>)}
          </View>
          {i.code ? <CopyButton text={i.code} label={`Copy ${i.code}`} /> : null}
        </View>
      ))}
    </View>
  );
}

function Remarks({ flight }: { flight: Flight }) {
  const S = flight.S;
  const t = flight.remarkTexts;
  const records = [...(S.ofpRemarks ?? []).map(r => r?.text), ...(t?.raim ?? [])].filter(Boolean);
  const security = (S.securityMessages ?? []).filter(Boolean);
  const dispatch = t?.dispatch?.trim() ? t.dispatch : '';
  if (!records.length && !security.length && !dispatch) return null;
  return (
    <Card flush>
      <Disclosure first title="OFP Remarks" startOpen={remarksOpen(S, t?.dispatchCategory ?? null)}>
        <View style={{ paddingHorizontal: sp.l, paddingBottom: sp.l, gap: sp.m }}>
          {dispatch ? <View><T size="caption" tone="soft">Dispatch contact</T><T selectable>{dispatch}</T></View> : null}
          {records.map((r, i) => <T key={i} selectable>{r}</T>)}
          {security.map((r, i) => <View key={`s${i}`}><T size="caption" tone="soft">Security</T><T selectable>{r}</T></View>)}
        </View>
      </Disclosure>
    </Card>
  );
}

// Shown on all three phases, as in the PWA. When it is off, only what was recorded stays in view.
function SafetyReport({ flight }: { flight: Flight }) {
  const text = useText(flight);
  const name = flight.operator.safetyReport;
  const events = flight.safetyEvents;
  if (!flight.S.fcirAsap && !events.length) return null;
  const record = events.map((e, i) => (
    <Row key={e.at} label={`Turned on ${utcDateTime(e.at)}`} note={placeText(e.place)} last={i === events.length - 1} />
  ));
  if (!flight.S.fcirAsap) return <Card title={`${name} record`} right={<CopyButton text={() => flight.safetyText()} label={`Copy ${name} record`} />}>{record}</Card>;
  return (
    <Card title={`${name} narrative`} accent="yellow" right={<CopyButton text={() => flight.safetyText()} label={`Copy ${name} narrative`} />}>
      {record}
      {text('fcirNarrative', `Describe the events for the ${name} report`, { minHeight: 140 })}
    </Card>
  );
}

export function Preflight({ flight, edit, showAirport }: Props) {
  const c = useColors();
  const S = flight.S;
  const text = useText(flight);
  const alerts = flight.alerts();
  const permits = permitText(S);
  const curfews = flight.curfews();
  return (
    <Page>
      {S.slotTime ? <Card title="Slot time"><Row label="Wheels up" last><T num bold size="heading">{S.slotTime}</T></Row></Card> : null}
      {alerts.length ? <Card title="OFP Alerts" accent="red"><View style={{ gap: sp.s }}>{alerts.map((a, i) => <T key={i} selectable>{a}</T>)}</View></Card> : null}
      {S.hasPerishables ? <Warning level="yellow" text="PERISHABLES — SEE SP" /> : null}
      {S.dotExemption ? <Warning level="yellow" text={`${S.dotExemption.number} — ${S.dotExemption.altRequired ? "ALT REQ'D" : 'OPERATING UNDER DOT EXEMPTION'}`} /> : null}
      <Card title="Departure">
        <View style={{ gap: sp.s }}>
          <AtisParking flight={flight} />
          <Oei flight={flight} />
          <Line label="STAB">{text('stabTrim', '___ / ___', { minHeight: 46, multiline: false, style: { width: 130, textAlign: 'center', fontWeight: '600' } })}</Line>
        </View>
      </Card>
      <FuelAndWeights flight={flight} edit={edit} />
      <SafetyReport flight={flight} />
      <View style={{ gap: sp.l }}>
        <Heading>Notes</Heading>
        <View>{flight.airports().map(a => <AirportLine key={`${a.icao}${a.role}`} a={a} onPress={() => showAirport(a.icao)} />)}</View>
        {curfews.length ? <View><Heading soft>Curfews</Heading>{curfews.map((k, i) => <Row key={k.icao} label={k.icao} tone={k.color} last={i === curfews.length - 1}><T size="small" num>{k.hours}</T></Row>)}</View> : null}
        <View style={{ gap: sp.s }}><Heading soft>DDG</Heading><Ddg items={ddgItems(S)} /></View>
        <Remarks flight={flight} />
        {permits ? <View style={{ gap: sp.s }}><Heading soft>Overflights</Heading><T size="small" selectable>{permits}</T></View> : null}
        <View style={{ gap: sp.s }}><Heading soft>Notes</Heading>{text('userNotes', 'Tap or write with Apple Pencil', { minHeight: 164, style: { backgroundColor: c.card } })}</View>
      </View>
    </Page>
  );
}

const EVENT: Record<string, { label: string; note?: string; tone: Level | 'tint' | 'main' }> = {
  coRpt: { label: 'CO RPT', tone: 'main' }, prePor: { label: 'CO RPT', note: 'PRE-POR', tone: 'yellow' },
  rda: { label: 'RDA Window', note: '2 hr prior to POR', tone: 'yellow' }, por: { label: 'POR', tone: 'yellow' },
  preEtops: { label: 'E.ENT −60', note: 'ETOPS advisory', tone: 'tint' }, etopsEntry: { label: 'E.ENT', tone: 'tint' },
  etopsExit: { label: 'E.EXT', tone: 'tint' }, etp: { label: 'ETP', tone: 'tint' },
};
const elapsed = (m: number) => `T+${Math.floor(m / 60)}+${String(m % 60).padStart(2, '0')}`;

export function Enroute({ flight, edit }: Omit<Props, 'showAirport'>) {
  const c = useColors();
  const { wide, compact } = useLayout();
  const S = flight.S;
  const text = useText(flight);
  const off = flight.off();
  const events = flight.timeline();
  const nat = flight.natCard();
  const label = compact ? 105 : 140;
  return (
    <Page>
      <Card title="Enroute">
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 32 : sp.l }}>
          <View style={wide ? { flex: 1 } : null}>
            <View style={[styles.event, { borderBottomWidth: events.length ? 1 : 0, borderBottomColor: c.line, alignItems: 'center' }]}>
              <T style={{ width: label, fontWeight: '500' }}>OFF</T>
              <Editable label="OFF time" value={off?.hhmm.length === 4 ? `${off.hhmm}Z` : '____Z'} onPress={() => edit({ kind: 'time', field: 'offZ' })} />
              {off?.source === 'computed' || off?.source === 'out' ? <View style={{ backgroundColor: c.fill, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 5 }}><T size="caption" tone="soft" num>{off.source === 'computed' ? `OUT+${S.taxiMins}m` : 'Same as OUT'}</T></View> : null}
            </View>
            {!events.length ? <T tone="soft" style={{ paddingVertical: sp.s }}>{off?.hhmm.length === 4 ? 'The OFP lists no enroute events.' : 'Enter the OUT time to list enroute events.'}</T> : null}
            {events.map((ev, i) => {
              const d = EVENT[ev.type];
              const under = [ev.type === 'rda' || ev.type === 'preEtops' ? d.note : '', ev.type === 'etopsEntry' && S.etopsSpec ? `ETOPS ${S.etopsSpec}` : '', ev.type === 'etopsExit' ? 'ETOPS airspace exit' : '', ev.coord, ev.type === 'por' && S.porMinf ? `MINF ${S.porMinf}` : ''].filter(Boolean);
              const side = ev.type === 'prePor' ? d.note : ev.type === 'coRpt' && ev.rptHours ? `${ev.rptHours} HR` : '';
              return (
                <View key={i} style={[styles.event, { borderBottomWidth: i === events.length - 1 ? 0 : 1, borderBottomColor: c.line }, d.tone === 'yellow' && { borderLeftWidth: 3, borderLeftColor: c.yellow, paddingLeft: 8 }]}>
                  <View style={{ width: label }}><T bold tone={d.tone}>{ev.type === 'etp' ? ev.label ?? d.label : d.label}</T>{side ? <T size="caption" tone={d.tone}>{side}</T> : null}</View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', columnGap: sp.s }}>
                      <T num bold tone={d.tone} style={{ fontSize: 18 }}>{ev.wpt ? `${ev.wpt}  ` : ''}{ev.time}Z</T>
                      <T num size="caption" tone="soft">{elapsed(ev.elapsed)}</T>
                    </View>
                    {under.map(t => <T key={t} size="caption" tone="soft" num>{t}</T>)}
                  </View>
                </View>
              );
            })}
          </View>
          <View style={[{ gap: 10 }, wide ? { flex: 1 } : null]}>
            <Heading soft>Scratchpad</Heading>
            {text('enrouteScratch', 'Notes and calculations', { minHeight: 200, style: wide ? { flexGrow: 1 } : undefined })}
          </View>
        </View>
      </Card>
      {S.dotExemption ? (
        <Card title={S.dotExemption.number} accent="yellow">
          <T tone="yellow" bold selectable>{S.dotExemption.altRequired ? 'ALTERNATE AIRPORT REQUIRED' : S.dotExemption.restrictions || 'Verify exemption conditions per OFP remarks prior to departure.'}</T>
        </Card>
      ) : null}
      <RestCard flight={flight} edit={edit} />
      {nat ? <NatCardView nat={nat} flight={flight} /> : null}
      <RouteNotams flight={flight} />
      <SafetyReport flight={flight} />
    </Page>
  );
}
const styles = StyleSheet.create({ event: { flexDirection: 'row', gap: 10, minHeight: 52, paddingVertical: 8, paddingLeft: 11 } });

export function Descent({ flight, edit, showAirport }: Props) {
  const { change } = useApp();
  const text = useText(flight);
  const S = flight.S;
  const s = flight.loadSheet();
  const list = flight.airports().filter(a => a.role !== 'ORIG');
  const a = list.find(x => x.icao === S.descentAirport) ?? list[0];
  const cat = a ? catLines(S, a.icao) : [];
  const ddg = landingDdg(S);
  return (
    <Page>
      {a ? (
        <Card title="Airport">
          <AirportLine a={a} onPress={() => showAirport(a.icao)} />
          {list.length > 1 ? <Pick compact label="Descent airport" value={a.icao} placeholder="Change airport" options={list.map(x => ({ value: x.icao, label: `${x.icao} ${x.role}` }))} onChange={v => change(f => f.setText('descentAirport', v))} /> : null}
          {cat.map((l, i) => <View key={i} style={{ flexDirection: 'row', gap: sp.m, paddingVertical: 4, flexWrap: 'wrap' }}><T bold size="small" tone={l.refused ? 'red' : 'soft'}>{l.label}</T><T size="small" selectable tone={l.refused ? 'red' : 'main'} style={{ flexShrink: 1 }}>{l.text}</T></View>)}
        </Card>
      ) : null}
      <Card title="Arrival"><AtisParking flight={flight} arrival /></Card>
      <Card title={`Arrival fuel (${flight.unit})`}>
        <FigureRow label="REMF" k="remf" figure={s.figures.remf} edit={edit} />
        <FigureRow label="ALT 1" k="alt1" figure={s.figures.alt1} edit={edit} />
        <FigureRow label="FRES" k="fres" figure={s.figures.fres} edit={edit} />
        <FigureRow label="GA" k="ga" figure={s.figures.ga} edit={edit} last={s.maxLandingFuel === null} />
        {s.maxLandingFuel !== null ? <>
          <Row label="MLDW" tone="yellow"><T num bold size="heading" tone="yellow" style={{ paddingRight: sp.m }}>{formatNumber(flight.published.ldgwLimit!)}</T></Row>
          <Row label="MAX LDG FUEL" tone="yellow" last><T num bold size="heading" tone="yellow" style={{ paddingRight: sp.m }}>{formatNumber(s.maxLandingFuel)}</T></Row>
        </> : null}
      </Card>
      {ddg.length ? <Card title="DDG — Landing"><Ddg items={ddg} /></Card> : null}
      <Card title="Scratchpad">{text('enrouteScratch', 'Notes and calculations', { minHeight: 164 })}</Card>
      <SafetyReport flight={flight} />
    </Page>
  );
}
