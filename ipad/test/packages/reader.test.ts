// The hidden PDF reader page, offline, on every test package's PDF: the same text and the same
// positioned items as the PWA's stored reading.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after, before } from 'node:test';
import type { Browser, BrowserContext } from 'playwright-core';
import reader from '../../core/generated/reader.js';
import type { PdfPage } from '../../core/types.ts';
import { launch } from '../browser.ts';
import { dir, fixtures } from '../fixtures.ts';

let browser: Browser, context: BrowserContext;
before(async () => { browser = await launch(); context = await browser.newContext({ offline: true }); });
after(() => browser?.close());

async function read(pdf: Buffer): Promise<{ kind: string; data?: string }[]> {
  const page = await context.newPage();
  try {
    await page.setContent(reader);
    const b64 = pdf.toString('base64');
    for (let i = 0; i < b64.length; i += 1_000_000) await page.evaluate(s => (globalThis as any).pbAdd(s), b64.slice(i, i + 1_000_000));
    await page.evaluate(() => (globalThis as any).pbRead(1));
    return await page.evaluate(() => (globalThis as any).pbOut);
  } finally { await page.close(); }
}

function byFirstUse(pages: PdfPage[]): string[] {
  const seen = new Map<string, number>();
  return pages.map(p => JSON.stringify({ ...p, items: p.items.map(it => {
    if (!seen.has(it.font)) seen.set(it.font, seen.size);
    return { ...it, font: seen.get(it.font) };
  }) }));
}

test('every package reads as in the PWA', { concurrency: 4 }, async t => {
  await Promise.all(fixtures.map(fx => t.test(fx.id, async () => {
    const out = await read(fs.readFileSync(path.join(dir, fx.files.pdf)));
    assert.equal(out.at(-1)!.kind, 'done');
    const got = JSON.parse(out.filter(m => m.kind === 'part').map(m => m.data).join(''));
    assert.ok(got.fullText === fs.readFileSync(path.join(dir, fx.files.text), 'utf8'), 'text differs');
    const want = JSON.parse(fs.readFileSync(path.join(dir, fx.files.items), 'utf8')).pages;
    assert.equal(got.pages.length, want.length);
    // pdf.js numbers fonts in loading order (g_d0_f1 …): the numbers may differ, which text shares a font may not.
    const a = byFirstUse(got.pages), b = byFirstUse(want);
    a.forEach((p, i) => assert.ok(p === b[i], `page ${i + 1} differs`));
  })));
});

test('a file that is not a PDF gives a plain message', async () => {
  const out = await read(Buffer.from('not a pdf'));
  assert.deepEqual(out.at(-1), { id: 1, kind: 'error', data: 'This file could not be read as a PDF.' });
});
