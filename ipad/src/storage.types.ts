import type { SavedFlight } from '../core/flight';

export interface FlightRow { id: string; updated: string; flight: string; route: string; date: string; hasPdf: boolean | number; report: boolean | number }   // report: FCIR/ASAP is on
export interface Settings { operatorId: string; restBufferMins: number; appearance: 'system' | 'light' | 'dark'; betaAccess: boolean }
export interface Storage {
  open(): void;
  flights(): FlightRow[];
  load(id: string): SavedFlight | null;
  add(row: FlightRow, data: SavedFlight, pdfUri: string | null): Promise<void>;
  save(row: FlightRow, data: SavedFlight): void;
  remove(id: string): void;
  pdfUri(id: string): string | null;
  readPdf(uri: string): Promise<string>;    // base64
  discard(uri: string): void;
  settings(): Settings | null;
  saveSettings(s: Settings): void;
  licenseKey(): string | null;
  saveLicenseKey(key: string | null): Promise<void>;
}
