// Builds core/generated/engine.js: the PWA's own parsers and rules, without its screens.
//
//   node scripts/build-core.mjs [path/to/index.html]     (default: ../index.html)
//
// The seven rule modules are taken whole. From the app script this takes the functions named in ROOTS
// and everything they use, byte for byte; nothing is rewritten. Functions that only draw or save are
// replaced by no-ops (SHELL). If a function that is taken starts to use the screen, storage or the
// network, the build stops, so a change in the PWA can never slip in half-connected.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SOURCE = path.resolve(process.argv[2] || process.env.PB_INDEX_HTML || path.join(HERE, '..', '..', 'index.html'));
const OUT = path.join(HERE, '..', 'core', 'generated', 'engine.js');

// What the iPad app calls.
const ROOTS = [
  'APP_VERSION', 'S', 'airportData', 'pdfRawText', 'pdfPages', '_rawViews', '_ofpTexts', '_ofpPills', '_tl',
  'resetStateForNewFlight', 'parseOFP', '_ofpParse', '_ofpDetectFormat', '_ofpRawViews', '_ofpRemarkTexts', '_ofpAdvisories',
  '_ofpBookmarkPills', 'applyNavlogEtpTimes', '_aptNotamKey', '_ofpShownFindings', '_ofpAlertFindings',
  'getAllAirports', 'evalAirport', 'evalCurfew', 'buildCurfewEntries', '_issueCategory',
  'buildTimelineEventsV2', '_deriveOffZ', 'calcInflightRest', '_crewCountSync', '_natCardTrack',
  'recalcAllETAs', 'recalcAllETAsFromOff', '_tlPlaceEdit', '_tlHM', '_tlBuild', '_tlRestore', '_tlRecover',
  '_aptAlerts', '_aptAlertSnapSafe', '_aptAlertApply',
  '_d57Read', '_D57_MON', '_opsNoteEntries', '_opsNoteBody', '_isAlertRemark', '_SUITABLE_APT_LINE',
];
// Drawing, saving and navigation: the iPad app does these itself.
const SHELL = ['renderNote', 'saveFlight', 'openEdit', 'clearOFPPanel', 'buildAirportCards', 'showToast',
  '_aptAlertSyncTab', '_aptAlertTextsDrop'];
// Browser objects no taken function may use. `document` is allowed only where the function already
// copes with a missing element.
const FORBIDDEN = new Set(['localStorage', 'sessionStorage', 'indexedDB', 'fetch', 'XMLHttpRequest', 'navigator',
  'location', 'history', 'alert', 'confirm', 'prompt', 'caches', 'eval', 'pdfjsLib', '_pdfDb', 'MutationObserver',
  'requestAnimationFrame', 'Notification', 'FileReader', 'Blob', 'File']);
const DOCUMENT_OK = new Set(['resetStateForNewFlight']);

const html = fs.readFileSync(SOURCE, 'utf8');
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
const main = scripts.find(s => s.includes('function _ofpRulesetParse'));
if (!main) fail('the app script (with _ofpRulesetParse) was not found');
const ast = parse(main, { ecmaVersion: 'latest', sourceType: 'script' });

function fail(msg) { console.error(`build-core: ${msg}\n  source: ${SOURCE}`); process.exit(1); }

function* children(n) {
  for (const k of Object.keys(n)) {
    const v = n[k];
    if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type === 'string') yield [k, c]; }
    else if (v && typeof v.type === 'string') yield [k, v];
  }
}
function patternNames(p, out = []) {
  if (!p) return out;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach(q => patternNames(q.value || q.argument, out));
  else if (p.type === 'ArrayPattern') p.elements.forEach(q => patternNames(q, out));
  else if (p.type === 'AssignmentPattern') patternNames(p.left, out);
  else if (p.type === 'RestElement') patternNames(p.argument, out);
  return out;
}
// Every name a node mentions as a value. Shadowed names are included: that can only take too much
// (or stop the build), never too little.
function names(node) {
  const out = new Set();
  (function walk(n) {
    if (n.type === 'Identifier') { out.add(n.name); return; }
    for (const [k, c] of children(n)) {
      if (n.type === 'MemberExpression' && k === 'property' && !n.computed) {
        if (n.object.type === 'Identifier' && n.object.name === 'window') out.add('window.' + c.name);
        continue;
      }
      if ((n.type === 'Property' || n.type === 'MethodDefinition') && k === 'key' && !n.computed && !n.shorthand) continue;
      if (/^(Labeled|Break|Continue)Statement$/.test(n.type) && k === 'label') continue;
      walk(c);
    }
  })(node);
  return out;
}

