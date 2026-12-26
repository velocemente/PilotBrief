// One flight: the header, the four tabs of the PWA and the entry sheets.
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Alert, Platform, Pressable, Share as NativeShare, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Flight } from '../../core/flight';
import { callsign } from '../../core/notes';
import { utcTime } from '../../core/safety';
import { shareText } from '../../core/share';
import { type OpenFlight, useApp } from '../state';
import { storage } from '../storage';
import { sp, useColors, useLayout } from '../theme';
import { BackButton, Brand, Editable, Icon, IconButton, Segmented, shade, T, type IconName } from '../ui';
import { AirportsTab } from './AirportsTab';
import { AlternatesTab } from './AlternatesTab';
import { Descent, Enroute, Preflight } from './Briefing';
import { EntrySheet, type Entry } from './EntrySheet';
import { PdfMessage, PdfPages } from './PdfPages';
import { SettingsSheet } from './SettingsSheet';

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
  const { compact, gutter } = useLayout();
  const [settings, setSettings] = useState(false);
  const [tab, setTab] = useState<Tab>('briefing');
  const [phase, setPhase] = useState<Phase>('preflight');
  const [entry, setEntry] = useState<Entry | null>(null);
  const [ofpSeen, setOfpSeen] = useState(false);
  const [airport, setAirport] = useState<string | null>(null);
  const alerts = flight.airports().filter(a => a.alert).length;

  const go = (t: Tab) => { if (t === 'ofp') setOfpSeen(true); setTab(t); };
  const showAirport = (icao: string) => { setAirport(icao); go('airports'); };

  return (
    <View style={{ flex: 1, paddingTop: inset.top }}>
      <View style={[styles.nav, { paddingHorizontal: gutter, justifyContent: 'space-between' }]}>
        <View style={compact ? null : styles.side}><BackButton label="All flights" text="Flights" onPress={closeFlight} /></View>
        <Brand />
        <View style={[compact ? null : styles.side, styles.right, { gap: compact ? 0 : sp.s }]}>
          <IconButton icon="settings" label="Settings" onPress={() => setSettings(true)} />
          <SafetySwitch flight={flight} />
        </View>
      </View>
      <View style={{ paddingHorizontal: gutter }}>
        <View accessibilityRole="tablist" style={[styles.tabs, shade(c.dark), { backgroundColor: c.card }]}>
          {TABS.map(t => {
            const on = t.id === tab;
            const alert = t.id === 'airports' && alerts > 0;
            return (
              <Pressable key={t.id} onPress={() => go(t.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={alert ? `Airports, ${alerts} changed` : t.label}
                style={[styles.tab, compact ? { flexDirection: 'column', gap: 2, minHeight: 52 } : null, { backgroundColor: on ? c.tintFill : 'transparent' }]}>
                <Icon name={t.id as IconName} size={20} color={alert ? c.red : on ? c.tint : c.text2} />
                <T size={compact ? 'tiny' : 'small'} bold={on || alert} tone={alert ? 'red' : on ? 'tint' : 'soft'} numberOfLines={1}>{t.label}</T>
                {alert ? <View style={[styles.alert, { backgroundColor: c.red }]}><T size="tiny" bold style={{ color: c.onRed }}>{alerts}</T></View> : null}
              </Pressable>
            );
          })}
        </View>
      </View>
      {tab === 'briefing' ? (
        <View style={{ width: '100%', maxWidth: 1000 + 2 * gutter, alignSelf: 'center', paddingHorizontal: gutter }}>
          <FlightHead flight={flight} edit={setEntry} />
          <View style={{ alignSelf: 'center', width: '100%', maxWidth: compact ? undefined : 510 }}>
            <Segmented value={phase} onChange={setPhase} options={[{ value: 'preflight', label: 'Preflight' }, { value: 'enroute', label: 'Enroute' }, { value: 'descent', label: 'Descent' }]} />
          </View>
        </View>
      ) : null}

      <View style={{ flex: 1, marginTop: sp.s }}>
        {tab === 'briefing' && phase === 'preflight' ? <Preflight flight={flight} edit={setEntry} showAirport={showAirport} /> : null}
        {tab === 'briefing' && phase === 'enroute' ? <Enroute flight={flight} edit={setEntry} /> : null}
        {tab === 'briefing' && phase === 'descent' ? <Descent flight={flight} edit={setEntry} showAirport={showAirport} /> : null}
        {tab === 'airports' ? <AirportsTab flight={flight} first={airport} /> : null}
        {tab === 'alternates' ? <AlternatesTab flight={flight} /> : null}
        {/* The viewer stays alive so the page and zoom are kept between tabs. */}
        {ofpSeen ? <View style={[StyleSheet.absoluteFill, tab !== 'ofp' && { display: 'none' }]}><OfpTab id={open.row.id} pills={flight.pills} /></View> : null}
      </View>
      {entry ? <EntrySheet flight={flight} entry={entry} onClose={() => setEntry(null)} /> : null}
      <SettingsSheet visible={settings} onClose={() => setSettings(false)} />
    </View>
  );
}

// Flight and date, callsign with OUT and IN, ETOPS and share: side by side, or stacked when narrow.
function FlightHead({ flight, edit }: { flight: Flight; edit: (e: Entry) => void }) {
  const { wide } = useLayout();
  const S = flight.S;
  const hero = <T size="hero" bold accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={{ textAlign: 'center', letterSpacing: -1.2, fontSize: wide ? 30 : 24 }}>{callsign(S) || `${S.origIcao} – ${S.destIcao}`}</T>;
  const id = (
    <View style={{ gap: 2 }}>
      <T bold tone={S.fcirAsap ? 'yellow' : 'main'} style={{ fontSize: wide ? 21 : 18 }}>{S.fltNum}</T>
      {!S.date || S.dateEnteredByCrew ? (
        <Pressable onPress={() => edit({ kind: 'date' })} accessibilityRole="button" hitSlop={10}><T size="small" bold tone={S.date ? 'tint' : 'red'}>{S.date || 'Operating date needed'}</T></Pressable>
      ) : <T size="small" tone="soft">{S.date}</T>}
    </View>
  );
  const etops = S.etopsSpec ? (
    <View style={{ alignItems: 'flex-end', gap: 4 }}>
      <T size="small" bold tone="tint" num>{`ETOPS ${S.etopsSpec}`}</T>
      {S.etopsEntry ? <T size="small" bold tone="tint" num>{`ENTRY ${S.etopsEntry}`}</T> : null}
    </View>
  ) : null;
  const times = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: wide ? 11 : 7 }}>
      <Time label="OUT" value={S.outZ} was={flight.publishedTimes.outZ} onPress={() => edit({ kind: 'time', field: 'outZ' })} />
      <Time label="/ IN" name="IN" value={S.etaDest} was={flight.publishedTimes.etaDest} onPress={() => edit({ kind: 'time', field: 'etaDest' })} />
    </View>
  );
  if (!wide) {
    return (
      <View style={{ paddingVertical: sp.s, gap: sp.xs }}>
        {hero}
        <View style={styles.between}>{id}{etops}</View>
        <View style={styles.between}>{times}<Share flight={flight} /></View>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: sp.m }}>
      <View style={{ flex: 1 }}>{id}</View>
      <View style={{ alignItems: 'center', gap: sp.xs, flexShrink: 1 }}>{hero}{times}</View>
      <View style={[styles.right, { flex: 1, gap: sp.l }]}><Share flight={flight} />{etops}</View>
    </View>
  );
}

