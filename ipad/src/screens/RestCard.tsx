import { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { Flight } from '../../core/flight';
import type { RestBlock } from '../../core/types';
import { useApp } from '../state';
import { radius, sp, useColors } from '../theme';
import { Button, Card, CopyButton, Editable, Icon, Row, Segmented, Stepper, T } from '../ui';
import type { Entry } from './EntrySheet';

const clock = (t: string) => `${t.slice(0, 2)}:${t.slice(2)}Z`;
const dur = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;

export function RestCard({ flight, edit }: { flight: Flight; edit: (e: Entry) => void }) {
  const { change } = useApp();
  const c = useColors();
  const [note, setNote] = useState('');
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
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: sp.s, alignItems: 'center' }}>
        {crew.map(({ m, i }) => (
          <Pressable key={i} onPress={() => act(f => (m.manual ? f.removeCrew(i) : f.toggleCrew(i)))} accessibilityRole={m.manual ? 'button' : 'checkbox'} accessibilityState={m.manual ? undefined : { checked: m.active !== false }}
            accessibilityLabel={m.manual ? `Remove added ${m.role}` : `${m.role}${m.isSen ? ', senior' : ''} operating`}
            style={{ minHeight: 44, minWidth: 60, paddingHorizontal: sp.m, borderRadius: 22, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: m.active !== false ? c.tintFill : c.fill }}>
            <T bold tone={m.active !== false ? 'tint' : 'faint'}>{m.role}{m.isSen ? ' ★' : ''}</T>
            {m.manual ? <Icon name="close" size={12} color={c.text2} /> : null}
          </Pressable>
        ))}
        <Button kind="soft" icon="add" label="CA" onPress={() => act(f => f.addCrew('CA'))} style={{ minHeight: 44, paddingHorizontal: sp.m, borderRadius: 22 }} />
        <Button kind="soft" icon="add" label="FO" onPress={() => act(f => f.addCrew('FO'))} style={{ minHeight: 44, paddingHorizontal: sp.m, borderRadius: 22 }} />
      </View>
      {note ? <T size="small" tone="yellow" style={{ paddingTop: sp.s }}>{note}</T> : null}
      {crew.length ? (S.crewVerified
        ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: sp.s, minHeight: 44 }}><Icon name="done" size={16} color={c.greenText} /><T size="small" bold tone="green">{count}-pilot crew confirmed</T></View>
        : <Button kind="plain" label={`Confirm ${count}-pilot crew`} onPress={() => act(f => { f.S.crewVerified = true; })} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />) : null}

      {!plan ? (
        <T tone="soft" size="small" style={{ paddingVertical: sp.s }}>{!flight.off() ? 'Enter the OUT or OFF time to calculate.' : S.tocOffsetMins === null ? 'Top of climb was not found in the OFP.' : count < 3 ? 'Crew rest needs at least 3 operating crew.' : 'There is no time for rest between top of climb and landing.'}</T>
      ) : (
        <>
          <Row label="Top of climb" note={plan.tocBasis === 'manual' ? 'Entered' : plan.tocBasis === 'off' ? 'From OFF' : 'From OUT. Enter OFF for an exact time'}>
            <Editable label="Top of climb time" value={clock(plan.tocZ)} onPress={() => edit({ kind: 'time', field: 'tocZOverride' })} />
          </Row>
          <Row label="Rest ends"><T mono bold>{clock(plan.restEndZ)}</T><T size="small" tone="soft">{dur(plan.totalMins)} total</T></Row>
          <Row label="Before landing"><Stepper label="time before landing" unit="min" step={10} value={S.crewRestBuffer} onChange={v => act(f => f.setRest({ buffer: v }))} /></Row>
          <Row label="Gap between periods" last><Stepper label="gap" unit="min" step={5} value={S.restGapMins} onChange={v => act(f => f.setRest({ gap: v }))} /></Row>
          {plan.operatingCount >= 4 ? <Segmented value={quarters ? 'quarters' : 'halves'} onChange={v => act(f => { f.S.restSchedView = v; })} options={[{ value: 'halves', label: 'Halves' }, { value: 'quarters', label: 'Quarters' }]} /> : null}
          <View style={{ gap: sp.s, marginTop: sp.m }}>
            {blocks ? blocks.map(b => (
              <View key={b.label} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: sp.s, padding: sp.m, borderRadius: radius.s, backgroundColor: c.fill }}>
                <T bold>{b.label}</T><T mono bold>{clock(b.startZ)} – {clock(b.endZ)}</T><T mono tone="soft">{dur(b.durationMins)}</T>
              </View>
            )) : <T size="small" tone="yellow">The gap is longer than the rest time. Make the gap shorter.</T>}
          </View>
        </>
      )}
    </Card>
  );
}
