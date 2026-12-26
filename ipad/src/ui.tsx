// The few building blocks every screen uses.
import * as Clipboard from 'expo-clipboard';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Level } from '../core/types';
import { levelColor, levelFill, levelText, mono, radius, sp, ThemeProvider, useColors, useLayout } from './theme';

const SIZES = { hero: 30, title: 28, heading: 20, body: 17, small: 16, caption: 14, tiny: 13 } as const;
type Tone = Level | 'main' | 'soft' | 'faint' | 'tint' | 'onTint';

// num: figures and times, with digits of equal width. mono: text whose columns must line up.
export function T({ size = 'body', tone = 'main', bold, num, mono: m, style, ...rest }: TextProps & { size?: keyof typeof SIZES; tone?: Tone; bold?: boolean; num?: boolean; mono?: boolean }) {
  const c = useColors();
  const color = tone === 'main' ? c.text : tone === 'soft' ? c.text2 : tone === 'faint' ? c.text3 : tone === 'tint' ? c.tint : tone === 'onTint' ? '#fff' : levelText(c, tone);
  return <Text maxFontSizeMultiplier={1.5} {...rest} style={[{ color, fontSize: SIZES[size], fontWeight: bold ? '600' : '400', fontFamily: m ? mono : undefined }, num && styles.num, style]} />;
}

// SF Symbols on iPad; the Material names are only for the browser check.
const ICONS = {
  add: ['plus', 'add'], back: ['chevron.backward', 'chevron_left'], open: ['chevron.right', 'chevron_right'], close: ['xmark', 'close'],
  copy: ['doc.on.doc', 'content_copy'], done: ['checkmark', 'check'], settings: ['gearshape', 'settings'], remove: ['trash', 'delete'],
  briefing: ['airplane.circle', 'flight'], airports: ['airplane.departure', 'flight_takeoff'], ofp: ['doc.text', 'description'],
  alternates: ['arrow.triangle.branch', 'alt_route'], find: ['magnifyingglass', 'search'], alert: ['exclamationmark.triangle.fill', 'warning'],
  minus: ['minus', 'remove'], share: ['square.and.arrow.up', 'ios_share'], down: ['chevron.down', 'keyboard_arrow_down'], launch: ['arrow.up.right.square', 'open_in_new'], clock: ['clock', 'schedule'], paste: ['doc.on.clipboard', 'content_paste'], edit: ['pencil', 'edit'],
} as const;
export type IconName = keyof typeof ICONS;
export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const c = useColors();
  const [ios, web] = ICONS[name];
  return <SymbolView name={{ ios, web, android: web } as SymbolViewProps['name']} size={size} tintColor={color ?? c.tint} style={{ width: size, height: size }} />;
}

export function IconButton({ icon, label, onPress, color, disabled }: { icon: IconName; label: string; onPress: () => void; color?: string; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} hitSlop={4}
      style={({ pressed }) => [styles.iconButton, { opacity: disabled ? 0.35 : pressed ? 0.5 : 1 }]}>
      <Icon name={icon} color={color} />
    </Pressable>
  );
}

export function Button({ label, onPress, kind = 'main', disabled, icon, style }: { label: string; onPress: () => void; kind?: 'main' | 'soft' | 'plain' | 'danger'; disabled?: boolean; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  const bg = kind === 'main' ? c.accent : kind === 'soft' ? c.tintFill : kind === 'danger' ? c.redFill : 'transparent';
  const fg = kind === 'main' ? '#fff' : kind === 'danger' ? c.redText : c.tint;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled }} accessibilityLabel={label}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }, style]}>
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <T bold style={{ color: fg }}>{label}</T>
    </Pressable>
  );
}

export function CopyButton({ text, label }: { text: string | (() => string); label: string }) {
  const c = useColors();
  const [done, setDone] = useState(false);
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(false), 1500); return () => clearTimeout(t); }, [done]);
  return <IconButton icon={done ? 'done' : 'copy'} color={done ? c.greenText : undefined} label={done ? 'Copied' : label}
    onPress={() => { void Clipboard.setStringAsync(typeof text === 'string' ? text : text()).then(() => setDone(true)); }} />;
}

// Card headings are set in capitals.
export function Heading({ children, soft, style }: { children: string; soft?: boolean; style?: StyleProp<TextStyle> }) {
  return <T size={soft ? 'caption' : 'small'} bold tone={soft ? 'soft' : 'main'} accessibilityRole="header" style={[{ textTransform: 'uppercase', letterSpacing: 0.5 }, style]}>{children}</T>;
}

