// Only for checking the screens in a browser: kept in memory, gone on reload.
import type { SavedFlight } from '../core/flight';
import type { FlightRow, Settings, Storage } from './storage.types';

const flights = new Map<string, { row: FlightRow; data: string }>();
let settings: Settings | null = null;
let key: string | null = null;

export const storage: Storage = {
  open() {},
  flights: () => [...flights.values()].map(f => f.row).sort((a, b) => b.updated.localeCompare(a.updated)),
  load: id => { const f = flights.get(id); return f ? (JSON.parse(f.data) as SavedFlight) : null; },
  async add(row, data) { this.save(row, data); },
  save(row, data) { flights.set(row.id, { row, data: JSON.stringify(data) }); },
  remove(id) { flights.delete(id); },
  pdfUri: id => (flights.get(id)?.row.hasPdf ? 'about:blank' : null),
  async readPdf(uri) {
    const bytes = new Uint8Array(await (await fetch(uri)).arrayBuffer());
    let s = '';
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(s);
  },
  discard() {},
  settings: () => settings,
  saveSettings(s) { settings = s; },
  licenseKey: () => key,
  async saveLicenseKey(k) { key = k; },
};
