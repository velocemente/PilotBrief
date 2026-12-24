// The three phases, with the same content as the PWA's briefing screen.
import { type ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import type { AirportCard } from '../../core/airports';
import type { Flight, TextField } from '../../core/flight';
import type { Figure, NumberKey } from '../../core/loadsheet';
import { catLines, ddgItems, isCdl, landingDdg, permitText, remarksOpen, tlrLabel } from '../../core/notes';
import { formatDelta, formatNumber } from '../../core/numbers';
import { placeText, utcDateTime } from '../../core/safety';
import type { DdgItem, Level } from '../../core/types';
import { useApp } from '../state';
import { radius, sp, useColors } from '../theme';
import { Badge, Button, Card, CopyButton, Disclosure, Dot, Editable, Icon, Note, Row, Segmented, T } from '../ui';
import type { Entry } from './EntrySheet';
import { NatCardView } from './NatCard';
import { RestCard } from './RestCard';
import { RouteNotams } from './RouteNotams';

interface Props { flight: Flight; edit: (e: Entry) => void; showAirport: (icao: string) => void }

// Two columns on a wide screen, one below 900 points (portrait, Split View).
export function Page({ left, right }: { left: ReactNode; right?: ReactNode }) {
  const wide = useWindowDimensions().width >= 900;
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ padding: sp.l, alignItems: 'center' }}>
        <View style={{ width: '100%', maxWidth: wide && right ? 1240 : 760, flexDirection: wide && right ? 'row' : 'column', gap: sp.l }}>
          <View style={[{ gap: sp.l }, wide && right ? { flex: 1 } : null]}>{left}</View>
          {right ? <View style={[{ gap: sp.l }, wide ? { flex: 1 } : null]}>{right}</View> : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function useText(flight: Flight) {
  const { change } = useApp();
  return (field: TextField, label: string, extra?: { minHeight?: number; autoCapitalize?: 'characters'; maxLength?: number; multiline?: boolean; style?: object }) =>
    <Note label={label} value={String(flight.S[field] ?? '')} onChange={v => change(f => f.setText(field, v), true)} {...extra} />;
}

function AtisParking({ flight, arrival }: { flight: Flight; arrival?: boolean }) {
  const text = useText(flight);
  return (
    <View style={{ gap: sp.s }}>
      <View style={{ flexDirection: 'row', gap: sp.s }}>
        {text(arrival ? 'descAtisLetter' : 'preAtisLetter', 'ATIS', { autoCapitalize: 'characters', maxLength: 1, multiline: false, minHeight: 56, style: { width: 76, textAlign: 'center', fontSize: 18, fontWeight: '700' } })}
        {text(arrival ? 'descAtisNotes' : 'preAtisNotes', 'ATIS notes', { minHeight: 56, style: { flex: 1 } })}
      </View>
      {text(arrival ? 'descParkingNotes' : 'preParkingNotes', 'Gate or stand', { minHeight: 48 })}
    </View>
  );
}

function FigureRow({ label, figure, k, edit, margin, limit, last, note }: { label: string; figure: Figure; k?: NumberKey; edit: (e: Entry) => void; margin?: Level; limit?: number | null; last?: boolean; note?: string }) {
  const value = figure.value === null ? '—' : formatNumber(figure.value);
  const close = margin === 'red' || margin === 'yellow';
  const left = close && limit && figure.value !== null ? limit - figure.value : null;
  const was = figure.changed ? `OFP ${formatNumber(figure.published!)}` : undefined;
  return (
    <Row label={label} last={last} note={left !== null ? (left < 0 ? `${formatNumber(-left)} over the limit` : `${formatNumber(left)} below the limit`) : note}>
      {k ? <Editable big label={label} value={value} note={was} tone={close ? margin : 'tint'} onPress={() => edit({ kind: 'number', key: k })} />
        : <View style={{ alignItems: 'flex-end', paddingRight: sp.m }}><T mono bold size="heading" tone={close ? margin : 'main'}>{value}</T>{was ? <T size="tiny" mono tone="soft">{was}</T> : null}</View>}
    </Row>
  );
}

function FuelAndWeights({ flight, edit }: { flight: Flight; edit: (e: Entry) => void }) {
  const S = flight.S;
  const s = flight.loadSheet();
  const p = flight.published;
  const f = s.figures;
  return (
    <>
      <Card title={`Fuel (${flight.unit})`}>
        <FigureRow label="Block" k="block" figure={f.block} edit={edit} />
        <FigureRow label="MIN" k="min" figure={f.min} edit={edit} note={s.minAdjust ? `${formatDelta(s.minAdjust)} for the higher ZFW` : undefined} />
        <FigureRow label="REMF" k="remf" figure={f.remf} edit={edit} last={!S.ballastFuel && S.addlFfAdj === null && !s.checkBlock} />
        {S.ballastFuel ? <Row label="BALLAST" tone="yellow" last={S.addlFfAdj === null}><T mono bold tone="yellow">{formatNumber(S.ballastFuel)}</T></Row> : null}
        {S.addlFfAdj !== null ? <Row label="FF ADJ" last><T mono bold tone={S.addlFfAdj.startsWith('+') ? 'yellow' : 'green'}>{S.addlFfAdj}%</T></Row> : null}
        {s.checkBlock ? <Warning level="red" text="CHECK BLOCK FUEL" /> : null}
      </Card>
      <Card title={`Weights (${flight.unit})`}>
        <FigureRow label="ZFW" k="zfw" figure={f.zfw} edit={edit} margin={s.margins.zfw} limit={p.zfwLimit} />
        <FigureRow label="TOGW" k="togw" figure={f.togw} edit={edit} margin={s.margins.togw} limit={p.togwLimit} />
        <FigureRow label="LDGW" figure={s.ldgw} edit={edit} margin={s.margins.ldgw} limit={p.ldgwLimit} last={!S.hasVzfwCkLimit} />
        {S.hasVzfwCkLimit ? <Warning level="red" text="MTOW LTD BY VZFW/CK" /> : null}
      </Card>
    </>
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
  const c = useColors();
  const S = flight.S;
  const sel = S.oeiData.find(d => d.rwy === S.oeiSelectedRwy);
  if (!S.oeiData.length) return <Row label="OEI"><View style={{ flex: 1, minWidth: 180 }}>{text('oeiVal', 'Engine-out procedure', { minHeight: 48 })}</View></Row>;
  return (
    <View style={{ gap: sp.s, paddingBottom: sp.m }}>
      <T tone="soft">OEI runway</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: sp.s }}>
        {S.oeiData.map(d => (
          <Pressable key={d.rwy} onPress={() => change(f => f.setText('oeiSelectedRwy', d.rwy))} accessibilityRole="radio" accessibilityState={{ checked: d === sel }} accessibilityLabel={`Runway ${d.rwy}`}
            style={{ minHeight: 44, minWidth: 64, paddingHorizontal: sp.m, alignItems: 'center', justifyContent: 'center', borderRadius: radius.s, backgroundColor: d === sel ? c.tintFill : c.fill }}>
            <T mono bold tone={d === sel ? 'tint' : 'main'}>{d.rwy}</T>
          </Pressable>
        ))}
      </View>
      {sel?.coChart ? <T bold tone="red">SEE CO CHART</T> : sel ? <T mono selectable>{sel.special && sel.proc ? sel.proc : sel.efp}</T> : null}
      {sel?.coChart ? <Note key={sel.rwy} label="Company chart notes or procedure" value={sel.coChartNote} onChange={v => change(() => { sel.coChartNote = v; }, true)} /> : null}
    </View>
  );
}

