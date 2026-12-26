// The iPad core against the PWA itself, on every test package: the flight, the airports, the enroute
// timeline and crew rest must be identical. The PWA side is its real import path (test/lib/app-path.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { isNode, type NotamNode, type NotamRow } from '../../core/airports.ts';
import { Flight } from '../../core/flight.ts';
import { OPERATORS } from '../../core/operators.ts';
import { catLines, ddgItems, landingDdg, permitText } from '../../core/notes.ts';
import { richText, plainText } from '../../core/richtext.ts';
import { appPath, dir, fixtures } from '../fixtures.ts';

const plain = (v: unknown) => JSON.parse(JSON.stringify(v, (_k, x) => (Object.prototype.toString.call(x) === '[object Map]' ? [...(x as Map<unknown, unknown>).entries()] : x)));
// A difference is reported by field name only: the packages hold crew data and the log is public.
function same(actual: unknown, expected: unknown, what: string) {
  const a = plain(actual ?? null), b = plain(expected ?? null);
  try { assert.deepStrictEqual(a, b); } catch {
    const keys = a && b && typeof a === 'object' && typeof b === 'object'
      ? [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])) : [];
    assert.fail(`${what} differs${keys.length ? `: ${keys.join(', ')}` : ''}`);
  }
}
const labels = (nodes: (NotamNode | NotamRow)[]): string[] => nodes.flatMap(n => (isNode(n)
  ? [n.label, ...n.rows.map(r => r.label), ...labels(n.groups)].filter(Boolean) : [n.label]));

