// The fuel and weight summary. One place works out every figure from the published numbers and the
// crew's entries.
//
// Landing weight: published LDGW moved by the change in take-off weight. Trip fuel is fixed by the plan,
// so both change by the same amount. The PWA works out trip fuel as block minus REMF, which still holds
// the taxi fuel, and so shows LDGW low by the taxi fuel; this does not.

import type { Level } from './types.ts';

export const NUMBER_KEYS = ['block', 'min', 'remf', 'alt1', 'fres', 'ga', 'zfw', 'togw'] as const;
export type NumberKey = (typeof NUMBER_KEYS)[number];

export interface Published {
  block: number | null; min: number | null; remf: number | null; alt1: number | null; fres: number | null;
  zfw: number | null; togw: number | null; ldgw: number | null; taxi: number | null;
  zfwLimit: number | null; togwLimit: number | null; ldgwLimit: number | null;
  zfwIncrFactor: number | null;
}

// offset: the entry less what the app had worked out at that moment. A later change upstream (ZFW after
// TOGW was typed) then still carries through, as it does in the PWA.
export interface Entry { value: number; offset: number; at: string }
export type Entries = Partial<Record<NumberKey, Entry>>;

export interface Figure {
  value: number | null;        // what the crew should use now
  published: number | null;    // as printed, never changed
  entered: boolean;            // the crew typed this one
  changed: boolean;            // differs from the published figure
}
export interface MarginBands { yellowBelow: number; redBelow: number }

export interface LoadSheet {
  figures: Record<NumberKey, Figure>;
  ldgw: Figure;
  minAdjust: number;           // added to MIN for a higher ZFW
  checkBlock: boolean;         // MIN is above block, or below taxi fuel
  margins: { zfw: Level; togw: Level; ldgw: Level };
  maxLandingFuel: number | null;   // set only when LDGW is close to the limit
}

const plus = (a: number | null, b: number) => (a === null ? null : a + b);

export function computeLoadSheet(pub: Published, entries: Entries, bands: MarginBands): LoadSheet {
  const put = (key: NumberKey, computed: number | null, published: number | null): Figure => {
    const e = entries[key];
    const value = e ? (computed === null ? e.value : computed + e.offset) : computed;
    return { value, published, entered: !!e, changed: published !== null && value !== null && value !== published };
  };

  const block = put('block', pub.block, pub.block);
  const zfw = put('zfw', pub.zfw, pub.zfw);
  const dBlock = delta(block);
  const dZfw = delta(zfw);

  const minAdjust = dZfw > 0 && pub.zfwIncrFactor ? Math.round((dZfw / 1000) * pub.zfwIncrFactor) : 0;
  const min = put('min', plus(pub.min, minAdjust), pub.min);
  const remf = put('remf', plus(pub.remf, dBlock), pub.remf);
  const togw = put('togw', plus(pub.togw, dBlock + dZfw), pub.togw);
  const ldgwValue = plus(pub.ldgw, delta(togw));
  const ldgw: Figure = { value: ldgwValue, published: pub.ldgw, entered: false, changed: ldgwValue !== pub.ldgw };

  const margin = (v: number | null, limit: number | null): Level => {
    if (!v || !limit) return 'unknown';
    const m = limit - v;
    return m < bands.redBelow ? 'red' : m <= bands.yellowBelow ? 'yellow' : 'green';
  };
  const nearLimit = ldgw.value && pub.ldgwLimit && zfw.value && pub.ldgwLimit - ldgw.value <= 3000;

  return {
    figures: { block, min, remf, togw, zfw, alt1: put('alt1', pub.alt1, pub.alt1), fres: put('fres', pub.fres, pub.fres), ga: put('ga', null, null) },
    ldgw,
    minAdjust,
    checkBlock: minAdjust > 0 && min.value !== null && block.value !== null &&
      (min.value > block.value || min.value < (pub.taxi ?? 0)),
    margins: { zfw: margin(zfw.value, pub.zfwLimit), togw: margin(togw.value, pub.togwLimit), ldgw: margin(ldgw.value, pub.ldgwLimit) },
    maxLandingFuel: nearLimit ? pub.ldgwLimit! - zfw.value! : null,
  };
}

function delta(f: Figure): number {
  return f.value === null || f.published === null ? 0 : f.value - f.published;
}

// Adds, replaces or (value null) removes one entry.
export function withEntry(pub: Published, entries: Entries, key: NumberKey, value: number | null, at: string, bands: MarginBands): Entries {
  const { [key]: _old, ...rest } = entries;
  if (value === null) return rest;
  const computed = computeLoadSheet(pub, rest, bands).figures[key].value;
  if (computed === value) return rest;
  return { ...rest, [key]: { value, offset: computed === null ? 0 : value - computed, at } };
}
