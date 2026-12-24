// The rules give a few lines with small web markup (<span class="wx-val r">…). Native screens need plain
// pieces with a tone. Unknown tags are dropped, their text kept: nothing the rules say is ever lost.
import type { Level } from './types.ts';

export interface Piece { text: string; tone?: Level }

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0', thinsp: '\u2009', '#39': "'" };

export function richText(html: string): Piece[] {
  const out: Piece[] = [];
  const tones: (Level | undefined)[] = [];
  for (const part of html.split(/(<\/?[a-z][^>]*>)/i)) {
    if (!part) continue;
    if (/^<br/i.test(part)) out.push({ text: '\n' });
    else if (/^<\//.test(part)) tones.pop();
    else if (/^<[a-z]/i.test(part)) {
      const cls = part.match(/class="([^"]*)"/)?.[1].split(/\s+/) ?? [];
      tones.push(cls.includes('r') ? 'red' : cls.includes('y') ? 'yellow' : tones[tones.length - 1]);
    } else {
      const text = part.replace(/&(#?\w+);/g, (m, e) => ENTITIES[e] ?? m);
      const tone = tones[tones.length - 1];
      out.push(tone ? { text, tone } : { text });
    }
  }
  return out;
}

export const plainText = (html: string) => richText(html).map(p => p.text).join('');
