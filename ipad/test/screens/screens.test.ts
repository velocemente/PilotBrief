// The app's own screens in a browser, used as a pilot would, with the invented demo OFP: setup, import,
// number entry, the four tabs, reopening. Needs "npm run export:web" first.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test, { after, before } from 'node:test';
import type { Browser, Page } from 'playwright-core';
import { launch } from '../browser.ts';
import { demoPdf, otherPdf } from '../demo/demo-pdf.ts';

const root = path.join(import.meta.dirname, '..', '..', 'dist', 'web');
const shots = process.env.PB_SHOTS;
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url!.split('?')[0]));
  const file = f.startsWith(root) && fs.existsSync(f) && fs.statSync(f).isFile() ? f : path.join(root, 'index.html');
  r.setHeader('content-type', file.endsWith('.js') ? 'text/javascript' : file.endsWith('.html') ? 'text/html' : 'application/octet-stream');
  fs.createReadStream(file).pipe(r);
});
let browser: Browser, pdf: Buffer, base: string;
before(async () => {
  assert.ok(fs.existsSync(path.join(root, 'index.html')), 'run "npm run export:web" first');
  [browser, pdf] = await Promise.all([launch(), demoPdf()]);
  await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
});
after(async () => { await browser?.close(); server.close(); });

async function start(size: { width: number; height: number }, colorScheme: 'light' | 'dark' = 'light') {
  const page = await browser.newPage({ viewport: size, colorScheme, deviceScaleFactor: shots ? 2 : 1 });
  const errors: string[] = [], outside: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { if (!r.url().startsWith(base) && !/^(blob|data|about):/.test(r.url())) outside.push(r.url()); });
  await page.goto(base);
  return { page, errors, outside };
}
const b = (p: Page, name: string | RegExp) => p.getByRole('button', { name }).last();
const see = (p: Page, text: string | RegExp) => p.getByText(text).first().waitFor({ timeout: 15000 });
const shot = async (p: Page, name: string) => { if (shots) { await p.waitForTimeout(400); await p.screenshot({ path: path.join(shots, `${name}.png`) }); } };
async function setup(page: Page) {
  await b(page, 'Continue with beta access').click();
  await b(page, 'Start using PilotBrief').click();
}
async function importDemo(page: Page) {
  const chooser = page.waitForEvent('filechooser');
  await b(page, 'Choose PDF').click();
  await (await chooser).setFiles({ name: 'demo.pdf', mimeType: 'application/pdf', buffer: pdf });
}

test('a flight from setup to descent', async () => {
  const { page, errors, outside } = await start({ width: 1194, height: 834 });
  await see(page, 'Enter your license key');
  await page.getByLabel('License key').fill('PB1.nonsense.key');
  await b(page, 'Check key').click();
  await see(page, /incomplete/);
  await shot(page, '01-license');
  await b(page, 'Continue with beta access').click();
  await see(page, 'Atlas Air / Polar Air Cargo');
  await shot(page, '02-setup');
  await b(page, 'Start using PilotBrief').click();
  await see(page, 'Import an OFP');

  const chooser = page.waitForEvent('filechooser');
  await b(page, 'Choose PDF').click();
  await (await chooser).setFiles({ name: 'demo.pdf', mimeType: 'application/pdf', buffer: pdf });
  await see(page, '116,400');                       // Block, exactly as published
  await see(page, '290,100');                       // LDGW, exactly as published
  await see(page, '1925Z – 1945Z');
  await shot(page, '03-preflight');

  // Two ways to enter the same number; the full number is shown before it is accepted.
  await b(page, /^Block, 116,400/).click();
  await see(page, 'Published in the OFP');
  await page.getByLabel('New Block fuel').fill('117.9');
  await see(page, '117,900 KGS');
  await see(page, '+1,500 from published');
  await see(page, '291,600');                       // LDGW follows
  await shot(page, '04-number-entry');
  await b(page, 'Use 117,900').click();
  await b(page, /^Block, 117,900, OFP 116,400/).waitFor();
  await b(page, /^TOGW, 389,100, OFP 387,600/).click();
  await page.getByLabel('New TOGW').fill('387');
  await see(page, /387 is not clear/);
  assert.equal(await b(page, 'Use').isDisabled(), true);
  await b(page, 'Cancel').click();
  await b(page, /^Block, 117,900/).click();
  await b(page, 'Remove my entry').click();
  await b(page, /^Block, 116,400$/).waitFor();

  await b(page, /^OUT time/).click();
  await page.getByLabel('OUT time (UTC)').fill('2560');
  await b(page, 'Use').click();
  await see(page, /not a time/);
  await page.getByLabel('OUT time (UTC)').fill('1930');
  await b(page, 'Use').click();
  await b(page, /^OUT time, 1930Z, OFP 1900Z/).waitFor();
  await b(page, /^IN time, 0545Z/).waitFor();

  await page.getByLabel('ATIS notes').fill('demo note');
  await page.getByRole('tab', { name: 'Enroute' }).click();
  await see(page, 'E.ENT −60');
  await see(page, 'Rest 1');
  await shot(page, '05-enroute');
  await page.getByRole('tab', { name: 'Descent' }).click();
  await see(page, 'Arrival fuel (KGS)');
  await shot(page, '06-descent');
  await page.getByRole('tab', { name: /^Airports/ }).click();
  await see(page, 'RWY 16L/34R');
  await shot(page, '07-airports');
  // A report opens in its own window, as wrapped text or with the lines of the source.
  await b(page, 'Weather').click();
  await page.getByRole('tab', { name: 'Source lines' }).click();
  await page.getByRole('tab', { name: 'Fit text' }).click();
  await shot(page, '07b-report');
  await b(page, 'Done').click();
  await page.getByRole('tab', { name: 'Source lines' }).waitFor({ state: 'detached' });
  await b(page, /^RJAA, DEST/).click();             // closes the card
  await page.getByText('RWY 16L/34R').waitFor({ state: 'detached' });
  await page.getByRole('tab', { name: 'Alternates' }).click();
  await see(page, 'MORA 4000 ft');
  await page.getByRole('tab', { name: 'OFP' }).click();
  await shot(page, '08-ofp');

  // Closed and opened again: the entries are still there.
  await b(page, 'All flights').click();
  await b(page, /^TST4120/).click();
  await b(page, /^OUT time, 1930Z/).waitFor();
  await b(page, /^OEI runway/).click();
  await page.getByRole('radio', { name: '16L' }).click();
  await b(page, 'OEI runway, 16L').waitFor();
  assert.equal(await page.getByLabel('ATIS notes').inputValue(), 'demo note');
  assert.deepEqual(errors, []);
  assert.deepEqual(outside, [], 'the app contacted another address');
});