for (const fx of fixtures) {
  test(`${fx.id}`, async () => {
    const pwa = await appPath.importFixture(fx, dir);
    const peek = (expr: string) => appPath.peek(pwa.app, expr);
    const flight = Flight.import({ fullText: pwa.rawText, pages: peek('pdfPages') }, OPERATORS[0]);

    const { rawOFP: _a, etpPoints: _b, ...S } = flight.S;
    const { rawOFP: _c, etpPoints: _d, ...P } = pwa.S;
    same(S, P, 'flight state');
    same(flight.S.etpPoints, peek('applyNavlogEtpTimes(S.etpPoints, S.rawOFP)'), 'ETP points');
    same(flight.engine.airportData, pwa.airportData, 'airport texts');
    same(flight.engine._tl, peek('_tl'), 'dated times');
    same(flight.raw, peek('_rawViews'), 'RAW views');
    same(flight.remarkTexts, peek('_ofpTexts'), 'remark texts');

    const evalAll = 'getAllAirports().map(a => { const d = airportData[a.icao] || {}; return evalAirport(a.icao, a.eta, d.notams, d.weather, a.wxWindow, a.role, S.acftType); })';
    const pwaEval = peek(evalAll);
    const e = flight.engine;
    same(e.getAllAirports().map(a => { const d = e.airportData[a.icao] ?? {}; return e.evalAirport(a.icao, a.eta, d.notams, d.weather, a.wxWindow, a.role, e.S.acftType); }), pwaEval, 'airport evaluation');
    same(e.getAllAirports().map(a => e.evalCurfew(a.icao, a.eta, a.role)), peek('getAllAirports().map(a => evalCurfew(a.icao, a.eta, a.role))'), 'curfew');
    same(flight.rest(), peek('calcInflightRest()'), 'crew rest');
    same(flight.timeline().map(({ time: _t, ...x }) => x),
      peek('buildTimelineEventsV2(S, S.navLog || [], (_deriveOffZ() || { hhmm: "" }).hhmm.length === 4, S.destEtaOffsetMins || S.tripMinutes || 0, S.rawOFP || "")'), 'enroute timeline');

    // The NOTAM groups and remark rows are drawn natively: same labels, same order as the PWA's cards.
    const tag = /class="notam-(?:group|item)-label"[^>]*>([\s\S]*?)<\/span>/g;
    const read = (html: string) => [...html.matchAll(tag)].map(m => plainText(m[1]).replace(/\s+/g, ' ').trim());
    const cards = flight.airports();
    const htmlIssues: string[] = peek(`${evalAll}.map(s => renderAptIssues(s, null))`);
    const htmlRemarks: string[] = peek('getAllAirports().map(a => renderAptOpsNotes(a.icao))');
    cards.forEach((c, i) => {
      same(labels(c.notams).map(l => l.replace(/\s+/g, ' ').trim()), read(htmlIssues[i]), `NOTAM rows of airport ${i + 1}`);
      const remarks = read(htmlRemarks[i]);
      same(c.remarks.map(r => r.text.replace(/\s+/g, ' ').trim()), remarks.slice(1), `remark rows of airport ${i + 1}`);
      const dots = [...htmlRemarks[i].matchAll(/<div class="notam-item-hdr">(?:\s*<span class="notam-dot (\w)">)?/g)].map(m => (m[1] === 'y' ? 'yellow' : m[1] === 'b' ? 'blue' : null));
      same(c.remarks.map(r => r.dot), dots, `remark marks of airport ${i + 1}`);
      c.weather.forEach(w => assert.ok(!/[<>]|&\w+;/.test(richText(w.text).map(p => p.text).join('')), 'weather row still holds markup'));
    });

    // Lists of the briefing: every line the app shows is on the PWA's screen, and as many of them.
    const words = (html: string) => plainText(html.replace(/<br>/g, '\n')).replace(/\s+/g, ' ');
    const count = (html: string, cls: string) => html.split(`class="${cls}"`).length - 1;
    const notesHtml: string = peek('renderNotesSection()');
    const has = (html: string, t: string, what: string) => assert.ok(words(html).includes(t.replace(/\s+/g, ' ').trim()), `${what} is not on the PWA's screen`);
    const S2 = flight.S;
    assert.equal(ddgItems(S2).length, count(notesHtml, 'ddg-item-row'));
    ddgItems(S2).forEach(i => { has(notesHtml, i.code, 'a DDG code'); has(notesHtml, i.desc, 'a DDG text'); });
    assert.equal(permitText(S2) !== '', words(notesHtml).includes('OVERFLIGHTS'), 'permits');
    has(notesHtml, permitText(S2), 'the permit text');
    same(S2.crewMembers.map(m => m.displayName), S2.crewMembers.map(() => ''), 'crew names');
    const descent: string = peek('renderDescentPhase()');
    assert.equal(landingDdg(S2).length, count(descent, 'ddg-item-row'));
    for (const a of flight.airports().filter(x => x.role !== 'ORIG')) {
      const html: string = peek(`(S.descentAirport = '${a.icao}', renderDescentAirportSummary())`);
      const lines = catLines(S2, a.icao);
      assert.equal(lines.length, html.split('align-items:baseline').length - 1, 'CAT II/III lines');
      lines.forEach(l => { has(html, l.label, 'a CAT label'); has(html, l.text, 'a CAT text'); });
      assert.ok(html.includes(`apt-dot ${a.overall}`), 'airport summary level');
      same(a.badges.map(b => b.label), [...html.matchAll(/font-weight:600;font-size:13px">(\w+)</g)].map(m => m[1]), 'airport badges');
    }
    peek("S.descentAirport = ''");

    // The PWA's own entry box: openEdit's field, the typed text, Done.
    const page = pwa.app.sandbox.document;
    const enter = (field: string, value: string) => {
      pwa.app.sandbox.document = new Proxy({}, { get: (_t, p) => (p === 'getElementById'
        ? (id: string) => (id === 'editInput' ? { value } : page.getElementById(id)) : page[p]) });
      peek(`_editField = '${field}'; confirmEdit()`);
      assert.equal(peek(`S.${field}`), value, 'the PWA took the entry');
    };
    // A changed OUT and an entered OFF move every time and evaluation the same way.
    if (pwa.S.outZ) {
      for (const [field, value] of [['outZ', '2345'], ['offZ', '0110']] as const) {
        assert.deepEqual(flight.setTime(field, value), { ok: true });
        enter(field, value);
        same(e._tl, peek('_tl'), `dated times after ${field}`);
        same(flight.S.altData, peek('S.altData'), `alternates after ${field}`);
        same(flight.S.etaDest, peek('S.etaDest'), `arrival after ${field}`);
        same(flight.airports().map(c => c.color), peek(`${evalAll}.map(s => s.color)`), `airport levels after ${field}`);
      }
    }

    // Saved and opened again: nothing changes.
    const again = Flight.open(JSON.parse(JSON.stringify(flight.save())));
    same(again.save(), flight.save(), 'saved flight');
    same(again.airports().map(c => c.color), flight.airports().map(c => c.color), 'airport levels after opening');
    assert.ok(!JSON.stringify(flight.save()).includes('"rawOFP":"') , 'the OFP text is not saved');
  });
}
