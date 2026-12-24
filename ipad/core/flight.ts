// One open flight: the PWA's parsers and rules (the generated engine) plus the crew's number entries.
import createEngine from './generated/engine.js';
import { airportCard, type AirportCard } from './airports.ts';
import { computeLoadSheet, withEntry, type Entries, type LoadSheet, type NumberKey, type Published } from './loadsheet.ts';
import { parseTime, readPublished } from './numbers.ts';
import { operatorById, OPERATORS, type Operator } from './operators.ts';
import { reportText, type Place, type SafetyEvent } from './safety.ts';
import type { AirportText, Engine, FlightState, NatCard, OfpText, Pill, RawViews, RemarkTexts, RestPlan, Timeline, TimelineEvent } from './types.ts';

export const SAVE_VERSION = 1;

export interface SavedFlight {
  version: number;
  operatorId: string;
  state: Omit<FlightState, 'rawOFP'>;
  airports: Record<string, AirportText>;
  timeline: Timeline;
  dateISO: string;
  published: Published;
  publishedTimes: { outZ: string; etaDest: string };
  entries: Entries;
  raw: RawViews | null;
  texts: RemarkTexts | null;
  pills: Pill[];
  safetyEvents: SafetyEvent[];
}

export type TimeField = 'outZ' | 'offZ' | 'etaDest' | 'tocZOverride';
export type TextField = 'preAtisLetter' | 'preAtisNotes' | 'preParkingNotes' | 'descAtisLetter' | 'descAtisNotes' | 'descParkingNotes'
  | 'enrouteScratch' | 'userNotes' | 'fcirNarrative' | 'stabTrim' | 'oeiVal' | 'oeiSelectedRwy' | 'descentAirport';
type Result = { ok: true } | { ok: false; reason: string };

export class ImportError extends Error {}

export class Flight {
  readonly engine: Engine;
  readonly operator: Operator;
  published!: Published;
  publishedTimes!: { outZ: string; etaDest: string };
  entries: Entries = {};
  pills: Pill[] = [];
  safetyEvents: SafetyEvent[] = [];
  private cards: AirportCard[] | null = null;

  private constructor(operator: Operator) {
    this.engine = createEngine();
    this.operator = operator;
  }

  get S(): FlightState { return this.engine.S; }

  // ── Import ────────────────────────────────────────────────────────────────
  static import(text: OfpText, operator: Operator): Flight {
    const f = new Flight(operator);
    const e = f.engine;
    let format: string;
    try { format = e._ofpDetectFormat(text.fullText); } catch (err) { throw new ImportError((err as Error).message); }
    if (!operator.formats.includes(format as Operator['formats'][number])) {
      throw new ImportError(`This flight plan format is not set up for ${operator.name}.`);
    }
    e.resetStateForNewFlight();
    e.pdfRawText = text.fullText;
    e.pdfPages = text.pages.length ? text.pages : null;
    if (e.parseOFP() !== true) throw new ImportError('This file could not be read as a flight plan.');
    // The parser accepts any text. Without a flight, a route and a block fuel this is not an OFP.
    if (!e.S.fltNum || !e.S.origIcao || !e.S.destIcao) {
      throw new ImportError('No flight number and route were found. Check that this is the OFP package.');
    }

    const r = e.lastResult ?? {};
    f.published = {
      block: readPublished(r.blockFuelRaw), min: readPublished(r.minfFuelRaw), remf: readPublished(r.destRemf),
      alt1: readPublished(r.alt1Fuel), fres: readPublished(r.fresFuelRaw), taxi: readPublished(r.taxiFuelRaw),
      zfw: readPublished(r.zfwActual), togw: readPublished(r.togwActual), ldgw: readPublished(r.ldgwActual),
      zfwLimit: readPublished(r.zfwLimit), togwLimit: readPublished(r.togwLimit), ldgwLimit: readPublished(r.ldgwLimit),
      zfwIncrFactor: typeof r.zfwIncrFactor === 'number' ? r.zfwIncrFactor : null,
    };
    f.publishedTimes = { outZ: e.S.outZ, etaDest: e.S.etaDest };
    e.S.crewRestBuffer = operator.restBufferMins;
    // The enroute timeline reads the ETP times from the OFP text, which is not kept: read them now.
    e.S.etpPoints = e.applyNavlogEtpTimes(e.S.etpPoints, text.fullText);
    f.pills = e._ofpPills ?? [];
    f.dropText();
    return f;
  }

