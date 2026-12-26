// Every fuel and weight the crew can change: the published figure is always kept beside the entry.
//
// An entry is the whole number (45300, 45,300) or thousands to one decimal (45.3). Anything that could
// mean two things, such as 453, is refused with a reason. The caller shows the full number before it is
// accepted.

export type NumberEntry = { ok: true; value: number } | { ok: false; reason: string };

const MAX = 1_200_000;   // above any aircraft weight, kg or lb

export function parseThousands(text: string): NumberEntry {
  const t = text.trim();
  if (!t) return { ok: false, reason: 'Enter a number.' };
  let value: number;
  if (/^\d{1,4}[.,]\d$/.test(t)) {
    const [whole, tenth] = t.split(/[.,]/);
    value = Number(whole) * 1000 + Number(tenth) * 100;   // integer arithmetic: 45.3 is exactly 45,300
  } else if (/^\d+$/.test(t) || /^\d{1,3}(?:[, ]\d{3})+$/.test(t)) {
    value = Number(t.replace(/\D/g, ''));
    if (value > 0 && value < 1000) {
      return { ok: false, reason: `${value} is not clear. Enter ${value}.0 for ${formatNumber(value * 1000)}, or 0.${Math.floor(value / 100)} for hundreds.` };
    }
  } else if (/^\d+[.,]\d{2,}$/.test(t)) {
    return { ok: false, reason: 'Use one decimal, such as 45.3, or the whole number.' };
  } else {
    return { ok: false, reason: 'Enter the whole number (45300) or thousands (45.3).' };
  }
  if (value > MAX) return { ok: false, reason: `${formatNumber(value)} is too high. Enter 45300 or 45.3.` };
  return { ok: true, value };
}

// Thousands separators without relying on the device's region, so 45,300 never shows as 45.300.
export function formatNumber(n: number): string {
  const s = String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return n < 0 ? `-${s}` : s;
}

export function formatDelta(n: number): string {
  return n === 0 ? 'no change' : `${n > 0 ? '+' : '−'}${formatNumber(Math.abs(n))}`;
}

// "HHMM", "HH:MM" or "HHMMZ" → "HHMM", or a reason. Always UTC.
export function parseTime(text: string): { ok: true; value: string } | { ok: false; reason: string } {
  const m = text.trim().match(/^(\d{2}):?(\d{2})\s*Z?$/i);
  if (!m) return { ok: false, reason: 'Enter four digits, UTC, such as 0930.' };
  if (Number(m[1]) > 23 || Number(m[2]) > 59) return { ok: false, reason: `${m[1]}${m[2]} is not a time. Enter 0000 to 2359 UTC.` };
  return { ok: true, value: m[1] + m[2] };
}

// A printed figure as the parser returns it ("45300", "45,300", 45300) → a number, or null.
export function readPublished(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? raw : null;
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/[, ]/g, '');
  return /^\d+$/.test(digits) ? Number(digits) : null;
}
