// The private test packages (velocemente/pilotbrief-fixtures). Missing packages fail; they never skip.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
export const appPath = createRequire(import.meta.url)('./pwa.cjs');
export const dir: string = process.env.PB_FIXTURES ?? path.resolve(import.meta.dirname, '..', '..', '..', 'pilotbrief-fixtures');
if (!fs.existsSync(path.join(dir, 'manifest.json'))) throw new Error('test packages not found: set PB_FIXTURES or clone pilotbrief-fixtures beside this repository');
export const fixtures: { id: string; format: string; files: { pdf: string; items: string; text: string } }[] =
  JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')).fixtures;
