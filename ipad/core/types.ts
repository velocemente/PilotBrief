// Types around the generated engine. Only what the iPad app reads is described.

export type Level = 'red' | 'yellow' | 'green' | 'unknown';

export interface PdfItem { str: string; x: number; y: number; w: number; h: number; font: string }
export interface PdfPage { n: number; width: number; height: number; items: PdfItem[]; hasImage?: true }
export interface OfpText { fullText: string; pages: PdfPage[] }

export interface AltAirport {
  icao: string; role: string; ofpEta: string | null; ofpOffsetMins: number | null; currentEta: string | null;
  wxWindow?: string | null; etpName?: string | null;
}
export interface OeiRunway { rwy: string; efp: string; special: boolean; proc: string; coChart: boolean; coChartNote: string }
export interface DdgItem { code: string; desc: string; tlr: '' | 'takeoff' | 'landing' | 'both'; type?: string; notes?: { text: string }[] }
export interface CrewChip { role: string; active: boolean; displayName: string; isSen?: boolean; manual?: boolean }
export interface Permit { type: string; country: string; reference: string; route: string; restriction: string; adc: string; missing: boolean }
export interface CatEntry { cat: string; rwys: string }
export interface NavLogPoint { wpt: string; elapsedMins: number }

// The PWA's state object S. Fields the app does not name stay reachable, as unknown.
export interface FlightState {
  [key: string]: unknown;
  fltNum: string; date: string; dateEnteredByCrew: boolean;
  outZ: string; offZ: string; etaDest: string;
  origIcao: string; destIcao: string; altData: AltAirport[];
  acftType: string; weightUnit: string;
  verbalCallsign: string; isHeavy: boolean;
  blockFuelRaw: number; minfFuelRaw: number; destRemfRaw: number; taxiFuelRaw: number;
  ballastFuel: number | null; alt1Fuel: string; addlFfAdj: string | null; zfwIncrFactor: number | null;
  zfwActual: number; zfwLimit: number; togwActual: number; togwLimit: number; ldgwActual: number; ldgwLimit: number;
  hasVzfwCkLimit: boolean;
  slotTime: string | null; hasPerishables: boolean;
  dotExemption: { number: string; restrictions: string; altRequired: boolean } | null;
  etopsSpec: string; etopsEntry: string; etopsExit: string;
  etpPoints: { name: string; lat: string; lon: string; elapsedMins?: number | null }[];
  oeiData: OeiRunway[]; oeiSelectedRwy: string; oeiVal: string; stabTrim: string;
  ddgItems: DdgItem[]; melItems: string;
  overflightPerms: string; permits?: Permit[];
  altRoutes: { title: string; route: string; mora: string }[];
  catIiIiiApproaches: Record<string, CatEntry[]> | null;
  catIiIiiRestrictions?: { airport: string | null; category: string; text: string }[];
  ofpRemarks?: { category: string; text: string }[]; securityMessages?: string[]; ofpRemarksOpen?: boolean;
  dispatchContact: { category: string } | null;
  ofpFormat?: 'flightkeys'; ofpRevision?: string;
  navLog?: NavLogPoint[]; enrouteNotams?: Record<string, string> | null;
  destEtaOffsetMins: number | null; tripMinutes: number | null; taxiMins: number | null; tocOffsetMins: number | null;
  porMinf: string; rawOFP: string;
  crewMembers: CrewChip[]; crewVerified: boolean; tocZOverride: string | null; crewRestBuffer: number; restGapMins: number;
  restSchedView: 'halves' | 'quarters';
  descentAirport: string;
  preAtisLetter: string; preAtisNotes: string; preParkingNotes: string;
  descAtisLetter: string; descAtisNotes: string; descParkingNotes: string;
  enrouteScratch: string; userNotes: string; fcirAsap: boolean; fcirNarrative: string;
}

