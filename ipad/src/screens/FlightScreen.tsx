// One flight: the header, the four tabs of the PWA and the entry sheets.
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Flight } from '../../core/flight';
import { callsign } from '../../core/notes';
import { utcTime } from '../../core/safety';
import { OfpViewer, type OfpViewerRef } from '../OfpViewer';
import { type OpenFlight, useApp } from '../state';
import { storage } from '../storage';
import { radius, sp, useColors } from '../theme';
import { Badge, Editable, Icon, IconButton, Segmented, T, type IconName } from '../ui';
import { AirportsTab } from './AirportsTab';
import { AlternatesTab } from './AlternatesTab';
import { Descent, Enroute, Preflight } from './Briefing';
import { EntrySheet, type Entry } from './EntrySheet';

type Tab = 'briefing' | 'airports' | 'ofp' | 'alternates';
type Phase = 'preflight' | 'enroute' | 'descent';
const TABS: { id: Tab; label: string }[] = [
  { id: 'briefing', label: 'Briefing' }, { id: 'airports', label: 'Airports' }, { id: 'ofp', label: 'OFP' }, { id: 'alternates', label: 'Alternates' },
];
export const z = (t: string | null | undefined) => (t && t.length === 4 ? `${t}Z` : '____Z');

export function FlightScreen({ open }: { open: OpenFlight }) {
  const { closeFlight } = useApp();
  const c = useColors();
  const inset = useSafeAreaInsets();
  const { flight } = open;
  const S = flight.S;
  const [tab, setTab] = useState<Tab>('briefing');
  const [phase, setPhase] = useState<Phase>('preflight');
  const [entry, setEntry] = useState<Entry | null>(null);
  const [ofpSeen, setOfpSeen] = useState(false);
  const [airport, setAirport] = useState<string | null>(null);
  const alerts = flight.airports().filter(a => a.alert).length;

  const go = (t: Tab) => { if (t === 'ofp') setOfpSeen(true); setTab(t); };
  const showAirport = (icao: string) => { setAirport(icao); go('airports'); };

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingTop: inset.top, backgroundColor: c.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }}>
        <View style={styles.head}>
          <IconButton icon="back" label="All flights" onPress={closeFlight} />
          <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 170 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: sp.s, flexWrap: 'wrap' }}>
              <T size="heading" bold mono tone={S.fcirAsap ? 'yellow' : 'main'} accessibilityRole="header">{S.fltNum}</T>
              <T bold tone="soft">{S.origIcao} – {S.destIcao}</T>
              {S.etopsSpec ? <Badge level="unknown" label={`ETOPS ${S.etopsSpec}${S.etopsEntry ? `  ENTRY ${S.etopsEntry}` : ''}`} /> : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: sp.s, flexWrap: 'wrap' }}>
              {!S.date || S.dateEnteredByCrew ? (
                <Pressable onPress={() => setEntry({ kind: 'date' })} accessibilityRole="button" hitSlop={10}><T size="small" bold tone={S.date ? 'tint' : 'red'}>{S.date || 'Operating date needed'}</T></Pressable>
              ) : <T size="small" tone="soft">{S.date}</T>}
              {callsign(S) ? <T size="small" tone="soft">{callsign(S)}</T> : null}
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: sp.m, paddingRight: sp.s, flexWrap: 'wrap', flexShrink: 1 }}>
            <Time label="OUT" value={S.outZ} was={flight.publishedTimes.outZ} onPress={() => setEntry({ kind: 'time', field: 'outZ' })} />
            <Time label="IN" value={S.etaDest} was={flight.publishedTimes.etaDest} onPress={() => setEntry({ kind: 'time', field: 'etaDest' })} />
            <SafetySwitch flight={flight} />
          </View>
        </View>
        {tab === 'briefing' ? (
          <View style={{ paddingHorizontal: sp.l, paddingBottom: sp.m, alignSelf: 'center', width: '100%', maxWidth: 720 }}>
            <Segmented value={phase} onChange={setPhase} options={[{ value: 'preflight', label: 'Preflight' }, { value: 'enroute', label: 'Enroute' }, { value: 'descent', label: 'Descent' }]} />
          </View>
        ) : null}
      </View>

      <View style={{ flex: 1 }}>
        {tab === 'briefing' && phase === 'preflight' ? <Preflight flight={flight} edit={setEntry} showAirport={showAirport} /> : null}
        {tab === 'briefing' && phase === 'enroute' ? <Enroute flight={flight} edit={setEntry} /> : null}
        {tab === 'briefing' && phase === 'descent' ? <Descent flight={flight} edit={setEntry} showAirport={showAirport} /> : null}
        {tab === 'airports' ? <AirportsTab flight={flight} first={airport} /> : null}
        {tab === 'alternates' ? <AlternatesTab flight={flight} /> : null}
        {/* The viewer stays alive so the page and zoom are kept between tabs. */}
        {ofpSeen ? <View style={[StyleSheet.absoluteFill, tab !== 'ofp' && { display: 'none' }]}><OfpTab id={open.row.id} pills={flight.pills} /></View> : null}
      </View>

      <View accessibilityRole="tablist" style={[styles.tabs, { paddingBottom: Math.max(inset.bottom, sp.xs), backgroundColor: c.card, borderTopColor: c.line }]}>
        {TABS.map(t => {
          const on = t.id === tab;
          return (
            <Pressable key={t.id} onPress={() => go(t.id)} accessibilityRole="tab" accessibilityState={{ selected: on }}
              accessibilityLabel={t.id === 'airports' && alerts ? `Airports, ${alerts} changed` : t.label} style={styles.tab}>
              <Icon name={t.id as IconName} size={22} color={on ? c.tint : c.text3} />
              <T size="tiny" bold={on} tone={on ? 'tint' : 'faint'}>{t.label}</T>
              {t.id === 'airports' && alerts ? <View style={[styles.alert, { backgroundColor: c.red }]}><T size="tiny" bold tone="onTint">{alerts}</T></View> : null}
            </Pressable>
          );
        })}
      </View>
      {entry ? <EntrySheet flight={flight} entry={entry} onClose={() => setEntry(null)} /> : null}
    </View>
  );
}

