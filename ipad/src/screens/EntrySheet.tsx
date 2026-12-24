// Every change to a number, a time or the date goes through here. The published value stays in view and the
// full new number is shown before it is accepted.
import { useState } from 'react';
import { View } from 'react-native';
import type { Flight, TimeField } from '../../core/flight';
import type { NumberKey } from '../../core/loadsheet';
import { formatDelta, formatNumber, parseThousands, parseTime } from '../../core/numbers';
import { useApp } from '../state';
import { sp } from '../theme';
import { Button, Card, Field, Row, Sheet, T } from '../ui';

export type Entry = { kind: 'number'; key: NumberKey } | { kind: 'time'; field: TimeField } | { kind: 'date' };
export const NUMBER_LABEL: Record<NumberKey, string> = {
  block: 'Block fuel', min: 'Minimum fuel', remf: 'REMF', alt1: 'Alternate 1 fuel', fres: 'Final reserve', ga: 'Go-around fuel', zfw: 'ZFW', togw: 'TOGW',
};
const TIME_LABEL: Record<TimeField, string> = { outZ: 'OUT', offZ: 'OFF', etaDest: 'IN', tocZOverride: 'Top of climb' };

export function EntrySheet({ flight, entry, onClose }: { flight: Flight; entry: Entry; onClose: () => void }) {
  return entry.kind === 'number' ? <NumberEntry flight={flight} k={entry.key} onClose={onClose} />
    : <TextEntry flight={flight} entry={entry} onClose={onClose} />;
}

function NumberEntry({ flight, k, onClose }: { flight: Flight; k: NumberKey; onClose: () => void }) {
  const { change } = useApp();
  const [text, setText] = useState('');
  const now = flight.loadSheet();
  const figure = now.figures[k];
  const read = text.trim() ? parseThousands(text) : null;
  const next = read?.ok ? flight.previewNumber(k, read.value) : null;
  const accept = () => { if (read?.ok) { change(f => f.setNumber(k, read.value)); onClose(); } };
  const follows = next ? ([
    ['MIN', now.figures.min, next.figures.min, 'min'], ['REMF', now.figures.remf, next.figures.remf, 'remf'],
    ['TOGW', now.figures.togw, next.figures.togw, 'togw'], ['LDGW', now.ldgw, next.ldgw, ''],
  ] as const).filter(([, a, b, key]) => key !== k && a.value !== b.value) : [];
  return (
    <Sheet visible title={NUMBER_LABEL[k]} onClose={onClose} action={<Button kind="plain" label="Accept" disabled={!read?.ok} onPress={accept} style={{ paddingHorizontal: 0 }} />}>
      <Card>
        <Row label="Published in the OFP"><T mono bold>{figure.published === null ? 'Not in the OFP' : `${formatNumber(figure.published)} ${flight.unit}`}</T></Row>
        <Row label="In use now" last><T mono bold>{figure.value === null ? '—' : `${formatNumber(figure.value)} ${flight.unit}`}</T></Row>
      </Card>
      <Field big label={`New ${NUMBER_LABEL[k]}`} value={text} onChange={setText} onSubmit={accept} autoFocus keyboardType="numbers-and-punctuation" returnKeyType="done"
        placeholder={figure.value === null ? '45.3' : (figure.value / 1000).toFixed(1)} />
      <View style={{ minHeight: 56, alignItems: 'center', gap: sp.xs }} accessibilityLiveRegion="polite">
        {!read ? <T tone="soft" size="small">Whole number (45300) or thousands (45.3)</T>
          : !read.ok ? <T tone="red" style={{ textAlign: 'center' }}>{read.reason}</T>
            : <>
              <T size="title" bold mono>{`${formatNumber(read.value)} ${flight.unit}`}</T>
              {figure.published === null ? null : <T tone="soft" mono>{`${formatDelta(read.value - figure.published)} from published`}</T>}
            </>}
      </View>
      {follows.length ? (
        <Card title="Also changes">
          {follows.map(([label, a, b], i) => <Row key={label} label={label} last={i === follows.length - 1}><T mono tone="soft">{formatNumber(a.value ?? 0)}</T><T tone="soft">to</T><T mono bold>{formatNumber(b.value ?? 0)}</T></Row>)}
        </Card>
      ) : null}
      <Button label={read?.ok ? `Use ${formatNumber(read.value)}` : 'Use'} disabled={!read?.ok} onPress={accept} />
      {figure.entered ? <Button kind="soft" label="Remove my entry" onPress={() => { change(f => f.setNumber(k, null)); onClose(); }} /> : null}
    </Sheet>
  );
}

function TextEntry({ flight, entry, onClose }: { flight: Flight; entry: Exclude<Entry, { kind: 'number' }>; onClose: () => void }) {
  const { change } = useApp();
  const [text, setText] = useState('');
  const [reason, setReason] = useState('');
  const date = entry.kind === 'date';
  const label = date ? 'Operating date (UTC)' : `${TIME_LABEL[entry.field]} time (UTC)`;
  const published = date ? '' : entry.field === 'outZ' ? flight.publishedTimes.outZ : entry.field === 'etaDest' ? flight.publishedTimes.etaDest : '';
  const now = date ? flight.S.date : entry.field === 'offZ' ? flight.off()?.hhmm : entry.field === 'tocZOverride' ? flight.rest()?.tocZ : flight.S[entry.field];
  const preview = !date && text.trim() ? parseTime(text) : null;
  const apply = (value: string) => {
    let r: { ok: true } | { ok: false; reason: string } = { ok: true };
    change(f => { r = date ? f.setDate(value) : f.setTime(entry.field, value); });
    if (r.ok) onClose(); else setReason((r as { reason: string }).reason);
  };
  return (
    <Sheet visible title={label} onClose={onClose} action={<Button kind="plain" label="Accept" disabled={!text.trim()} onPress={() => apply(text)} style={{ paddingHorizontal: 0 }} />}>
      <Card>
        {published ? <Row label="Published in the OFP"><T mono bold>{published}Z</T></Row> : null}
        <Row label="In use now" last><T mono bold>{now ? `${now}${date ? '' : 'Z'}` : '—'}</T></Row>
      </Card>
      <Field big label={label} value={text} onChange={t => { setText(t); setReason(''); }} onSubmit={() => apply(text)} autoFocus keyboardType="numbers-and-punctuation" returnKeyType="done"
        placeholder={date ? 'DD MM YYYY' : 'HHMM'} maxLength={date ? 10 : 6} />
      <View style={{ minHeight: 32, alignItems: 'center' }} accessibilityLiveRegion="polite">
        {reason ? <T tone="red" style={{ textAlign: 'center' }}>{reason}</T>
          : preview?.ok ? <T size="heading" bold mono>{preview.value}Z</T> : <T size="small" tone="soft">{date ? 'Day, month and year, UTC' : 'Four digits, UTC'}</T>}
      </View>
      <Button label="Use" disabled={!text.trim()} onPress={() => apply(text)} />
      {published && published !== now ? <Button kind="soft" label={`Go back to ${published}Z`} onPress={() => apply(published)} /> : null}
      {!date && entry.field === 'tocZOverride' && flight.S.tocZOverride ? <Button kind="soft" label="Go back to the calculated time" onPress={() => apply('')} /> : null}
    </Sheet>
  );
}
