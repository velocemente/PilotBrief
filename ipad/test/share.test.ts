import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { Flight } from '../core/flight.ts';
import { OPERATORS } from '../core/operators.ts';
import { shareText } from '../core/share.ts';

const now = '2026-12-26T20:00:00.000Z';
const demo = () => Flight.import({ fullText: fs.readFileSync(new URL('./demo/demo-ofp.txt', import.meta.url), 'utf8'), pages: [] }, OPERATORS[0]);

test('the shared text has the full numbers, and the published one beside a changed one', () => {
  const f = demo();
  assert.match(shareText(f, now), /^Block: 116,400$/m);
  assert.match(shareText(f, now), /^LDGW: 290,100$/m);
  f.setNumber('block', 117900);
  assert.match(shareText(f, now), /^Block: 117,900 \(OFP 116,400\)$/m);
  assert.match(shareText(f, now), /^LDGW: 291,600 \(OFP 290,100\)$/m);      // this app's landing weight, not the PWA's
});

test('it has the entries of the crew, and the safety report only while that is on', () => {
  const f = demo();
  f.setText('userNotes', 'first line\nsecond line'); f.setText('fcirNarrative', 'secret narrative');
  assert.match(shareText(f, now), /^NOTES\n {2}first line\n {2}second line$/m);
  assert.doesNotMatch(shareText(f, now), /secret narrative/);
  f.startSafetyReport(now);
  assert.match(shareText(f, now), /secret narrative/);
});