function Share({ flight }: { flight: Flight }) {
  const c = useColors();
  const send = async () => {
    const message = shareText(flight, new Date().toISOString());
    if (Platform.OS === 'web') { await Clipboard.setStringAsync(message); return; }
    try { await NativeShare.share({ message }); } catch { Alert.alert('PilotBrief', 'The briefing could not be shared.'); }
  };
  return <View style={[{ borderRadius: 22, backgroundColor: c.card }, shade(c.dark)]}><IconButton icon="share" label="Share briefing" onPress={() => void send()} /></View>;
}

// On every tab, one tap: the time is taken at that moment.
function SafetySwitch({ flight }: { flight: Flight }) {
  const { change, startSafetyReport } = useApp();
  const c = useColors();
  const on = !!flight.S.fcirAsap;
  const last = flight.safetyEvents.at(-1);
  return (
    <Pressable onPress={() => { if (on) change(f => f.stopSafetyReport()); else startSafetyReport(); }} accessibilityRole="switch" accessibilityState={{ checked: on }}
      accessibilityLabel={flight.operator.safetyReport} style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: sp.s, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ alignItems: 'flex-end' }}>
        <T size="tiny" bold tone={on ? 'yellow' : 'soft'}>{flight.operator.safetyReport}</T>
        {on && last ? <T size="tiny" bold num tone="yellow">{utcTime(last.at)}</T> : null}
      </View>
      <View style={{ width: 44, height: 26, borderRadius: 13, padding: 3, backgroundColor: on ? c.yellow : c.track, alignItems: on ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff' }} />
      </View>
    </Pressable>
  );
}

function Time({ label, name = label, value, was, onPress }: { label: string; name?: string; value: string; was: string; onPress: () => void }) {
  return (
    <>
      <T size="small" bold tone="soft">{label}</T>
      <Editable header label={`${name} time`} value={z(value)} note={was && was !== value ? `OFP ${z(was)}` : undefined} onPress={onPress} />
    </>
  );
}

function OfpTab({ id, pills }: { id: string; pills: { label: string; pageNum: number }[] }) {
  const [uri] = useState(() => storage.pdfUri(id));
  if (!uri) return <PdfMessage text="This flight was imported as text, so there is no PDF to show." />;
  return <PdfPages uri={uri} pills={pills} failedText="The OFP file of this flight could not be opened. Import the PDF again." />;
}

const styles = StyleSheet.create({
  nav: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: sp.s },
  side: { flex: 1, alignItems: 'flex-start' },
  right: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp.s },
  tabs: { flexDirection: 'row', gap: 3, padding: 4, borderRadius: 30, width: '100%', maxWidth: 690, alignSelf: 'center' },
  tab: { flex: 1, minHeight: 45, flexDirection: 'row', gap: 9, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  alert: { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
});
