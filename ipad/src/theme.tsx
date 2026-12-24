// Colours, type and spacing, taken from the PWA (src/styles.html) so both read as one product.
import { createContext, useContext, type ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';
import type { Level } from '../core/types';

const light = {
  dark: false, bg: '#f2f2f7', card: '#ffffff', line: '#d1d1d6', text: '#1C1C1E', text2: '#636366', text3: '#6e6e73',
  fill: '#ececf0', tint: '#0066d6', tintFill: '#e3efff', brand: '#002D62', gold: '#B59410',
  green: '#34c759', greenText: '#1d7a37', greenFill: '#e6f7ea', yellow: '#ff9f0a', yellowText: '#9a5b00', yellowFill: '#fff3df',
  red: '#FF375F', redText: '#c8123b', redFill: '#ffe8ed',
};
export type Colors = typeof light;
const dark: Colors = {
  dark: true, bg: '#0C0C0E', card: '#1c1c1e', line: '#38383a', text: '#ffffff', text2: '#aeaeb2', text3: '#98989d',
  fill: '#2c2c2e', tint: '#4da3ff', tintFill: '#0f2a47', brand: '#BDCBDC', gold: '#d4ab12',
  green: '#30d158', greenText: '#30d158', greenFill: '#12301b', yellow: '#ff9f0a', yellowText: '#ffb340', yellowFill: '#3a2a0c',
  red: '#FF375F', redText: '#ff6482', redFill: '#3d141d',
};
export const sp = { xs: 4, s: 8, m: 12, l: 16, xl: 24 } as const;
export const radius = { s: 8, m: 12, l: 16 } as const;
export const mono = Platform.OS === 'web' ? 'monospace' : 'Menlo';

const Ctx = createContext<Colors>(light);
export function ThemeProvider({ appearance, children }: { appearance: 'system' | 'light' | 'dark'; children: ReactNode }) {
  const system = useColorScheme();
  const isDark = appearance === 'system' ? system === 'dark' : appearance === 'dark';
  return <Ctx.Provider value={isDark ? dark : light}>{children}</Ctx.Provider>;
}
export const useColors = () => useContext(Ctx);
export const levelColor = (c: Colors, l: Level | 'none') => ({ red: c.red, yellow: c.yellow, green: c.green, unknown: c.text3, none: c.text3 })[l];
export const levelText = (c: Colors, l: Level | 'none') => ({ red: c.redText, yellow: c.yellowText, green: c.greenText, unknown: c.text2, none: c.text2 })[l];
export const levelFill = (c: Colors, l: Level | 'none') => ({ red: c.redFill, yellow: c.yellowFill, green: c.greenFill, unknown: c.fill, none: c.fill })[l];