// On every tab, one tap: the time is taken at that moment.
function SafetySwitch({ flight }: { flight: Flight }) {
  const { change, startSafetyReport } = useApp();
  const c = useColors();
  const on = !!flight.S.fcirAsap;
  const last = flight.safetyEvents.at(-1);
  return (
    <Pressable onPress={() => { if (on) change(f => f.stopSafetyReport()); else startSafetyReport(); }} accessibilityRole="switch" accessibilityState={{ checked: on }}
      accessibilityLabel={flight.operator.safetyReport}
      style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: sp.m, borderRadius: radius.s, backgroundColor: on ? c.yellowFill : c.fill, opacity: pressed ? 0.6 : 1 })}>
      <T size="small" bold tone={on ? 'yellow' : 'soft'}>{flight.operator.safetyReport}</T>
      {on && last ? <T size="tiny" bold mono tone="yellow">{utcTime(last.at)}</T> : null}
    </Pressable>
  );
}

function Time({ label, value, was, onPress }: { label: string; value: string; was: string; onPress: () => void }) {
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: sp.s }}>
      <T size="small" bold tone="soft">{label}</T>
      <Editable label={`${label} time`} value={z(value)} note={was && was !== value ? `OFP ${z(was)}` : undefined} onPress={onPress} />
    </View>
  );
}

function OfpTab({ id, pills }: { id: string; pills: { label: string; pageNum: number }[] }) {
  const c = useColors();
  const viewer = useRef<OfpViewerRef>(null);
  const [at, setAt] = useState<{ page: number; of: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [uri] = useState(() => storage.pdfUri(id));
  if (!uri || failed) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: sp.xl }}>
      <T tone="soft" style={{ textAlign: 'center' }}>{failed ? 'The OFP file of this flight could not be opened. Import the PDF again.' : 'This flight was imported as text, so there is no PDF to show.'}</T>
    </View>;
  }
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: sp.s, padding: sp.s }}>
          {pills.map((p, i) => (
            <Pressable key={i} onPress={() => void viewer.current?.goTo(p.pageNum)} accessibilityRole="button" accessibilityLabel={`${p.label}, page ${p.pageNum}`}
              style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', paddingHorizontal: sp.l, borderRadius: radius.l + 6, backgroundColor: c.fill, opacity: pressed ? 0.6 : 1 })}>
              <T size="small" bold tone="tint">{p.label}</T>
            </Pressable>
          ))}
        </ScrollView>
        {at ? <T size="caption" tone="soft" mono style={{ paddingHorizontal: sp.s }}>{at.page} / {at.of}</T> : null}
        <IconButton icon="find" label="Find in OFP" onPress={() => void viewer.current?.find()} />
      </View>
      <OfpViewer ref={viewer} uri={uri} style={{ flex: 1 }} onPage={e => setAt(e.nativeEvent)} onFail={() => setFailed(true)} />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { minHeight: 64, paddingHorizontal: sp.s, paddingVertical: sp.s, flexDirection: 'row', alignItems: 'center', gap: sp.s, flexWrap: 'wrap' },
  tabs: { flexDirection: 'row', justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, maxWidth: 180, minHeight: 54, alignItems: 'center', justifyContent: 'center', gap: 2 },
  alert: { position: 'absolute', top: 4, left: '55%', minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
});