  // The OFP text holds the crew list; only the PDF itself is kept.
  private dropText() {
    const e = this.engine;
    e.S.rawOFP = ''; e.pdfRawText = ''; e.pdfPages = null; e.lastResult = null;
  }

  // ── Save and open ─────────────────────────────────────────────────────────
  save(): SavedFlight {
    const { rawOFP: _dropped, ...state } = this.S;
    return JSON.parse(JSON.stringify({
      version: SAVE_VERSION, operatorId: this.operator.id, state, airports: this.engine.airportData, timeline: this.engine._tl,
      dateISO: this.engine.window._flightDateISO, published: this.published, publishedTimes: this.publishedTimes,
      entries: this.entries, raw: this.engine._rawViews, texts: this.engine._ofpTexts, pills: this.pills,
      safetyEvents: this.safetyEvents,
    }));
  }

  static open(saved: SavedFlight): Flight {
    if (saved.version > SAVE_VERSION) throw new Error('This flight was saved by a newer version of PilotBrief. Update the app to open it.');
    const f = new Flight(operatorById(saved.operatorId) ?? OPERATORS[0]);
    const e = f.engine;
    const copy: SavedFlight = JSON.parse(JSON.stringify(saved));
    e.resetStateForNewFlight();
    Object.assign(e.S, copy.state, { rawOFP: '' });
    e.airportData = copy.airports;
    e.window._flightDateISO = copy.dateISO;
    e._rawViews = copy.raw; e._ofpTexts = copy.texts;
    if (!e._tlRestore(copy.timeline)) e._tlRecover();
    f.published = copy.published; f.publishedTimes = copy.publishedTimes; f.entries = copy.entries; f.pills = copy.pills;
    f.safetyEvents = copy.safetyEvents ?? [];
    return f;
  }

  // ── Fuel and weights ──────────────────────────────────────────────────────
  get unit(): string { return this.S.weightUnit || 'KGS'; }
  private get bands() { return this.operator.marginBands[/^LB/i.test(this.unit) ? 'LBS' : 'KGS']; }
  loadSheet(): LoadSheet { return computeLoadSheet(this.published, this.entries, this.bands); }
  // What the sheet would read with this entry, before the crew accepts it.
  previewNumber(key: NumberKey, value: number | null): LoadSheet {
    return computeLoadSheet(this.published, withEntry(this.published, this.entries, key, value, '', this.bands), this.bands);
  }
  setNumber(key: NumberKey, value: number | null, at = new Date().toISOString()) {
    this.entries = withEntry(this.published, this.entries, key, value, at, this.bands);
  }

  // ── Times (UTC) ───────────────────────────────────────────────────────────
  setTime(field: TimeField, text: string): Result {
    const e = this.engine;
    if (field === 'tocZOverride' && !text.trim()) { e.S.tocZOverride = null; return { ok: true }; }
    const t = parseTime(text);
    if (!t.ok) return t;
    if (field === 'tocZOverride') { e.S.tocZOverride = t.value; return { ok: true }; }
    const before = field === 'etaDest' ? null : e._aptAlertSnapSafe();
    e.S[field] = t.value;
    e._tlPlaceEdit(field, t.value);
    if (field === 'outZ') e.recalcAllETAs();
    if (field === 'offZ') e.recalcAllETAsFromOff(t.value);
    if (before) e._aptAlertApply(before, e._aptAlertSnapSafe());
    this.cards = null;
    return { ok: true };
  }

  // DD MM YYYY, when the OFP has no readable date.
  setDate(text: string): Result {
    const e = this.engine;
    const iso = e._d57Read(text);
    if (!iso) return { ok: false, reason: 'Enter the UTC date as DD MM YYYY.' };
    e.S.date = `${iso.slice(8, 10)} ${e._D57_MON[Number(iso.slice(5, 7)) - 1]} ${iso.slice(2, 4)}`;
    e.S.dateEnteredByCrew = true;
    e.window._flightDateISO = iso;
    e._tlBuild();
    this.cards = null;
    return { ok: true };
  }
  get dateISO() { return this.engine.window._flightDateISO; }

  setText(field: TextField, value: string) { this.S[field] = value; }