export interface AirportText {
  notams?: string; weather?: string; curfew?: string;
  opsNotes?: { body: string } | null;
  remarks?: { text: string; subHeading: string }[];
  remarksWeather?: { source: string; type: string; text: string }[];
  ewinsWeather?: string;
}
export interface AirportRef { icao: string; role: string; eta: string | null; depTime?: string; wxWindow?: string | null }
export interface NotamItem { level: Level; text: string; label?: string; rowLabel?: string; notamRaw?: string }
export interface NotamGroup { rwy: string | null; groupType: 'runway' | 'taxiway' | 'general'; items: NotamItem[] }
export interface AirportEval {
  color: Level; issues: { level: Level; text: string }[]; wxIssues: { level: Level; text: string }[];
  rwyGroups: Map<string, NotamGroup>; sidIssues: NotamItem[]; starIssues: NotamItem[]; isEwins: boolean;
}
export interface CurfewEval { color: Level | 'none'; delta?: number | null; detail: string }
export interface Timeline { outMs: number | null; offMs: number | null; etaDestMs: number | null; alt: Record<string, number> }
export interface TimelineEvent {
  type: 'preEtops' | 'etopsEntry' | 'etopsExit' | 'prePor' | 'rda' | 'por' | 'coRpt' | 'etp';
  elapsed: number; wpt?: string | null; rptHours?: number | null; label?: string; coord?: string;
}
export interface RestBlock { label: string; startZ: string; endZ: string; durationMins: number }
export interface RestPlan {
  tocZ: string; restEndZ: string; totalMins: number; operatingCount: number; tocBasis: 'manual' | 'off' | 'out';
  blocks3: RestBlock[] | null; blocksH: RestBlock[] | null; blocksQ: RestBlock[] | null;
}
export interface NatTrackLine { id: string; waypoints: string[]; fl: string; mach: string; valid: string; assigned: boolean }
export interface NatCard {
  trackType: string; tmi: string | null; flightDir: string | null; assignedId: string | null; assignedDir?: string | null;
  blocks: { dir: 'EAST' | 'WEST'; tracks: NatTrackLine[] }[];
  eastComments: string; westComments: string; published?: number; unreadableDirs?: string[];
  dirTmi?: Record<string, string>; dirWarn?: Record<string, string[]>; dirOrder?: string | null;
}
export interface RawViews {
  apt: Record<string, { notams: string; weather: string }>;
  fir: { code: string; name: string; raw: string; company: string[] }[];
  haz: { code: string; name: string; text: string; at: number }[];
}
export interface RemarkTexts { dispatch: string | null; dispatchCategory: string | null; raim: string[] }
export interface Pill { label: string; pageNum: number }

export interface Engine {
  APP_VERSION: string;
  window: { _flightDateISO: string };
  S: FlightState;
  airportData: Record<string, AirportText>;
  pdfRawText: string; pdfPages: PdfPage[] | null;
  lastResult: Record<string, any> | null;
  _tl: Timeline; _rawViews: RawViews | null; _ofpTexts: RemarkTexts | null; _ofpPills: Pill[] | null;
  _aptAlerts: Set<string>;
  resetStateForNewFlight(): void;
  parseOFP(): boolean | undefined;
  _ofpDetectFormat(text: string): 'flightkeys' | 'navblue';
  applyNavlogEtpTimes(points: FlightState['etpPoints'], text: string): FlightState['etpPoints'];
  _ofpShownFindings(list: unknown): { level: string; message: string }[];
  _ofpAlertFindings(): unknown[];
  getAllAirports(): AirportRef[];
  evalAirport(icao: string, eta: string | null, notams?: string, weather?: string, wxWindow?: string | null, role?: string, acftType?: string): AirportEval;
  evalCurfew(icao: string, eta: string | null, role?: string | null): CurfewEval;
  buildCurfewEntries(): { icao: string; hours: string; color: Level; detail?: string }[];
  _issueCategory(issue: { level: Level; text: string }): 'WX' | 'NOTAM' | 'CURFEW' | null;
  buildTimelineEventsV2(S: FlightState, navLog: NavLogPoint[], hasOff: boolean, ete: number, text: string): TimelineEvent[];
  _deriveOffZ(): { hhmm: string; source: 'manual' | 'computed' | 'out' } | null;
  calcInflightRest(): RestPlan | null;
  _crewCountSync(): void;
  _natCardTrack(): NatCard | null;
  recalcAllETAs(): void; recalcAllETAsFromOff(offZ: string): void;
  _tlPlaceEdit(field: string, hhmm: string): void; _tlHM(hhmm: string): number | null;
  _tlBuild(): void; _tlRestore(saved: unknown): boolean; _tlRecover(): void;
  _aptAlertSnapSafe(): unknown; _aptAlertApply(before: unknown, after: unknown): void;
  _d57Read(text: string): string | null; _D57_MON: string[];
  _opsNoteEntries(icao: string, body: string): { kind: 'etops' | 'dash' | 'plain'; parts?: string[] }[];
  _opsNoteBody(icao: string, body: string): string;
  _isAlertRemark(text: string): boolean;
  _SUITABLE_APT_LINE: string;
}
