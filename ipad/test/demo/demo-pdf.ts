// The invented demo OFP as a PDF, for the browser and simulator checks. Never use a real package there.
//   node test/demo/demo-pdf.ts out.pdf
import fs from 'node:fs';
import { launch } from '../browser.ts';

export async function demoPdf(): Promise<Buffer> {
  const pages = fs.readFileSync(new URL('demo-ofp.txt', import.meta.url), 'utf8').split(/\n\n/);
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.setContent(`<style>pre{font:9px/1.25 monospace;margin:0;break-after:page}</style>${pages.map(p => `<pre>${esc(p)}</pre>`).join('')}`);
    return Buffer.from(await page.pdf({ format: 'Letter', margin: { top: '40px', left: '40px', right: '40px', bottom: '40px' } }));
  } finally { await browser.close(); }
}
if (process.argv[1] === new URL(import.meta.url).pathname) fs.writeFileSync(process.argv[2], await demoPdf());
