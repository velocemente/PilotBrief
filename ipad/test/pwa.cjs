'use strict';
// Runs the PWA's own index.html in Node, without a browser, and imports a flight the way the PWA does.
// Shortened from relief-pilot test/harness and test/lib/app-path.js. index.html is read, never changed.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const INDEX_HTML = process.env.PB_INDEX_HTML || path.resolve(__dirname, '..', '..', 'index.html');
const FIXED_NOW = Date.UTC(2026, 9, 30, 0, 0, 0);

// A stand-in for any DOM/browser object: every property is another stub,
// calling it returns a stub, and it converts to ''/0.
function makeStub() {
  const target = function () {};
  const handler = {
    get(_t, prop) {
      if (prop === Symbol.toPrimitive) return () => '';
      if (prop === 'then') return undefined;           // never look like a promise
      if (prop === 'length') return 0;
      if (prop === Symbol.iterator) return function* () {};
      if (prop === 'style' || prop === 'classList' || prop === 'dataset') return stub;
      return stub;
    },
    set() { return true; },
    apply() { return stub; },
    construct() { return stub; },
  };
  const stub = new Proxy(target, handler);
  return stub;
}

function makeStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: k => { m.delete(k); },
    clear: () => m.clear(),
    key: i => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
}

function loadApp() {
  const src = fs.readFileSync(INDEX_HTML, 'utf8');
  const main = [...src.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1])
    .find(s => s.includes('function _ofpRulesetParse'));
  if (!main) throw new Error('the app script was not found in index.html');
  const stub = makeStub();
  const doc = new Proxy({
    getElementById: () => stub, querySelector: () => stub, querySelectorAll: () => [], createElement: () => stub, addEventListener: () => {},
  }, { get: (t, p) => (p === 'readyState' ? 'complete' : p in t ? t[p] : stub), set: () => true });
  class FakeDate extends Date {
    constructor(...a) { if (a.length) super(...a); else super(FIXED_NOW); }
    static now() { return FIXED_NOW; }
  }
  const ls = makeStorage();
  const sandbox = {
    console: { log() {}, warn() {}, error() {}, info() {}, debug() {} },
    document: doc,
    navigator: { userAgent: 'node-test', serviceWorker: undefined, clipboard: stub, onLine: true },
    location: { href: 'http://localhost/', origin: 'http://localhost', search: '', hash: '', pathname: '/' },
    localStorage: ls,
    sessionStorage: makeStorage(),
    history: stub,
    Date: FakeDate,
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
    fetch: () => Promise.reject(new Error('network disabled in tests')),
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    getComputedStyle: () => stub,
    addEventListener: () => {}, removeEventListener: () => {},
    alert() {}, confirm: () => false, prompt: () => null,
    performance: { now: () => 0 },
    URL, URLSearchParams, TextEncoder, TextDecoder,
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    Blob: function Blob() {}, File: function File() {}, FileReader: function FileReader() {},
    Image: function Image() {}, Notification: undefined, caches: undefined, indexedDB: undefined,
    IntersectionObserver: function () { return { observe() {}, disconnect() {} }; },
    ResizeObserver: function () { return { observe() {}, disconnect() {} }; },
    MutationObserver: function () { return { observe() {}, disconnect() {} }; },
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  new vm.Script(main, { filename: 'index.html:main-inline-script' }).runInContext(sandbox);
  return { sandbox };
}

// pdf.js 3.11.174's operator numbers (pdfjsLib.OPS): the 8 that paint an image and a few others.
const FAKE_OPS = Object.freeze({
  paintImageXObject: 85, paintImageXObjectRepeat: 88, paintInlineImageXObject: 86, paintInlineImageXObjectGroup: 87,
  paintImageMaskXObject: 83, paintImageMaskXObjectGroup: 84, paintImageMaskXObjectRepeat: 89, paintSolidColorImageMask: 90,
  constructPath: 91, fill: 22, stroke: 20, beginText: 31, showText: 44, endText: 32, save: 10, restore: 11, transform: 12,
});
// A pdf.js document stand-in from the stored items of a package.
function fakePdfjs(pages) {
  const doc = {
    numPages: pages.length,
    getPage: async n => {
      const pg = pages[n - 1];
      return {
        getViewport: () => ({ width: pg.width, height: pg.height }),
        getTextContent: async () => ({ items: pg.items.map(it => ({ str: it.str, transform: [0, 0, 0, 0, it.x, pg.height - it.y], width: it.w, height: it.h, fontName: it.font })) }),
        getOperatorList: async () => ({ fnArray: pg.hasImage === true ? [FAKE_OPS.paintImageXObject] : [FAKE_OPS.fill] }),
        cleanup() {},
      };
    },
  };
  return { GlobalWorkerOptions: {}, OPS: FAKE_OPS, getDocument: () => ({ promise: Promise.resolve(doc) }) };
}

// Reads a top-level variable or expression of the app script.
const peek = (app, expr) => vm.runInContext(expr, app.sandbox);

// processPDF(), then the parseOFP() it schedules.
async function importFixture(fx, dir) {
  const items = JSON.parse(fs.readFileSync(path.join(dir, fx.files.items), 'utf8'));
  const app = loadApp();
  const timers = [];
  app.sandbox.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
  app.sandbox.pdfjsLib = fakePdfjs(items.pages);
  app.sandbox.loadPdfJs = async () => {};
  await app.sandbox.processPDF({ name: path.basename(fx.files.pdf), type: 'application/pdf', arrayBuffer: async () => new ArrayBuffer(8) });
  const parse = timers.filter(t => t.ms === 400);
  if (parse.length !== 1) throw new Error(`${fx.id}: processPDF scheduled ${parse.length} imports, expected 1`);
  parse[0].fn();
  return { app, rawText: peek(app, 'pdfRawText'), airportData: peek(app, 'airportData'), S: peek(app, 'S') };
}

module.exports = { importFixture, peek };
