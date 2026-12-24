import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { Flight } from '../core/flight.ts';
import { OPERATORS } from '../core/operators.ts';
import { better, formatPosition, isGood, placeText, usable, type Fix } from '../core/safety.ts';

const at = '2026-12-24T14:32:07.250Z';
const fix = (o: Partial<Fix> = {}): Fix => ({ lat: 50.205, lon: -30.7516667, accuracyM: 12.4, at: '2026-12-24T14:32:09.000Z', ...o });

test('positions in degrees and minutes', () => {
  assert.equal(formatPosition(50.205, -30.7516667), 'N5012.3 W03045.1');
  assert.equal(formatPosition(-1.5, 140.39), 'S0130.0 E14023.4');
  assert.equal(formatPosition(9.99999, 179.99999), 'N1000.0 E18000.0');    // never 60.0 minutes
  assert.equal(formatPosition(0, -0.00001), 'N0000.0 E00000.0');
});

test('only a valid position from the moment itself is used', () => {
  assert.ok(usable(fix(), at));
  assert.ok(usable(fix({ at: '2026-12-24T14:32:00.000Z' }), at));
  assert.ok(!usable(fix({ at: '2026-12-24T14:31:50.000Z' }), at), 'an older position is another place');
  assert.ok(!usable(fix({ accuracyM: -1 }), at));
  assert.ok(!usable(fix({ accuracyM: NaN }), at));
  assert.ok(!usable(fix({ lat: 91 }), at));
  assert.ok(isGood(fix()) && !isGood(fix({ accuracyM: 1400 })));
  assert.equal(better(fix({ accuracyM: 500 }), fix({ accuracyM: 40 })).accuracyM, 40);
  assert.equal(better(fix({ accuracyM: 40 }), fix({ accuracyM: 500 })).accuracyM, 40);
});

test('the text says how good the position is, or that there is none', () => {
  assert.equal(placeText({ status: 'fix', fix: fix() }), 'N5012.3 W03045.1 (±12 m, position at 14:32:09Z)');
  assert.match(placeText({ status: 'fix', fix: fix({ accuracyM: 1400 }) }), /±1\.4 km/);
  for (const status of ['denied', 'none'] as const) assert.match(placeText({ status }), /^Location not available/);
});

test('every activation is kept, also without a position, after off, and after reopening', () => {
  const text = fs.readFileSync(new URL('./demo/demo-ofp.txt', import.meta.url), 'utf8');
  let f = Flight.import({ fullText: text, pages: [] }, OPERATORS[0]);
  assert.equal(f.safetyText(), '');
  f.startSafetyReport(at);
  f.startSafetyReport('2026-12-24T14:33:00.000Z');                          // already on: not a second activation
  assert.equal(f.safetyEvents.length, 1);
  const reopen = () => Flight.open(JSON.parse(JSON.stringify(f.save())));
  f = reopen();
  f.endWaiting(new Set([at]));
  assert.equal(f.safetyEvents[0].place.status, 'waiting');
  f.endWaiting(new Set());
  assert.deepEqual(f.safetyEvents, [{ at, place: { status: 'none' } }]);
  f.stopSafetyReport();
  f.startSafetyReport('2026-12-24T15:00:00.000Z');
  f.setSafetyPlace('2026-12-24T15:00:00.000Z', { status: 'fix', fix: fix({ at: '2026-12-24T15:00:02.000Z' }) });
  f.setText('fcirNarrative', 'Demo event.');
  f = reopen();
  assert.equal(f.safetyText(), [
    'FCIR/ASAP on: 24 DEC 2026 14:32:07Z', 'Location not available: no position was received', '',
    'FCIR/ASAP on: 24 DEC 2026 15:00:00Z', 'N5012.3 W03045.1 (±12 m, position at 15:00:02Z)', '', 'Demo event.'].join('\n'));
});