export function Card({ title, right, children, accent, flush }: { title?: string; right?: ReactNode; children?: ReactNode; accent?: Level; flush?: boolean }) {
  const c = useColors();
  const { pad } = useLayout();
  return (
    <View style={[styles.card, shade(c.dark), { backgroundColor: c.card }, accent && { borderLeftWidth: 3, borderLeftColor: levelColor(c, accent) }]}>
      {title ? <View style={[styles.cardHead, { paddingLeft: pad, paddingRight: right ? sp.s : pad }]}><View style={{ flex: 1 }}><Heading>{title}</Heading></View>{right}</View> : null}
      <View style={flush ? { paddingBottom: sp.xs } : { paddingHorizontal: pad, paddingBottom: sp.m, paddingTop: title ? 0 : sp.m }}>{children}</View>
    </View>
  );
}
export const shade = (dark: boolean): ViewStyle => (dark ? {} : { boxShadow: '0 2px 5px rgba(18,37,75,0.05), 0 0 1px rgba(32,55,102,0.14)' });

export function Row({ label, children, note, last, tone }: { label: string; children?: ReactNode; note?: string; last?: boolean; tone?: Tone }) {
  const c = useColors();
  return (
    <View style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
      <View style={{ flexShrink: 1, minWidth: 48 }}><T tone={tone} bold={!!tone} style={tone ? null : styles.label}>{label}</T>{note ? <T size="caption" tone="soft">{note}</T> : null}</View>
      <View style={styles.rowValue}>{children}</View>
    </View>
  );
}

// A value the crew can change. It looks like a field, and says what it is to VoiceOver.
export function Editable({ value, label, onPress, tone = 'main', note, header }: { value: string; label: string; onPress: () => void; tone?: Tone; note?: string; header?: boolean }) {
  const c = useColors();
  const { compact } = useLayout();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}, ${value}${note ? `, ${note}` : ''}`} accessibilityHint="Changes this value"
      style={({ pressed }) => [styles.editable, header ? { backgroundColor: c.tintFill, borderColor: c.tintFill, alignItems: 'center' } : { backgroundColor: c.fill, borderColor: c.edge }, compact && { minWidth: 76, paddingHorizontal: 8 }, { opacity: pressed ? 0.6 : 1 }]}>
      <T num bold tone={header ? 'tint' : tone} style={{ fontSize: compact ? 17 : header ? 19 : 18 }}>{value}</T>
      {note ? <T size="tiny" tone="soft" num>{note}</T> : null}
    </Pressable>
  );
}

// The level is also in the shape, so it does not rest on colour alone.
export function Dot({ level }: { level: Level }) {
  const c = useColors();
  if (level === 'yellow') return <View style={{ width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderBottomWidth: 13, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: c.yellow }} />;
  if (level === 'unknown') return <View style={{ width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: c.text3 }} />;
  return <View style={level === 'red' ? { width: 13, height: 13, borderRadius: 4, backgroundColor: c.red } : { width: 11, height: 11, borderRadius: 6, backgroundColor: c.green }} />;
}
export function Badge({ label, level }: { label: string; level: Level }) {
  const c = useColors();
  return <View style={{ backgroundColor: levelFill(c, level), borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5, borderWidth: 1, borderColor: level === 'unknown' ? c.edge : levelFill(c, level) }}><T size="caption" bold tone={level} style={{ letterSpacing: 0.5 }}>{label}</T></View>;
}

export function Disclosure({ title, level, children, startOpen, right, indent = 0, first }: { title: string; first?: boolean; level?: Level | null; children: ReactNode; startOpen?: boolean; right?: ReactNode; indent?: number }) {
  const c = useColors();
  const { pad } = useLayout();
  const [open, setOpen] = useState(!!startOpen);
  return (
    <View>
      {first ? null : <View style={{ height: 1, marginLeft: pad + indent, marginRight: pad, backgroundColor: c.line }} />}
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${title}${level ? `, ${level}` : ''}`}
        style={({ pressed }) => [styles.disclosure, { paddingLeft: pad + indent, paddingRight: pad, opacity: pressed ? 0.6 : 1 }]}>
        {level ? <Dot level={level} /> : null}
        <T bold style={{ flex: 1 }}>{title}</T>
        {right}
        <Icon name={open ? 'down' : 'open'} size={16} color={c.text2} />
      </Pressable>
      {open ? children : null}
    </View>
  );
}
// Report text in a well. columns: keeps the spacing of the source.
export function Raw({ text, indent = 0, columns }: { text: string; indent?: number; columns?: boolean }) {
  const c = useColors();
  const { pad } = useLayout();
  return (
    <View style={{ marginLeft: pad + indent, marginRight: pad, marginBottom: sp.m, padding: sp.m, borderRadius: radius.s, backgroundColor: c.fill }}>
      {columns ? <SourceLines text={text} /> : <T selectable style={styles.report}>{text}</T>}
    </View>
  );
}
function SourceLines({ text }: { text: string }) {
  return <ScrollView horizontal><T mono selectable style={styles.report}>{text}</T></ScrollView>;
}

