// What the whole app shares: settings, license, the list of flights, the open flight and importing.
import * as Linking from 'expo-linking';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState as Phase } from 'react-native';
import { Flight, ImportError } from '../core/flight';
import { checkLicense, type LicenseCheck } from '../core/license';
import { operatorById, OPERATORS, type Operator } from '../core/operators';
import type { OfpText } from '../core/types';
import { locate } from './location';
import { PdfReader } from './PdfReader';
import type { ReaderJob } from './readerProtocol';
import { storage } from './storage';
import type { FlightRow, Settings } from './storage.types';

export interface OpenFlight { row: FlightRow; flight: Flight }
interface App {
  settings: Settings | null;
  saveSettings(s: Settings): void;
  operator: Operator;
  license: LicenseCheck | null;             // null: no key entered
  canImport: boolean;                       // saved flights always open, whatever the license says
  enterLicense(key: string): Promise<LicenseCheck>;
  removeLicense(): Promise<void>;
  flights: FlightRow[];
  open: OpenFlight | null;
  openFlight(id: string): void;
  closeFlight(): void;
  removeFlight(id: string): void;
  importPdf(uri: string): Promise<void>;
  importText(text: string): Promise<void>;
  importing: boolean;
  unreadPdf: { uri: string; reason: string } | null;   // a PDF that gave no briefing, still shown as it is
  closeUnreadPdf(): void;
  problem: string | null;
  clearProblem(): void;
  startSafetyReport(): void;
  change(fn: (f: Flight) => void, quiet?: boolean): void;   // quiet: typing in a notes box, nothing to redraw
}
class ReaderError extends Error {}
const Ctx = createContext<App | null>(null);
export const useApp = () => useContext(Ctx)!;
export const today = () => new Date().toISOString().slice(0, 10);   // UTC

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(() => { storage.open(); return storage.settings(); });
  const [flights, setFlights] = useState(() => storage.flights());
  const [open, setOpen] = useState<OpenFlight | null>(null);
  const [job, setJob] = useState<ReaderJob | null>(null);
  const [importing, setImporting] = useState(false);
  // A Keychain that cannot be read must never keep a pilot from the saved flights.
  const [stored] = useState(() => { try { return { key: storage.licenseKey(), problem: null }; } catch { return { key: null, problem: 'The license key on this iPad could not be read. Saved flights still open. Enter the key again in Settings.' }; } });
  const [key, setKey] = useState(stored.key);
  const [problem, setProblem] = useState<string | null>(stored.problem);

  const license = useMemo(() => (key ? checkLicense(key, 'beta', today()) : null), [key]);
  const canImport = license?.status === 'valid' || !!settings?.betaAccess;
  const operator = operatorById(settings?.operatorId) ?? OPERATORS[0];

  // ── Saving: half a second after the last change, and at once when the app leaves the screen ──
  const openRef = useRef(open); openRef.current = open;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(() => {
    if (!timer.current) return;
    clearTimeout(timer.current); timer.current = null;
    const o = openRef.current;
    if (!o) return;
    o.row = { ...o.row, date: String(o.flight.S.date ?? ''), report: !!o.flight.S.fcirAsap };
    try { storage.save(o.row, o.flight.save()); } catch { setProblem('Your last change could not be saved. Check that this iPad has free space.'); }
  }, []);
  useEffect(() => { const s = Phase.addEventListener('change', p => { if (p !== 'active') flush(); }); return () => { s.remove(); flush(); }; }, [flush]);
  const change = useCallback((fn: (f: Flight) => void, quiet = false) => {
    const o = openRef.current;
    if (!o) return;
    fn(o.flight);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 500);
    if (!quiet) setOpen({ row: o.row, flight: o.flight });
  }, [flush]);

  // The time is on disk before anything is asked of the system; the position follows when there is one, also
  // if the pilot has gone to another flight by then.
  const waiting = useRef(new Set<string>());
  const startSafetyReport = useCallback(() => {
    const o = openRef.current;
    if (!o || o.flight.S.fcirAsap) return;
    const id = o.row.id, at = new Date().toISOString();
    waiting.current.add(at);
    change(f => f.startSafetyReport(at)); flush();
    void locate(at).then(place => {
      waiting.current.delete(at);
      if (openRef.current?.row.id === id) { change(f => f.setSafetyPlace(at, place)); flush(); return; }
      const data = storage.load(id), row = storage.flights().find(f => f.id === id);
      if (!data || !row) return;
      const f = Flight.open(data);
      f.setSafetyPlace(at, place);
      storage.save(row, f.save());
    }).catch(() => setProblem('The location of the safety report could not be saved. The time is saved.'));
  }, [change, flush]);

  const openFlight = useCallback((id: string) => {
    flush();
    try {
      const data = storage.load(id);
      const row = storage.flights().find(f => f.id === id);
      if (!data || !row) return;
      const flight = Flight.open(data);
      flight.endWaiting(waiting.current);
      setOpen({ row, flight });
    } catch (e) { setProblem((e as Error).message); }
  }, [flush]);
  const closeFlight = useCallback(() => { flush(); setOpen(null); setFlights(storage.flights()); }, [flush]);
  const removeFlight = useCallback((id: string) => {
    const report = storage.flights().find(f => f.id === id)?.report;
    if (report) { setProblem(`Turn off ${operator.safetyReport} in this flight before you delete it.`); return; }
    if (openRef.current?.row.id === id) { if (timer.current) clearTimeout(timer.current); timer.current = null; setOpen(null); }
    storage.remove(id); setFlights(storage.flights());
  }, [operator]);

  // ── Importing ──
  const [unreadPdf, setUnreadPdf] = useState<App['unreadPdf']>(null);
  const closeUnreadPdf = useCallback(() => setUnreadPdf(u => { if (u) storage.discard(u.uri); return null; }), []);
  const busy = useRef(false);
  const importFlight = useCallback(async (getText: () => Promise<OfpText>, pdfUri: string | null) => {
    if (busy.current) return;
    busy.current = true; setImporting(true); setProblem(null); closeUnreadPdf();
    try {
      const flight = Flight.import(await getText(), operator);
      if (settings) flight.setRest({ buffer: settings.restBufferMins });
      const S = flight.S;
      const now = new Date().toISOString();
      const row: FlightRow = { id: now.replace(/\D/g, ''), updated: now, flight: S.fltNum, route: `${S.origIcao} – ${S.destIcao}`, date: S.date, hasPdf: !!pdfUri, report: false };
      flush();
      await storage.add(row, flight.save(), pdfUri);
      if (pdfUri) storage.discard(pdfUri);
      setFlights(storage.flights()); setOpen({ row, flight });
    } catch (e) {
      // Only messages written for the crew are shown as they are.
      const reason = e instanceof ImportError || e instanceof ReaderError ? e.message : 'This OFP could not be imported. Nothing was saved. Try the file again.';
      if (pdfUri) setUnreadPdf({ uri: pdfUri, reason }); else setProblem(reason);
    } finally { busy.current = false; setJob(null); setImporting(false); }
  }, [operator, settings, flush, closeUnreadPdf]);
  const importPdf = useCallback((uri: string) => importFlight(async () => {
    const base64 = await storage.readPdf(uri);
    return new Promise<OfpText>((resolve, reject) => setJob({ base64, resolve, reject: e => reject(new ReaderError(e.message)) }));
  }, uri), [importFlight]);
  const importText = useCallback((text: string) => importFlight(async () => ({ fullText: text, pages: [] }), null), [importFlight]);

  // ── "Open in PilotBrief" ──
  // Kept until setup is finished, then imported once per tap (the same file can be opened again later).
  const [received, setReceived] = useState<{ uri: string } | null>(null);
  useEffect(() => {
    const take = (uri: string | null) => { if (uri?.startsWith('file:')) setReceived({ uri }); };
    take(Linking.getLinkingURL());
    const s = Linking.addEventListener('url', e => take(e.url));
    return () => s.remove();
  }, []);
  useEffect(() => {
    if (!received || !settings || importing) return;
    setReceived(null);
    if (canImport) void importPdf(received.uri);
    else setProblem('Enter a current license key to import new flights.');
  }, [received, settings, canImport, importing, importPdf]);

  const value: App = {
    settings, operator, license, canImport, flights, open, importing, problem, unreadPdf, closeUnreadPdf,
    saveSettings(s) { storage.saveSettings(s); setSettings(s); },
    async enterLicense(text) {
      const r = checkLicense(text, 'beta', today());
      if (r.status !== 'refused') { const k = text.replace(/\s+/g, ''); await storage.saveLicenseKey(k); setKey(k); }
      return r;
    },
    async removeLicense() { await storage.saveLicenseKey(null); setKey(null); },
    openFlight, closeFlight, removeFlight, importPdf, importText, change, startSafetyReport,
    clearProblem: () => setProblem(null),
  };
  return <Ctx.Provider value={value}>{children}{job ? <PdfReader job={job} /> : null}</Ctx.Provider>;
}

