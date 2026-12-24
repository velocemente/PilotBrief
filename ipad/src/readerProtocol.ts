// Talks to the hidden reader page (scripts/build-reader.mjs): the PDF goes in and the text comes back in
// pieces, because one very large message can fail.
import type { OfpText } from '../core/types';

export interface ReaderJob { base64: string; resolve: (t: OfpText) => void; reject: (e: Error) => void }
const PIECE = 1_000_000;
const LIMIT_MS = 90_000;

export function startJob(job: ReaderJob, page: { add(piece: string): void; read(): void }) {
  const parts: string[] = [];
  const timer = setTimeout(() => job.reject(new Error('Reading this PDF took too long. Try again.')), LIMIT_MS);
  for (let i = 0; i < job.base64.length; i += PIECE) page.add(job.base64.slice(i, i + PIECE));
  page.read();
  return {
    message(raw: string) {
      const m = JSON.parse(raw) as { kind: string; data?: string };
      if (m.kind === 'part') { parts.push(m.data!); return; }
      if (m.kind !== 'done' && m.kind !== 'error') return;
      clearTimeout(timer);
      if (m.kind === 'done') job.resolve(JSON.parse(parts.join('')) as OfpText);
      else job.reject(new Error(m.data));
    },
    stop() { clearTimeout(timer); },
  };
}
