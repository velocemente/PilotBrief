import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { checkLicense, type SigningKey } from '../core/license.ts';

const pair = () => {
  const k = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const { x, y } = k.publicKey.export({ format: 'jwk' }) as { x: string; y: string };
  return { priv: k.privateKey, pub: Buffer.concat([Buffer.from([4]), Buffer.from(x, 'base64url'), Buffer.from(y, 'base64url')]).toString('base64url') };
};
const ours = pair(), other = pair();
const keys: SigningKey[] = [{ id: 'beta', channels: ['beta'], publicKey: ours.pub }];
const good = { v: 1, id: '1', holder: 'Zoë Test', operator: 'atlas', plan: 'individual', issued: '2026-01-01', expires: '2026-06-30' };
const issue = (payload: unknown, priv = ours.priv) => {
  const body = `PB1.${Buffer.from(JSON.stringify(payload)).toString('base64url')}`;
  return `${body}.${crypto.sign('sha256', Buffer.from(body), { key: priv, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
};
const refused = (token: string, channel: 'beta' | 'store' = 'beta') => assert.equal(checkLicense(token, channel, '2026-02-01', keys).status, 'refused');

test('a signed key is accepted, also when mail wrapped it', () => {
  for (let i = 0; i < 20; i++) {   // both signature forms (high and low s)
    const t = issue({ ...good, id: String(i) });
    const r = checkLicense(` ${t.slice(0, 40)}\n${t.slice(40)} `, 'beta', '2026-02-01', keys);
    assert.ok(r.status === 'valid' && r.license.holder === 'Zoë Test');
  }
});
test('a license is good through its last day, then expired', () => {
  assert.equal(checkLicense(issue(good), 'beta', '2026-06-30', keys).status, 'valid');
  assert.equal(checkLicense(issue(good), 'beta', '2026-07-01', keys).status, 'expired');
  const { expires: _e, ...forever } = good;
  assert.equal(checkLicense(issue(forever), 'beta', '2099-01-01', keys).status, 'valid');
});
test('anything not signed by us is refused', () => {
  refused(''); refused('hello'); refused('PB1.a.b'); refused(issue(good, other.priv));
  const [h, , s] = issue(good).split('.');
  refused(`${h}.${Buffer.from(JSON.stringify({ ...good, expires: '2099-01-01' })).toString('base64url')}.${s}`);
  refused(issue(good).slice(0, -3)); refused(issue({ ...good, plan: 'free' })); refused(issue({ ...good, expires: 'soon' }));
});
test('a beta key does not unlock the App Store version', () => refused(issue(good), 'store'));