export function AirportLine({ a, onPress }: { a: AirportCard; onPress?: () => void }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" accessibilityLabel={`${a.icao}, ${a.role}, ${a.badges.map(b => `${b.label} ${b.level}`).join(', ') || a.overall}`}
      style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: sp.m, opacity: pressed ? 0.6 : 1 })}>
      <Dot level={a.overall} />
      <T mono bold style={{ minWidth: 56 }}>{a.icao}</T>
      <T size="caption" tone="soft" style={{ flex: 1 }}>{a.role}</T>
      {a.badges.map(b => <Badge key={b.label} level={b.level} label={b.label} />)}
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
              {i.code ? <T mono bold selectable>{i.code}</T> : null}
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
  const S = flight.S;
  const text = useText(flight);
  const alerts = flight.alerts();
  const permits = permitText(S);
  const curfews = flight.curfews();
  return (
    <Page
      left={<>
        {S.slotTime ? <Card title="Slot time"><Row label="Wheels up" last><T mono bold size="heading">{S.slotTime}</T></Row></Card> : null}
        <Card title="Departure">
          <AtisParking flight={flight} />
          <View style={{ height: sp.m }} />
          <Oei flight={flight} />
          <Row label="STAB" last><View style={{ width: 180 }}>{text('stabTrim', '___ / ___', { minHeight: 48, multiline: false, style: { textAlign: 'right' } })}</View></Row>
        </Card>
        <FuelAndWeights flight={flight} edit={edit} />
        <SafetyReport flight={flight} />
      </>}
      right={<>
        {alerts.length ? <Card title="OFP Alerts" accent="red"><View style={{ gap: sp.s }}>{alerts.map((a, i) => <T key={i} selectable>{a}</T>)}</View></Card> : null}
        {S.hasPerishables ? <Warning level="yellow" text="PERISHABLES — SEE SP" /> : null}
        {S.dotExemption ? <Warning level="yellow" text={`${S.dotExemption.number} — ${S.dotExemption.altRequired ? "ALT REQ'D" : 'OPERATING UNDER DOT EXEMPTION'}`} /> : null}
        <Card title="Airports">{flight.airports().map(a => <AirportLine key={`${a.icao}${a.role}`} a={a} onPress={() => showAirport(a.icao)} />)}</Card>
        {curfews.length ? <Card title="Curfews">{curfews.map((k, i) => <Row key={k.icao} label={k.icao} tone={k.color} last={i === curfews.length - 1}><T size="small" mono>{k.hours}</T></Row>)}</Card> : null}
        <Card title="DDG"><Ddg items={ddgItems(S)} /></Card>
        <Remarks flight={flight} />
        {permits ? <Card title="Overflights"><T size="small" mono selectable>{permits}</T></Card> : null}
        <Card title="Notes">{text('userNotes', 'Tap or write with Apple Pencil', { minHeight: 140 })}</Card>
      </>}
    />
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
  const S = flight.S;
  const text = useText(flight);
  const off = flight.off();
  const events = flight.timeline();
  const nat = flight.natCard();
  return (
    <Page
      left={<>
        <Card title="Enroute times">
          <Row label="OFF" note={off?.source === 'computed' ? `OUT + ${S.taxiMins} min taxi` : off?.source === 'out' ? 'Same as OUT' : undefined} last={!events.length}>
            <Editable big label="OFF time" value={off?.hhmm.length === 4 ? `${off.hhmm}Z` : '____Z'} onPress={() => edit({ kind: 'time', field: 'offZ' })} />
          </Row>
          {!events.length ? <T tone="soft" style={{ paddingVertical: sp.s }}>{off?.hhmm.length === 4 ? 'The OFP lists no enroute events.' : 'Enter the OUT time to list enroute events.'}</T> : null}
          {events.map((ev, i) => {
            const d = EVENT[ev.type];
            const notes = [d.note, ev.type === 'coRpt' && ev.rptHours ? `${ev.rptHours} HR` : '', ev.type === 'etopsEntry' && S.etopsSpec ? `ETOPS ${S.etopsSpec}` : '', ev.coord].filter(Boolean).join('  ·  ');
            return (
              <Row key={i} label={ev.type === 'etp' ? ev.label ?? d.label : d.label} tone={d.tone} note={notes || undefined} last={i === events.length - 1}>
                <View style={{ alignItems: 'flex-end' }}>
                  <T mono bold tone={d.tone}>{ev.wpt ? `${ev.wpt}  ` : ''}{ev.time}Z</T>
                  <T mono size="caption" tone="soft">{elapsed(ev.elapsed)}{ev.type === 'por' && S.porMinf ? `  MINF ${S.porMinf}` : ''}</T>
                </View>
              </Row>
            );
          })}
        </Card>
        <RestCard flight={flight} edit={edit} />
      </>}
      right={<>
        <Card title="Scratchpad">{text('enrouteScratch', 'Notes and calculations', { minHeight: 200 })}</Card>
        {S.dotExemption ? (
          <Card title={S.dotExemption.number} accent="yellow">
            <T tone="yellow" bold selectable>{S.dotExemption.altRequired ? 'ALTERNATE AIRPORT REQUIRED' : S.dotExemption.restrictions || 'Verify exemption conditions per OFP remarks prior to departure.'}</T>
          </Card>
        ) : null}
        {nat ? <NatCardView nat={nat} flight={flight} /> : null}
        <RouteNotams flight={flight} />
        <SafetyReport flight={flight} />
      </>}
    />
  );
}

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
    <Page
      left={<>
        {a ? (
          <Card title="Airport">
            {list.length > 1 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%' }}>
              <Segmented value={a.icao} onChange={v => change(f => f.setText('descentAirport', v))} options={list.map(x => ({ value: x.icao, label: x.icao }))} />
            </ScrollView> : null}
            <AirportLine a={a} onPress={() => showAirport(a.icao)} />
            {cat.map((l, i) => <View key={i} style={{ flexDirection: 'row', gap: sp.m, paddingVertical: 4, flexWrap: 'wrap' }}><T bold size="small" tone={l.refused ? 'red' : 'soft'}>{l.label}</T><T mono size="small" selectable tone={l.refused ? 'red' : 'main'} style={{ flexShrink: 1 }}>{l.text}</T></View>)}
          </Card>
        ) : null}
        <Card title="Arrival"><AtisParking flight={flight} arrival /></Card>
        {ddg.length ? <Card title="DDG — Landing"><Ddg items={ddg} /></Card> : null}
        <SafetyReport flight={flight} />
      </>}
      right={<>
        <Card title={`Arrival fuel (${flight.unit})`}>
          <FigureRow label="REMF" k="remf" figure={s.figures.remf} edit={edit} />
          <FigureRow label="ALT 1" k="alt1" figure={s.figures.alt1} edit={edit} />
          <FigureRow label="FRES" k="fres" figure={s.figures.fres} edit={edit} />
          <FigureRow label="GA" k="ga" figure={s.figures.ga} edit={edit} last={s.maxLandingFuel === null} />
          {s.maxLandingFuel !== null ? <>
            <Row label="MLDW" tone="yellow"><T mono bold size="heading" tone="yellow" style={{ paddingRight: sp.m }}>{formatNumber(flight.published.ldgwLimit!)}</T></Row>
            <Row label="MAX LDG FUEL" tone="yellow" last><T mono bold size="heading" tone="yellow" style={{ paddingRight: sp.m }}>{formatNumber(s.maxLandingFuel)}</T></Row>
          </> : null}
        </Card>
        <Card title="Scratchpad">{text('enrouteScratch', 'Notes and calculations', { minHeight: 200 })}</Card>
      </>}
    />
  );
}
