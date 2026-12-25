// The invented demo OFP as a PDF, for the browser and simulator checks. Never use a real package there.
//   node test/demo/demo-pdf.ts out.pdf [other.pdf]    the second file is a PDF that is not a flight plan
import fs from 'node:fs';
import { launch } from '../browser.ts';

export async function demoPdf(): Promise<Buffer> {
  const pages = fs.readFileSync(new URL('demo-ofp.txt', import.meta.url), 'utf8').split(/\n\n/);
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  // Drawn, not text: on a screenshot it shows that the PDF itself is on the screen, not text taken out of it.
  const chart = '<svg style="position:absolute;top:560px;left:60px" width="560" height="300" viewBox="0 0 560 300"><rect width="560" height="300" fill="#eaf3fb" stroke="#002D62" stroke-width="3"/><path d="M30 240 C160 40 360 40 530 200" fill="none" stroke="#c8102e" stroke-width="5"/><circle cx="30" cy="240" r="10" fill="#002D62"/><circle cx="530" cy="200" r="10" fill="#002D62"/><path d="M180 180 l60 -50 l70 60 z" fill="#B59410"/></svg>';
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.setContent(`<style>pre{font:9px/1.25 monospace;margin:0;break-after:page}</style>${chart}${pages.map(p => `<pre>${esc(p)}</pre>`).join('')}`);
    return Buffer.from(await page.pdf({ format: 'Letter', margin: { top: '40px', left: '40px', right: '40px', bottom: '40px' } }));
  } finally { await browser.close(); }
}
export async function otherPdf(): Promise<Buffer> {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.setContent('<h1 style="background:#c8102e;color:#fff;padding:40px">A menu, not a flight plan</h1>');
    return Buffer.from(await page.pdf({ format: 'Letter', printBackground: true }));
  } finally { await browser.close(); }
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  fs.writeFileSync(process.argv[2], await demoPdf());
  if (process.argv[3]) fs.writeFileSync(process.argv[3], await otherPdf());
}