  // ── Safety report (FCIR/ASAP) ─────────────────────────────────────────────
  // Every time it is turned on is recorded. Turning it off keeps the record.
  startSafetyReport(at: string) {
    if (this.S.fcirAsap) return;
    this.S.fcirAsap = true;
    this.safetyEvents = [...this.safetyEvents, { at, place: { status: 'waiting' } }];
  }
  stopSafetyReport() { this.S.fcirAsap = false; }
  setSafetyPlace(at: string, place: Place) {
    this.safetyEvents = this.safetyEvents.map(e => (e.at === at ? { ...e, place } : e));
  }
  // The app was closed while it waited for a position: that position will not come any more.
  endWaiting(stillWaiting: ReadonlySet<string>) {
    this.safetyEvents = this.safetyEvents.map(e => (e.place.status === 'waiting' && !stillWaiting.has(e.at) ? { ...e, place: { status: 'none' } } : e));
  }
  safetyText(): string { return reportText(this.operator.safetyReport, this.safetyEvents, this.S.fcirNarrative ?? ''); }

  // ── Airports ──────────────────────────────────────────────────────────────
  airports(): AirportCard[] {
    return (this.cards ??= this.engine.getAllAirports().map(a => airportCard(this.engine, a)));
  }
  curfews() { return this.engine.buildCurfewEntries(); }
  setAirportText(icao: string, field: 'notams' | 'weather', value: string) {
    const d = (this.engine.airportData[icao] ??= {});
    d[field] = value;
    // The printed RAW block no longer matches what is evaluated.
    const raw = this.engine._rawViews?.apt[icao];
    if (raw) raw[field] = '';
    this.cards = null;
  }
  seenAlert(icao: string) { this.engine._aptAlerts.delete(icao); this.cards = null; }

  // ── Enroute ───────────────────────────────────────────────────────────────
  off() { return this.engine._deriveOffZ(); }
  timeline(): (TimelineEvent & { time: string })[] {
    const off = this.off();
    if (!off || off.hhmm.length !== 4) return [];
    const base = Number(off.hhmm.slice(0, 2)) * 60 + Number(off.hhmm.slice(2));
    const S = this.S;
    return this.engine.buildTimelineEventsV2(S, S.navLog ?? [], true, S.destEtaOffsetMins || S.tripMinutes || 0, '').map(ev => {
      const t = (((base + ev.elapsed) % 1440) + 1440) % 1440;
      return { ...ev, time: `${String(Math.floor(t / 60)).padStart(2, '0')}${String(t % 60).padStart(2, '0')}` };
    });
  }
  natCard(): NatCard | null { return this.S.natTrack ? this.engine._natCardTrack() : null; }

  // ── Crew rest ─────────────────────────────────────────────────────────────
  rest(): RestPlan | null { return this.engine.calcInflightRest(); }
  toggleCrew(index: number): Result {
    const list = this.S.crewMembers;
    const c = list[index];
    if (!c) return { ok: true };
    const active = list.filter(m => m.role !== 'JS' && m.role !== 'DH' && m.active !== false).length;
    if (c.active !== false && active <= 3) return { ok: false, reason: 'Crew rest needs at least 3 operating crew.' };
    c.active = c.active === false;
    this.S.crewVerified = false;
    this.engine._crewCountSync();
    return { ok: true };
  }
  addCrew(role: 'CA' | 'FO') {
    this.S.crewMembers.push({ role, active: true, displayName: '', manual: true });
    this.S.crewVerified = false;
    this.engine._crewCountSync();
  }
  removeCrew(index: number) {
    if (!this.S.crewMembers[index]?.manual) return;
    this.S.crewMembers.splice(index, 1);
    this.S.crewVerified = false;
    this.engine._crewCountSync();
  }
  setRest(change: { buffer?: number; gap?: number }) {
    if (change.buffer !== undefined && change.buffer >= 0 && change.buffer <= 180) this.S.crewRestBuffer = change.buffer;
    if (change.gap !== undefined && change.gap >= 0 && change.gap <= 20) this.S.restGapMins = change.gap;
  }

  // ── Alerts and remarks ────────────────────────────────────────────────────
  alerts(): string[] { return this.engine._ofpShownFindings(this.engine._ofpAlertFindings()).map(f => f.message); }
  get raw(): RawViews | null { return this.engine._rawViews; }
  get remarkTexts(): RemarkTexts | null { return this.engine._ofpTexts; }
}