test('portrait and dark', async () => {
  const { page, errors } = await start({ width: 834, height: 1194 }, 'dark');
  await setup(page); await importDemo(page);
  await see(page, '116,400');
  await shot(page, '09-portrait-dark');
  await page.getByRole('tab', { name: /^Airports/ }).click();
  await shot(page, '10-airports-dark');
  await b(page, 'All flights').click();
  await b(page, 'Settings').click();
  await see(page, 'Nothing is sent anywhere');
  await shot(page, '11-settings-dark');
  assert.deepEqual(errors, []);
});

test('Split View width fits without sideways scrolling', async () => {
  const { page } = await start({ width: 375, height: 1194 });
  await setup(page); await importDemo(page);
  await see(page, '116,400');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await shot(page, '12-split');
});

test('a file that is not an OFP changes nothing', async () => {
  const { page } = await start({ width: 1194, height: 834 });
  await setup(page);
  const chooser = page.waitForEvent('filechooser');
  await b(page, 'Choose PDF').click();
  await (await chooser).setFiles({ name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('no') });
  await see(page, /could not be read as a PDF/);
  await b(page, 'All flights').click();
  await see(page, 'Imported flights appear here');
});

test('FCIR/ASAP records the time and the position', async () => {
  const { page, errors } = await start({ width: 1194, height: 834 });
  await page.context().grantPermissions(['geolocation']);
  await setup(page); await importDemo(page);
  await see(page, '116,400');
  const button = page.getByRole('switch', { name: 'FCIR/ASAP' });
  const before = new Date(Math.floor(Date.now() / 1000) * 1000);
  await page.context().setGeolocation({ latitude: 50.205, longitude: -30.7516667, accuracy: 12 });
  await button.click();
  await see(page, /N5012\.3 W03045\.1 \(±12 m, position at \d\d:\d\d:\d\dZ\)/);
  const shown = (await page.getByText(/^Turned on /).innerText()).match(/(\d\d) DEC|(\d\d:\d\d:\d\d)Z/g)!.at(-1)!.slice(0, 8);
  assert.ok([0, 1, 2, 3].some(s => new Date(+before + s * 1000).toISOString().slice(11, 19) === shown), `${shown} is not the time of the tap`);
  await page.getByLabel(/^Describe the events/).scrollIntoViewIfNeeded();
  await shot(page, '13-fcir');

  // In the list it is marked and cannot be deleted while it is on; the record survives closing and turning off.
  await b(page, 'All flights').click();
  await b(page, /^TST4120.*FCIR\/ASAP on/).waitFor();
  const refused = page.waitForEvent('console', m => /Turn off FCIR\/ASAP/.test(m.text()));   // an alert on the iPad
  await b(page, 'Delete TST4120/14').click();
  await refused;
  await b(page, /^TST4120/).click();
  await button.click();
  await see(page, 'FCIR/ASAP record');
  await see(page, /N5012\.3 W03045\.1/);
  assert.deepEqual(errors, []);
});

test('FCIR/ASAP records the time when location is refused', async () => {
  const { page } = await start({ width: 834, height: 1194 });
  await setup(page); await importDemo(page);
  await see(page, '116,400');
  await page.getByRole('switch', { name: 'FCIR/ASAP' }).click();
  await see(page, /^Turned on .*Z$/);
  await see(page, /Location not available: location access is off/);
});

test('an uploaded PDF is shown as the PDF, also when it gives no briefing', async () => {
  const { page, errors } = await start({ width: 1194, height: 834 });
  await setup(page); await importDemo(page);
  await see(page, '116,400');
  await page.getByRole('tab', { name: 'OFP' }).click();
  await page.getByTestId('ofp-pdf').waitFor();
  assert.equal(await page.getByText('CHECK BLOCK FUEL').count(), 0, 'text from the PDF stands where the PDF belongs');
  await b(page, 'All flights').click();

  const chooser = page.waitForEvent('filechooser');
  await b(page, 'Choose PDF').click();
  await (await chooser).setFiles({ name: 'menu.pdf', mimeType: 'application/pdf', buffer: await otherPdf() });
  await see(page, 'PDF without a briefing');
  await see(page, /You can read the PDF here/);
  assert.ok(await page.getByTestId('ofp-pdf').getAttribute('aria-label'), 'the viewer has the file');
  await shot(page, '14-pdf-without-briefing');
  await b(page, 'All flights').click();
  await see(page, 'Import an OFP');
  assert.equal(await page.getByRole('button', { name: /^Delete / }).count(), 1, 'nothing was saved');
  assert.deepEqual(errors, []);
});
