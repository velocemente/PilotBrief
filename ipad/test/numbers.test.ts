import assert from 'node:assert/strict';
import test from 'node:test';
import { computeLoadSheet, withEntry, type Entries, type NumberKey, type Published } from '../core/loadsheet.ts';
import { formatDelta, formatNumber, parseThousands, parseTime } from '../core/numbers.ts';
import { OPERATORS } from '../core/operators.ts';

const bands = OPERATORS[0].marginBands.KGS;
const value = (t: string) => { const r = parseThousands(t); return r.ok ? r.value : null; };

test('a figure is entered whole or in thousands to .1', () => {
  for (const t of ['45300', '45,300', '45 300', '45.3', '45,3', ' 45.3 ']) assert.equal(value(t), 45300, t);
  assert.equal(value('233.4'), 233400);        // the PWA stored 2,334
  assert.equal(value('0.8'), 800);
  assert.equal(value('0'), 0);
  assert.equal(value('1,045,300'), 1045300);
  for (let n = 0; n <= 4000; n++) assert.equal(value(`${Math.floor(n / 10)}.${n % 10}`), n * 100);
});
test('an entry with two meanings, or none, is refused', () => {
  for (const t of ['', '453', '45', '45.35', '45.300', '45,30', '4,5300', '-45.3', '45.3k', '1.2.3', '.3', '45.', 'abc', '9999999']) assert.equal(value(t), null, t);
});
test('numbers are printed with separators', () => {
  assert.equal(formatNumber(45300), '45,300'); assert.equal(formatNumber(1045300), '1,045,300'); assert.equal(formatNumber(800), '800');
  assert.equal(formatDelta(-1500), '−1,500'); assert.equal(formatDelta(0), 'no change');
});
test('times are four digits UTC', () => {
  assert.deepEqual(parseTime('09:30Z'), { ok: true, value: '0930' });
  for (const t of ['930', '2400', '1260', '0930 EST', '']) assert.equal(parseTime(t).ok, false, t);
});

const pub: Published = { block: 90000, min: 85000, remf: 12000, alt1: 5000, fres: 4000, zfw: 230000, togw: 319000, ldgw: 242000, taxi: 1000,
  zfwLimit: 240000, togwLimit: 330000, ldgwLimit: 260000, zfwIncrFactor: 250 };
const enter = (list: [NumberKey, number | null][]) => list.reduce<Entries>((e, [k, v]) => withEntry(pub, e, k, v, '', bands), {});
const sheet = (list: [NumberKey, number | null][]) => computeLoadSheet(pub, enter(list), bands);

test('changes carry through to every weight', () => {
  const a = sheet([['block', 92000]]);
  assert.deepEqual([a.figures.remf.value, a.figures.togw.value, a.ldgw.value], [14000, 321000, 244000]);
  const b = sheet([['zfw', 232000]]);
  assert.deepEqual([b.minAdjust, b.figures.min.value, b.figures.togw.value, b.ldgw.value], [500, 85500, 321000, 244000]);
  const c = sheet([['togw', 320000], ['zfw', 231000]]);          // typed TOGW, then a new ZFW
  assert.deepEqual([c.figures.togw.value, c.ldgw.value], [321000, 244000]);
  assert.equal(sheet([['zfw', 229000]]).minAdjust, 0);            // never a lower MIN
});
test('the published figure is never lost, and clearing an entry brings it back', () => {
  const a = sheet([['block', 92000]]);
  assert.deepEqual([a.figures.block.published, a.figures.block.changed], [90000, true]);
  assert.deepEqual(sheet([['block', 92000], ['block', null]]), sheet([]));
  assert.deepEqual(enter([['block', 90000]]), {});
});
test('limits and MIN are checked', () => {
  assert.equal(sheet([['togw', 329500]]).margins.togw, 'red');
  assert.equal(sheet([['togw', 328500]]).margins.togw, 'yellow');
  assert.equal(sheet([]).margins.togw, 'green');
  assert.equal(sheet([['togw', 336000]]).maxLandingFuel, 30000);
  assert.equal(computeLoadSheet({ ...pub, togwLimit: null }, {}, bands).margins.togw, 'unknown');
  assert.equal(sheet([['zfw', 239000], ['block', 86000]]).checkBlock, true);
  assert.equal(sheet([['zfw', 239000]]).checkBlock, false);
});
