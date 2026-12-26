// Colours, type and spacing of the PilotBrief System design (Style A).
import { createContext, useContext, type ReactNode } from 'react';
import { Platform, useColorScheme, useWindowDimensions } from 'react-native';
import type { Level } from '../core/types';

const light = {
  dark: false, bg: '#f2f3f8', card: '#ffffff', line: '#dfe3eb', edge: '#798390', text: '#141923', text2: '#4b5463', text3: '#596374',
  fill: '#f1f4f9', bar: '#dfe2ea', raised: '#ffffff', tint: '#005cbe', tintFill: '#e4efff', accent: '#0063d2', track: '#707986', brand: '#002D62',
  green: '#007049', greenText: '#007049', greenFill: '#e6f6ef', yellow: '#955100', yellowText: '#955100', yellowFill: '#fff1db',
  red: '#bb2336', redText: '#bb2336', redFill: '#ffebee', onRed: '#ffffff',
};
export type Colors = typeof light;
const dark: Colors = {
  dark: true, bg: '#0c0c0e', card: '#1c1c1e', line: '#38383a', edge: '#818897', text: '#f5f5f7', text2: '#c3c9d5', text3: '#aeb6c4',
  fill: '#2c2c2e', bar: '#282b33', raised: '#505362', tint: '#67b4ff', tintFill: '#19344e', accent: '#0963c9', track: '#707986', brand: '#BDCBDC',
  green: '#30d158', greenText: '#30d158', greenFill: '#113329', yellow: '#ff9f0a', yellowText: '#ff9f0a', yellowFill: '#412c0e',
  red: '#ff848e', redText: '#ff848e', redFill: '#421d28', onRed: '#141923',
};
export const sp = { xs: 4, s: 8, m: 12, l: 16, xl: 24 } as const;
export const radius = { s: 12, m: 14, l: 16 } as const;
export const mono = Platform.OS === 'web' ? 'monospace' : 'Menlo';

// One column, 1,000 points at most. Compact is Slide Over and a narrow Split View.
export function useLayout() {
  const { width } = useWindowDimensions();
  const compact = width < 600;
  return { wide: width >= 760, compact, gutter: compact ? 10 : 24, pad: compact ? 12 : 20 };
}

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