const decl = new Map();       // name → { index, node }
const windowSetters = [];     // top-level IIFEs that publish window.X
const ruleModules = [];
ast.body.forEach((node, index) => {
  if (node.type === 'FunctionDeclaration') decl.set(node.id.name, { index, node });
  else if (node.type === 'VariableDeclaration') node.declarations.forEach(d => patternNames(d.id).forEach(n => decl.set(n, { index, node })));
  else if (node.type === 'ExpressionStatement') {
    const text = main.slice(node.start, node.end);
    if (/^\(function \(root, factory\)/.test(text)) {
      const m = text.match(/root\.([A-Z]\w+)\s*=/);
      if (!m) fail(`a rule module without a published name at line ${main.slice(0, node.start).split('\n').length}`);
      ruleModules.push({ index, node, name: m[1] });
    } else windowSetters.push({ index, node, sets: [...text.matchAll(/window\.(\w+)\s*=(?!=)/g)].map(m => m[1]) });
  }
});

const RULES = ['AircraftProfile', 'NotamRules', 'NatRules', 'IcaoFpl', 'OfpFlightKeys', 'AdvisoryRules', 'OfpNavBlue'];
for (const r of RULES) if (!ruleModules.some(m => m.name === r)) fail(`rule module ${r} was not found`);
for (const r of [...ROOTS, ...SHELL]) if (!decl.has(r)) fail(`${r} is no longer in the app; update ROOTS / SHELL in this script and check what replaced it`);

const taken = new Set(ruleModules.map(m => m.index));
const queue = [...ROOTS];
const seen = new Set();
const problems = [];
while (queue.length) {
  const name = queue.pop();
  if (seen.has(name) || SHELL.includes(name)) continue;
  seen.add(name);
  let hit = decl.get(name);
  if (!hit && name.startsWith('window.')) {
    const w = windowSetters.find(s => s.sets.includes(name.slice(7)));
    if (w) hit = w;
  }
  if (!hit) {
    continue;
  }
  if (taken.has(hit.index)) continue;
  taken.add(hit.index);
  for (const n of names(hit.node)) {
    if (FORBIDDEN.has(n) || FORBIDDEN.has(n.replace(/^window\./, ''))) problems.push(`${name} uses ${n}`);
    if (n === 'document' && !DOCUMENT_OK.has(name)) problems.push(`${name} uses document`);
    queue.push(n);
  }
}
if (problems.length) fail(`these functions now use the screen, storage or network:\n  ${problems.join('\n  ')}`);

const isLet = n => { const d = decl.get(n); return d.node.type === 'VariableDeclaration' && d.node.kind === 'let'; };
const picked = [...taken].sort((a, b) => a - b).map(i => main.slice(ast.body[i].start, ast.body[i].end));
const exportsText = [...new Set(ROOTS)].map(n => isLet(n)
  ? `get ${n}() { return ${n}; }, set ${n}(v) { ${n} = v; }` : n).join(',\n    ');

const out = `// GENERATED by scripts/build-core.mjs. Do not edit: change the PWA (src/, rules/) and run "npm run core".
/* eslint-disable */
'use strict';
module.exports = function createEngine(shell) {
  const globalThis = {};
  const window = { _flightDateISO: '' };
  const document = { getElementById: () => null };
  let _fcirActive = false, pdfArrayBuffer = null, _pdfDocProxy = null;
${SHELL.map(n => `  const ${n} = (...a) => (shell && shell.${n} ? shell.${n}(...a) : undefined);`).join('\n')}
  // The rule modules publish themselves on globalThis, which here is this engine's own object.
  let ${RULES.join(', ')};
${ruleModules.map(m => `  (function (module, define) {\n${main.slice(m.node.start, m.node.end)}\n  })();\n  ${m.name} = globalThis.${m.name};`).join('\n')}
${picked.filter(t => !/^\(function \(root, factory\)/.test(t)).join('\n')}
  // The app reads the parser's own result once more (published fuel figures the PWA keeps only rounded).
  let lastResult = null;
  const parseUntapped = _ofpParse;
  _ofpParse = (...a) => (lastResult = parseUntapped(...a));
  return {
    window,
    get lastResult() { return lastResult; }, set lastResult(v) { lastResult = v; },
    ${exportsText},
  };
};
`;
const clash = ['_fcirActive', 'pdfArrayBuffer', '_pdfDocProxy'].filter(n => decl.has(n) && taken.has(decl.get(n).index));
const text = clash.length ? out.replace(/ {2}let _fcirActive = false, pdfArrayBuffer = null, _pdfDocProxy = null;\n/,
  () => { const keep = ['_fcirActive = false', 'pdfArrayBuffer = null', '_pdfDocProxy = null'].filter(x => !clash.includes(x.split(' ')[0])); return keep.length ? `  let ${keep.join(', ')};\n` : ''; }) : out;
parse(text, { ecmaVersion: 'latest', sourceType: 'script' });
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, text);
const version = (main.match(/const APP_VERSION = '([^']+)'/) || [])[1];
const functions = [...taken].filter(i => ast.body[i].type === 'FunctionDeclaration').length;
console.log(`core: PWA ${version}, ${ruleModules.length} rule modules, ${functions} functions, ${(text.length / 1024).toFixed(0)} KB`);
