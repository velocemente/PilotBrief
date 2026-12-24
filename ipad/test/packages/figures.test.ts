import assert from 'node:assert/strict';
import test from 'node:test';
import { Flight } from '../../core/flight.ts';
import type { NumberKey } from '../../core/loadsheet.ts';
import { OPERATORS } from '../../core/operators.ts';
import { appPath, dir, fixtures } from '../fixtures.ts';

test('every test package shows its figures exactly as printed', async t => {
  await Promise.all(fixtures.map(fx => t.test(fx.id, async () => {
    const pwa = await appPath.importFixture(fx, dir);
    const f = Flight.import({ fullText: pwa.rawText, pages: appPath.peek(pwa.app, 'pdfPages') }, OPERATORS[0]);
    const s = f.loadSheet();
    // The parser's own result is the printed figure (LDGW included: never worked out again).
    const r = appPath.peek(pwa.app, 'S');
    assert.equal(s.ldgw.value, r.ldgwActual || null);
    assert.equal(s.figures.togw.value, r.togwActual || null);
    assert.equal(s.figures.zfw.value, r.zfwActual || null);
    assert.equal(s.figures.block.value, r.blockFuelRaw || null);
    assert.equal(s.figures.min.value, r.minfFuelRaw || null);
    for (const k of Object.keys(s.figures) as NumberKey[]) assert.ok(!s.figures[k].changed, k);
    assert.ok(s.ldgw.value === null || s.figures.togw.value === null || s.ldgw.value < s.figures.togw.value);
    if (s.figures.block.value && s.figures.togw.value) {
      f.setNumber('block', s.figures.block.value + 1500);
      assert.equal(f.loadSheet().figures.togw.value, s.figures.togw.value + 1500);
      if (s.ldgw.value) assert.equal(f.loadSheet().ldgw.value, s.ldgw.value + 1500);
    }
  })));
});
