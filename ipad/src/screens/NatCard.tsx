import { View } from 'react-native';
import type { Flight } from '../../core/flight';
import type { NatCard } from '../../core/types';
import { sp, useLayout } from '../theme';
import { Badge, Card, Disclosure, Raw, T } from '../ui';

export function NatCardView({ nat, flight }: { nat: NatCard; flight: Flight }) {
  const { pad } = useLayout();
  if (!nat.blocks.some(b => b.tracks.length) && !nat.published) return null;
  const type = nat.trackType || 'NAT';
  const own = nat.dirOrder ?? nat.flightDir ?? 'EAST';
  const dirs = own === 'WEST' ? (['WEST', 'EAST'] as const) : (['EAST', 'WEST'] as const);
  const route = new Set((flight.S.navLog ?? []).map(w => w.wpt));
  const has = (d: string) => !!nat.blocks.find(b => b.dir === d)?.tracks.length;
  return (
    <Card title={`${type} tracks${nat.tmi && !nat.dirTmi ? `  ·  TMI ${nat.tmi}` : ''}`} flush>
      {dirs.map(d => {
        const name = d === 'EAST' ? 'Eastbound' : 'Westbound';
        const tracks = nat.blocks.find(b => b.dir === d)?.tracks ?? [];
        const comments = d === 'EAST' ? nat.eastComments : nat.westComments;
        const other = d === 'EAST' ? 'WEST' : 'EAST';
        return (
          <View key={d}>
            <Disclosure title={`${name} tracks${nat.dirTmi?.[d] ? `  ·  TMI ${nat.dirTmi[d]}` : ''}`} startOpen={(nat.flightDir ?? 'EAST') === d || !has(other)}>
              {(nat.dirWarn?.[d] ?? []).map(w => <T key={w} bold tone="red" size="small" style={{ paddingHorizontal: pad, paddingBottom: sp.s }}>{w}</T>)}
              {tracks.length ? tracks.map(t => {
                const filed = t.assigned || (t.id === nat.assignedId && (!nat.assignedDir || nat.assignedDir === d));
                return (
                  <Disclosure key={t.id} indent={12} title={`${type} ${t.id}${t.valid ? `   ${t.valid}` : ''}`} level="green" startOpen={filed} right={filed ? <Badge level="green" label="FILED" /> : null}>
                    <T num size="small" selectable style={{ paddingHorizontal: pad + 12, paddingBottom: sp.s, lineHeight: 24 }}>
                      {t.waypoints.map((w, i) => <T key={i} num size="small" bold={route.has(w)} tone={route.has(w) ? 'tint' : 'main'}>{w}{i < t.waypoints.length - 1 ? ' → ' : ''}</T>)}
                    </T>
                    {t.fl || t.mach ? <T num size="caption" tone="soft" style={{ paddingHorizontal: pad + 12, paddingBottom: sp.m }}>{[t.fl, t.mach].filter(Boolean).join('   ')}</T> : null}
                  </Disclosure>
                );
              }) : <T tone="soft" size="small" style={{ paddingHorizontal: pad, paddingBottom: sp.m }}>{nat.unreadableDirs?.includes(d) ? 'Tracks not readable – see OFP Alerts' : `No ${name.toLowerCase()} tracks found.`}</T>}
            </Disclosure>
            {comments ? <Disclosure title={`${name} comments`}><Raw text={comments} /></Disclosure> : null}
          </View>
        );
      })}
    </Card>
  );
}
