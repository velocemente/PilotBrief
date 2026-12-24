// Creates the signing key once, then issues license keys.
//
//   node scripts/license.mjs init  --key <private.pem> --id beta-1 --channels beta
//   node scripts/license.mjs issue --key <private.pem> --holder "Name" [--operator atlas] [--plan individual] [--expires YYYY-MM-DD]
//
// The private key must stay outside this (public) repository: the script refuses a path inside it. Only
// the public half goes into core/license-keys.json, which the app ships with.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const KEYS = path.join(REPO, 'ipad', 'core', 'license-keys.json');
const [cmd, ...rest] = process.argv.slice(2);
const opt = {};
for (let i = 0; i < rest.length; i += 2) opt[rest[i].replace(/^--/, '')] = rest[i + 1];
const stop = msg => { console.error(`license: ${msg}`); process.exit(1); };
if (!['init', 'issue'].includes(cmd) || !opt.key) stop('usage: init | issue, with --key <private.pem>');
const file = path.resolve(opt.key);
if (!path.relative(REPO, file).startsWith('..')) stop('keep the private key outside the repository');

if (cmd === 'init') {
  if (!opt.id) stop('--id is missing');
  const channels = (opt.channels || 'beta').split(',');
  if (channels.some(c => !['beta', 'store'].includes(c))) stop('--channels takes beta and/or store');
  const list = JSON.parse(fs.readFileSync(KEYS, 'utf8'));
  if (list.keys.some(k => k.id === opt.id)) stop(`${opt.id} already exists`);
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  fs.writeFileSync(file, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600, flag: 'wx' });
  const { x, y } = publicKey.export({ format: 'jwk' });
  const point = Buffer.concat([Buffer.from([4]), Buffer.from(x, 'base64url'), Buffer.from(y, 'base64url')]);
  list.keys.push({ id: opt.id, channels, publicKey: point.toString('base64url') });
  fs.writeFileSync(KEYS, JSON.stringify(list, null, 2) + '\n');
  console.log(`Private key written to ${file}. Its public half is in core/license-keys.json.`);
} else {
  const plan = opt.plan || 'individual';
  if (!opt.holder) stop('--holder is missing');
  if (!['individual', 'operator'].includes(plan)) stop('--plan is individual or operator');
  if (opt.expires && !/^\d{4}-\d{2}-\d{2}$/.test(opt.expires)) stop('--expires is YYYY-MM-DD');
  const payload = { v: 1, id: crypto.randomBytes(4).toString('hex'), holder: opt.holder, operator: opt.operator || 'atlas', plan,
    issued: new Date().toISOString().slice(0, 10), ...(opt.expires ? { expires: opt.expires } : {}) };
  const body = `PB1.${Buffer.from(JSON.stringify(payload)).toString('base64url')}`;
  const sig = crypto.sign('sha256', Buffer.from(body), { key: fs.readFileSync(file), dsaEncoding: 'ieee-p1363' });
  console.log(`${body}.${sig.toString('base64url')}`);
}
