// Everything the app keeps, on this iPad only: flights and settings in SQLite, the OFP PDFs as files, the
// license key in the Keychain.
import { Directory, File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import type { SavedFlight } from '../core/flight';
import type { FlightRow, Settings, Storage } from './storage.types';

const db = SQLite.openDatabaseSync('pilotbrief.db');
const pdfs = new Directory(Paths.document, 'flights');

// One step per released change to the tables; never edit a step that has shipped.
const MIGRATIONS = [
  `CREATE TABLE flights (id TEXT PRIMARY KEY, updated TEXT NOT NULL, flight TEXT NOT NULL, route TEXT NOT NULL, date TEXT NOT NULL, hasPdf INTEGER NOT NULL, report INTEGER NOT NULL, data TEXT NOT NULL);
   CREATE TABLE settings (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);`,
];

function migrate() {
  db.execSync('PRAGMA journal_mode = WAL');
  const { user_version: from } = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')!;
  if (from > MIGRATIONS.length) throw new Error('The flights on this iPad were saved by a newer version of PilotBrief. Update the app.');
  for (let v = from; v < MIGRATIONS.length; v++) {
    db.withTransactionSync(() => { db.execSync(MIGRATIONS[v]); db.execSync(`PRAGMA user_version = ${v + 1}`); });
  }
  if (!pdfs.exists) pdfs.create({ intermediates: true });
}
const pdfFile = (id: string) => new File(pdfs, `${id}.pdf`);
const LICENSE = 'license';
const KEYCHAIN = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const storage: Storage = {
  open: migrate,
  flights: () => db.getAllSync<FlightRow>('SELECT id, updated, flight, route, date, hasPdf, report FROM flights ORDER BY updated DESC'),
  load(id) {
    const row = db.getFirstSync<{ data: string }>('SELECT data FROM flights WHERE id = ?', id);
    return row ? (JSON.parse(row.data) as SavedFlight) : null;
  },
  async add(row, data, pdfUri) {
    // The file first: a flight never appears without its OFP.
    if (pdfUri) await new File(pdfUri).copy(pdfFile(row.id));
    this.save(row, data);
  },
  save(row, data) {
    db.runSync('INSERT INTO flights (id, updated, flight, route, date, hasPdf, report, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET updated = excluded.updated, date = excluded.date, report = excluded.report, data = excluded.data',
      row.id, row.updated, row.flight, row.route, row.date, row.hasPdf ? 1 : 0, row.report ? 1 : 0, JSON.stringify(data));
  },
  remove(id) {
    db.runSync('DELETE FROM flights WHERE id = ?', id);
    const f = pdfFile(id);
    if (f.exists) f.delete();
  },
  pdfUri: id => { const f = pdfFile(id); return f.exists ? f.uri : null; },
  readPdf: uri => new File(uri).base64(),
  discard(uri) { try { new File(uri).delete(); } catch { /* the system clears its own copies */ } },
  settings() {
    const row = db.getFirstSync<{ data: string }>('SELECT data FROM settings WHERE id = 1');
    return row ? (JSON.parse(row.data) as Settings) : null;
  },
  saveSettings(s) { db.runSync('INSERT INTO settings (id, data) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data', JSON.stringify(s)); },
  licenseKey: () => SecureStore.getItem(LICENSE, KEYCHAIN),
  saveLicenseKey(key) { return key ? SecureStore.setItemAsync(LICENSE, key, KEYCHAIN) : SecureStore.deleteItemAsync(LICENSE, KEYCHAIN); },
};
