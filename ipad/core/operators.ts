// What differs between operators, as data. A new operator that uses a supported flight plan format needs
// an entry here and no code. Bundled with the app: nothing is downloaded (App Store guideline 2.5.2).
import type { MarginBands } from './loadsheet.ts';

export interface Operator {
  id: string;
  name: string;
  formats: ('navblue' | 'flightkeys')[];
  safetyReport: string;           // the name of the crew's safety report
  restBufferMins: number;         // rest ends this long before landing
  marginBands: Record<'KGS' | 'LBS', MarginBands>;
}

export const OPERATORS: Operator[] = [
  {
    id: 'atlas',
    name: 'Atlas Air / Polar Air Cargo',
    formats: ['navblue', 'flightkeys'],
    safetyReport: 'FCIR/ASAP',
    restBufferMins: 60,
    // The PWA uses the same figures for kg and lb; kept until the Exec approves other values.
    marginBands: { KGS: { yellowBelow: 2000, redBelow: 1000 }, LBS: { yellowBelow: 2000, redBelow: 1000 } },
  },
];

export const operatorById = (id: string | null | undefined): Operator | undefined => OPERATORS.find(o => o.id === id);