// A row that opens a report in its own window.
export function LaunchRow({ title, onPress, first }: { title: string; onPress: () => void; first?: boolean }) {
  const c = useColors();
  const { pad } = useLayout();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} accessibilityHint="Opens the full text"
      style={({ pressed }) => [styles.disclosure, { marginHorizontal: pad, opacity: pressed ? 0.6 : 1 }, first ? null : { borderTopWidth: 1, borderTopColor: c.line }]}>
      <T bold style={{ flex: 1 }}>{title}</T><Icon name="launch" size={18} />
    </Pressable>
  );
}
export function ReportSheet({ context, title, text, onClose }: { context: string; title: string; text: string; onClose: () => void }) {
  const c = useColors();
  const [lines, setLines] = useState<'fit' | 'source'>('fit');
  return (
    <Modal visible animationType="slide" presentationStyle="formSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.card }}>
        <View style={{ padding: sp.l, gap: sp.m, borderBottomWidth: 1, borderBottomColor: c.line }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: sp.m }}>
            <View style={{ flex: 1 }}><Heading soft>{context}</Heading><T bold accessibilityRole="header" style={{ fontSize: 21 }}>{title}</T></View>
            <Button kind="soft" label="Done" onPress={onClose} style={{ minHeight: 44, paddingHorizontal: sp.l }} />
          </View>
          <Segmented value={lines} onChange={setLines} options={[{ value: 'fit', label: 'Fit text' }, { value: 'source', label: 'Source lines' }]} />
        </View>
        <ScrollView style={{ backgroundColor: c.fill }} contentContainerStyle={{ padding: sp.l, paddingBottom: sp.xl * 2 }}>
          {lines === 'source' ? <SourceLines text={text} /> : <T selectable style={styles.report}>{text}</T>}
        </ScrollView>
      </View>
    </Modal>
  );
}

