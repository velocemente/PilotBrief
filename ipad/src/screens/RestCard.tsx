import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Flight } from '../../core/flight';
import type { RestBlock } from '../../core/types';
import { useApp } from '../state';
import { radius, sp, useColors } from '../theme';
import { Button, Card, CopyButton, Editable, Heading, Icon, Segmented, Stepper, T } from '../ui';
import type { Entry } from './EntrySheet';

const clock = (t: string) => `${t.slice(0, 2)}:${t.slice(2)}Z`;
const dur = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;

export function RestCard({ flight, edit }: { flight: Flight; edit: (e: Entry) => void }) {
  const { change } = useApp();
  const c = useColors();
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false);
  const S = flight.S;
  const crew = S.crewMembers.map((m, i) => ({ m, i })).filter(x => x.m.role !== 'JS' && x.m.role !== 'DH');
  const count = crew.filter(x => x.m.active !== false).length;
  // As in the PWA: no rest card for a two-pilot crew.
  if (crew.length && count <= 2 && !crew.some(x => x.m.manual || x.m.active === false)) return null;
  const plan = flight.rest();
  const quarters = S.restSchedView === 'quarters';
  const blocks = plan ? (plan.operatingCount === 3 ? plan.blocks3 : quarters ? plan.blocksQ : plan.blocksH) : null;
  const act = (fn: (f: Flight) => { ok: true } | { ok: false; reason: string } | void) => { let r: unknown; change(f => { r = fn(f); }); setNote((r as { reason?: string })?.reason ?? ''); };
  const log = (list: RestBlock[]) => list.map(b => `${b.label}  ${clock(b.startZ)} - ${clock(b.endZ)}  ${dur(b.durationMins)}`);

  return (
    <Card title="Inflight rest" right={plan && blocks ? <CopyButton label="Copy the rest schedule" text={[`INFLIGHT REST  ${S.fltNum}  ${S.date}`, `TOC: ${clock(plan.tocZ)}  End: ${clock(plan.restEndZ)}  Total: ${dur(plan.totalMins)}`, `Pre-landing buffer: ${S.crewRestBuffer}min`, '', ...log(blocks)].join('\n')} /> : null}>
      <Heading soft style={{ marginBottom: sp.s }}>Operating crew</Heading>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: sp.s }}>
        {crew.map(({ m, i }) => {
          const on = m.active !== false;
          return (
            <Pressable key={i} onPress={() => act(f => (m.manual ? f.removeCrew(i) : f.toggleCrew(i)))} accessibilityRole={m.manual ? 'button' : 'checkbox'} accessibilityState={m.manual ? undefined : { checked: on }}
              accessibilityLabel={m.manual ? `Remove added ${m.role}` : `${m.role}${m.isSen ? ', senior' : ''} operating`}
              style={[styles.half, { borderColor: on ? c.tint : c.edge, backgroundColor: on ? c.tintFill : c.fill }]}>
              <T size="small" bold tone={on ? 'tint' : 'faint'} style={on ? null : { textDecorationLine: 'line-through' }}>{m.role}{m.isSen ? ' ★' : ''}</T>
              {m.manual ? <Icon name="close" size={12} color={c.text2} /> : null}
            </Pressable>
          );
        })}
        <Pressable onPress={() => setAdding(!adding)} accessibilityRole="button" accessibilityLabel="Add crew" accessibilityState={{ expanded: adding }} style={[styles.half, { justifyContent: 'center', borderStyle: 'dashed', borderColor: c.edge }]}>
          <T size="small" tone="soft">+ Add Crew</T>
        </Pressable>
        {crew.length ? (S.crewVerified
          ? <View style={[styles.half, { justifyContent: 'center', borderColor: c.greenFill, backgroundColor: c.greenFill }]}><Icon name="done" size={16} color={c.greenText} /><T size="small" bold tone="green">{count}-pilot crew confirmed</T></View>
          : <Pressable onPress={() => act(f => { f.S.crewVerified = true; })} accessibilityRole="button" accessibilityLabel={`Verify ${count}-pilot crew`} style={[styles.half, { justifyContent: 'center', borderColor: c.accent, backgroundColor: c.accent }]}><T size="small" bold tone="onTint">Verify ✓</T></Pressable>) : null}
        {adding ? (['CA', 'FO'] as const).map(role => <Button key={role} kind="soft" icon="add" label={role} onPress={() => { setAdding(false); act(f => f.addCrew(role)); }} style={{ minHeight: 44, flexGrow: 1 }} />) : null}
      </View>
      {note ? <T size="caption" tone="yellow" style={{ paddingTop: sp.s }}>{note}</T> : crew.length && !S.crewVerified ? <T size="caption" tone="soft" style={{ paddingTop: sp.s }}>Confirm the {count}-pilot operating crew</T> : null}
      <View style={{ height: 1, backgroundColor: c.line, marginVertical: sp.m }} />

      {!plan ? (
        <T tone="soft" size="small" style={{ paddingVertical: sp.s }}>{!flight.off() ? 'Enter the OUT or OFF time to calculate.' : S.tocOffsetMins === null ? 'Top of climb was not found in the OFP.' : count < 3 ? 'Crew rest needs at least 3 operating crew.' : 'There is no time for rest between top of climb and landing.'}</T>
      ) : (
        <View style={{ gap: sp.s }}>
          <Heading soft>Rest window</Heading>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp.s }}>
            <T size="small" tone="soft">TOC</T>
            <Editable label="Top of climb time" value={clock(plan.tocZ)} onPress={() => edit({ kind: 'time', field: 'tocZOverride' })} />
            <T num bold>→ {clock(plan.restEndZ)}</T>
            <View style={{ flex: 1 }} /><T num size="small" tone="soft">{dur(plan.totalMins)} total</T>
          </View>
          <T size="caption" tone="soft">{plan.tocBasis === 'manual' ? 'TOC as entered' : plan.tocBasis === 'off' ? 'TOC from OFF' : 'TOC from OUT. Enter the OFF time for a precise TOC'}</T>
          <View style={styles.step}><T size="small" style={{ flex: 1 }}>Pre-landing</T><Stepper label="time before landing" unit="min" step={10} value={S.crewRestBuffer} onChange={v => act(f => f.setRest({ buffer: v }))} /></View>
          <View style={styles.step}><T size="small" style={{ flex: 1 }}>Gap between periods</T><Stepper label="gap" unit="min" step={5} value={S.restGapMins} onChange={v => act(f => f.setRest({ gap: v }))} /></View>
          <View style={{ height: 1, backgroundColor: c.line, marginVertical: sp.xs }} />
          <View style={[styles.step, { gap: sp.l }]}>
            <Heading soft>Schedule</Heading>
            {plan.operatingCount >= 4 ? <View style={{ width: 210 }}><Segmented value={quarters ? 'quarters' : 'halves'} onChange={v => act(f => { f.S.restSchedView = v; })} options={[{ value: 'halves', label: 'Halves' }, { value: 'quarters', label: 'Quarters' }]} /></View> : null}
          </View>
          {blocks ? (
            <View style={{ borderRadius: radius.s, backgroundColor: c.fill, paddingHorizontal: sp.m }}>
              {blocks.map((b, i) => (
                <View key={b.label} style={{ paddingVertical: sp.m, gap: 2, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
                  <Heading soft>{b.label}</Heading>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T num bold>{clock(b.startZ)} → {clock(b.endZ)}</T><T num tone="soft">{dur(b.durationMins)}</T></View>
                </View>
              ))}
            </View>
          ) : <T size="small" tone="yellow">The gap is longer than the rest time. Make the gap shorter.</T>}
        </View>
      )}
    </Card>
  );
}
const styles = StyleSheet.create({
  half: { minHeight: 44, flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: radius.s, paddingHorizontal: sp.m, flexDirection: 'row', alignItems: 'center', gap: 6 },
  step: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: sp.s },
});