// One choice out of a short list, opened in place.
export function Pick<V extends string>({ label, value, placeholder, options, onChange, compact }: { label: string; value: V | null; placeholder: string; options: { value: V; label: string }[]; onChange: (v: V) => void; compact?: boolean }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const now = compact ? placeholder : options.find(o => o.value === value)?.label ?? placeholder;
  return (
    <View style={{ gap: sp.xs }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${label}, ${now}`}
        style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: sp.s, alignSelf: compact ? 'flex-end' : 'flex-start', opacity: pressed ? 0.6 : 1 })}>
        <T tone="tint" bold={!!value} size={compact ? 'small' : 'body'}>{now}</T><Icon name="down" size={14} />
      </Pressable>
      {open ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: sp.s, paddingBottom: sp.s }}>
          {options.map(o => (
            <Pressable key={o.value} onPress={() => { onChange(o.value); setOpen(false); }} accessibilityRole="radio" accessibilityState={{ checked: o.value === value }} accessibilityLabel={o.label}
              style={{ minHeight: 44, minWidth: 64, paddingHorizontal: sp.m, alignItems: 'center', justifyContent: 'center', borderRadius: radius.s, borderWidth: 1, borderColor: o.value === value ? c.tint : c.edge, backgroundColor: o.value === value ? c.tintFill : c.fill }}>
              <T bold tone={o.value === value ? 'tint' : 'main'}>{o.label}</T>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function Segmented<V extends string>({ value, options, onChange }: { value: V; options: { value: V; label: string }[]; onChange: (v: V) => void }) {
  const c = useColors();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: c.bar, borderRadius: 25, padding: 3 }}>
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={[{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, paddingHorizontal: sp.s }, on && { backgroundColor: c.raised, boxShadow: '0 1px 5px rgba(0,0,0,0.13)' }]}>
            <T size="small" bold={on} tone={on ? 'main' : 'soft'} numberOfLines={1}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stepper({ value, unit, onChange, step, label }: { value: number; unit: string; step: number; label: string; onChange: (v: number) => void }) {
  const c = useColors();
  const box = { height: 44, minWidth: 44, borderRadius: radius.s, borderWidth: 1, borderColor: c.edge, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' } as const;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={box}><IconButton icon="minus" color={c.text} label={`Less ${label}`} onPress={() => onChange(value - step)} /></View>
      <View style={[box, { paddingHorizontal: sp.s, minWidth: 74 }]}><T num bold tone="tint">{`${value} ${unit}`}</T></View>
      <View style={box}><IconButton icon="add" color={c.text} label={`More ${label}`} onPress={() => onChange(value + step)} /></View>
    </View>
  );
}

// Free text. It keeps its own text while typing (also with Apple Pencil) and reports each change.
export function Note({ value, onChange, label, minHeight = 88, style, ...rest }: Omit<TextInputProps, 'value' | 'onChange'> & { value: string; label: string; onChange: (t: string) => void; minHeight?: number }) {
  const c = useColors();
  return (
    <TextInput defaultValue={value} onChangeText={onChange} accessibilityLabel={label} placeholder={label} placeholderTextColor={c.text3} multiline textAlignVertical="top"
      maxFontSizeMultiplier={1.5} {...rest} style={[styles.input, { minHeight, color: c.text, backgroundColor: c.fill, borderWidth: 1, borderColor: c.edge }, style as StyleProp<TextStyle>]} />
  );
}

export function Sheet({ visible, title, onClose, children, action, closeLabel = 'Cancel' }: { visible: boolean; title: string; closeLabel?: string; onClose: () => void; children: ReactNode; action?: ReactNode }) {
  const c = useColors();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="formSheet" onRequestClose={onClose}>
      <ThemeProvider appearance={c.dark ? 'dark' : 'light'}>
        <View style={{ flex: 1, backgroundColor: c.bg }}>
          <View style={[styles.sheetHead, { borderBottomColor: c.line }]}>
            <View style={styles.sheetSide}><Button kind="plain" label={closeLabel} onPress={onClose} style={{ paddingHorizontal: 0 }} /></View>
            <T bold accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1 }}>{title}</T>
            <View style={[styles.sheetSide, { alignItems: 'flex-end' }]}>{action}</View>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: sp.xl, gap: sp.l }}>{children}</ScrollView>
        </View>
      </ThemeProvider>
    </Modal>
  );
}

export function Field({ value, onChange, label, onSubmit, big, ...rest }: Omit<TextInputProps, 'onChange'> & { value: string; label: string; onChange: (t: string) => void; onSubmit?: () => void; big?: boolean }) {
  const c = useColors();
  return (
    <TextInput value={value} onChangeText={onChange} onSubmitEditing={onSubmit} accessibilityLabel={label} placeholderTextColor={c.text3} autoCorrect={false} spellCheck={false}
      maxFontSizeMultiplier={1.3} {...rest}
      style={[styles.input, { color: c.text, backgroundColor: c.card, borderWidth: 1, borderColor: c.edge, minHeight: 52 }, big && [styles.num, { fontSize: 34, fontWeight: '600', textAlign: 'center', minHeight: 72 }]]} />
  );
}

export function Brand() {
  const { compact } = useLayout();
  const { width } = useWindowDimensions();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: compact ? 6 : 9 }}>
      <Image source={require('../assets/icon.png')} accessible={false} style={{ width: compact ? 24 : 30, height: compact ? 24 : 30, borderRadius: compact ? 7 : 9 }} />
      {width >= 390 ? <T bold numberOfLines={1} style={{ fontSize: compact ? 16 : 20, fontWeight: '700', letterSpacing: -0.6 }}>PilotBrief</T> : null}
    </View>
  );
}
export function BackButton({ label, text, onPress }: { label: string; text: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4} style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2, opacity: pressed ? 0.5 : 1 })}>
      <Icon name="back" size={20} /><T tone="tint">{text}</T>
    </Pressable>
  );
}

export function ScreenHead({ title, left, right }: { title: string; left?: ReactNode; right?: ReactNode }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: inset.top }}>
      <View style={styles.screenHead}>{left}<T size="heading" bold accessibilityRole="header" style={{ flex: 1, paddingHorizontal: sp.s }}>{title}</T>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: 50, borderRadius: 25, paddingHorizontal: sp.xl, flexDirection: 'row', gap: sp.s, alignItems: 'center', justifyContent: 'center' },
  num: { fontVariant: ['tabular-nums'] },
  report: { lineHeight: 25 },
  label: { fontWeight: '500' },
  card: { borderRadius: radius.l, overflow: 'hidden' },
  cardHead: { minHeight: 48, flexDirection: 'row', alignItems: 'center' },
  row: { minHeight: 52, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp.s },
  rowValue: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: sp.s, flexWrap: 'wrap' },
  editable: { minHeight: 44, minWidth: 92, paddingHorizontal: sp.m, paddingVertical: 3, borderRadius: radius.s, borderWidth: 1, alignItems: 'flex-end', justifyContent: 'center' },
  disclosure: { minHeight: 48, paddingVertical: sp.s, flexDirection: 'row', alignItems: 'center', gap: sp.m },
  input: { borderRadius: radius.s, padding: sp.m, fontSize: 17 },
  sheetHead: { minHeight: 60, paddingHorizontal: sp.l, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth },
  sheetSide: { width: 110, alignItems: 'flex-start' },
  screenHead: { minHeight: 56, paddingHorizontal: sp.s, flexDirection: 'row', alignItems: 'center' },
});
