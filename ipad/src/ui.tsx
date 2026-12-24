// The few building blocks every screen uses.
import * as Clipboard from 'expo-clipboard';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Level } from '../core/types';
import { levelColor, levelFill, levelText, mono, radius, sp, ThemeProvider, useColors } from './theme';

const SIZES = { title: 28, heading: 20, body: 17, small: 15, caption: 13, tiny: 12 } as const;
type Tone = Level | 'main' | 'soft' | 'faint' | 'tint' | 'onTint';

export function T({ size = 'body', tone = 'main', bold, mono: m, style, ...rest }: TextProps & { size?: keyof typeof SIZES; tone?: Tone; bold?: boolean; mono?: boolean }) {
  const c = useColors();
  const color = tone === 'main' ? c.text : tone === 'soft' ? c.text2 : tone === 'faint' ? c.text3 : tone === 'tint' ? c.tint : tone === 'onTint' ? '#fff' : levelText(c, tone);
  return <Text maxFontSizeMultiplier={1.5} {...rest} style={[{ color, fontSize: SIZES[size], fontWeight: bold ? '600' : '400', fontFamily: m ? mono : undefined }, style]} />;
}

// SF Symbols on iPad; the Material names are only for the browser check.
const ICONS = {
  add: ['plus', 'add'], back: ['chevron.backward', 'chevron_left'], open: ['chevron.right', 'chevron_right'], close: ['xmark', 'close'],
  copy: ['doc.on.doc', 'content_copy'], done: ['checkmark', 'check'], settings: ['gearshape', 'settings'], remove: ['trash', 'delete'],
  briefing: ['list.clipboard', 'assignment'], airports: ['airplane.departure', 'flight_takeoff'], ofp: ['doc.text', 'description'],
  alternates: ['arrow.triangle.branch', 'alt_route'], find: ['magnifyingglass', 'search'], alert: ['exclamationmark.triangle.fill', 'warning'],
  minus: ['minus', 'remove'], clock: ['clock', 'schedule'], paste: ['doc.on.clipboard', 'content_paste'], edit: ['pencil', 'edit'],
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
  const bg = kind === 'main' ? (c.dark ? '#0a6fe0' : c.tint) : kind === 'soft' ? c.tintFill : kind === 'danger' ? c.redFill : 'transparent';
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

export function Card({ title, right, children, accent, flush }: { title?: string; right?: ReactNode; children?: ReactNode; accent?: Level; flush?: boolean }) {
  const c = useColors();
  return (
    <View style={[styles.card, { backgroundColor: c.card }, accent && { borderLeftWidth: 4, borderLeftColor: levelColor(c, accent) }]}>
      {title ? <View style={styles.cardHead}><T size="small" bold tone={accent && accent !== 'green' ? accent : 'soft'} accessibilityRole="header" style={{ flex: 1 }}>{title}</T>{right}</View> : null}
      <View style={flush ? null : { paddingHorizontal: sp.l, paddingBottom: sp.m, paddingTop: title ? 0 : sp.m }}>{children}</View>
    </View>
  );
}

export function Row({ label, children, note, last, tone }: { label: string; children?: ReactNode; note?: string; last?: boolean; tone?: Tone }) {
  const c = useColors();
  return (
    <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }]}>
      <View style={{ flexShrink: 1 }}><T tone={tone ?? 'soft'} bold={!!tone}>{label}</T>{note ? <T size="caption" tone="faint">{note}</T> : null}</View>
      <View style={styles.rowValue}>{children}</View>
    </View>
  );
}

// A value the crew can change. It looks pressable, and says what it is to VoiceOver.
export function Editable({ value, label, onPress, tone = 'tint', note, big }: { value: string; label: string; onPress: () => void; tone?: Tone; note?: string; big?: boolean }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}, ${value}${note ? `, ${note}` : ''}`} accessibilityHint="Changes this value"
      style={({ pressed }) => [styles.editable, { backgroundColor: c.fill, opacity: pressed ? 0.6 : 1 }]}>
      <T mono bold size={big ? 'heading' : 'body'} tone={tone}>{value}</T>
      {note ? <T size="tiny" tone="soft" mono>{note}</T> : null}
    </Pressable>
  );
}

export function Dot({ level }: { level: Level }) {
  const c = useColors();
  return <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: levelColor(c, level) }} />;
}
export function Badge({ label, level }: { label: string; level: Level }) {
  const c = useColors();
  return <View style={{ backgroundColor: levelFill(c, level), borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}><T size="tiny" bold tone={level}>{label}</T></View>;
}

export function Disclosure({ title, level, children, startOpen, right, indent, first }: { title: string; first?: boolean; level?: Level | null; children: ReactNode; startOpen?: boolean; right?: ReactNode; indent?: number }) {
  const c = useColors();
  const [open, setOpen] = useState(!!startOpen);
  return (
    <View style={first ? null : { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${title}${level ? `, ${level}` : ''}`}
        style={({ pressed }) => [styles.disclosure, { paddingLeft: sp.l + (indent ?? 0), opacity: pressed ? 0.6 : 1 }]}>
        {level ? <Dot level={level} /> : null}
        <T size="small" bold={!indent} style={{ flex: 1 }}>{title}</T>
        {right}
        <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}><Icon name="open" size={14} color={c.text3} /></View>
      </Pressable>
      {open ? children : null}
    </View>
  );
}
export function Raw({ text, indent = 0 }: { text: string; indent?: number }) {
  return <T size="caption" mono selectable style={{ paddingHorizontal: sp.l, paddingLeft: sp.l + indent, paddingBottom: sp.m, lineHeight: 19 }}>{text}</T>;
}

export function Segmented<V extends string>({ value, options, onChange }: { value: V; options: { value: V; label: string }[]; onChange: (v: V) => void }) {
  const c = useColors();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: c.fill, borderRadius: radius.s + 2, padding: 3 }}>
      {options.map(o => (
        <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: o.value === value }}
          style={{ flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: radius.s, paddingHorizontal: sp.m, backgroundColor: o.value === value ? (c.dark ? '#636366' : '#fff') : 'transparent' }}>
          <T size="small" bold={o.value === value} tone={o.value === value ? 'main' : 'soft'}>{o.label}</T>
        </Pressable>
      ))}
    </View>
  );
}

export function Stepper({ value, unit, onChange, step, label }: { value: number; unit: string; step: number; label: string; onChange: (v: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <IconButton icon="minus" label={`Less ${label}`} onPress={() => onChange(value - step)} />
      <T mono bold style={{ minWidth: 72, textAlign: 'center' }}>{`${value} ${unit}`}</T>
      <IconButton icon="add" label={`More ${label}`} onPress={() => onChange(value + step)} />
    </View>
  );
}

// Free text. It keeps its own text while typing (also with Apple Pencil) and reports each change.
export function Note({ value, onChange, label, minHeight = 88, style, ...rest }: Omit<TextInputProps, 'value' | 'onChange'> & { value: string; label: string; onChange: (t: string) => void; minHeight?: number }) {
  const c = useColors();
  return (
    <TextInput defaultValue={value} onChangeText={onChange} accessibilityLabel={label} placeholder={label} placeholderTextColor={c.text3} multiline textAlignVertical="top"
      maxFontSizeMultiplier={1.5} {...rest} style={[styles.input, { minHeight, color: c.text, backgroundColor: c.fill }, style as StyleProp<TextStyle>]} />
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
      style={[styles.input, { color: c.text, backgroundColor: c.card, borderWidth: 1, borderColor: c.line, minHeight: 52 }, big && { fontSize: 30, fontFamily: mono, textAlign: 'center', minHeight: 68 }]} />
  );
}

export function ScreenHead({ title, left, right }: { title: string; left?: ReactNode; right?: ReactNode }) {
  const c = useColors();
  const inset = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: inset.top, backgroundColor: c.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }}>
      <View style={styles.screenHead}>{left}<T size="heading" bold accessibilityRole="header" style={{ flex: 1, paddingHorizontal: sp.s }}>{title}</T>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: 48, borderRadius: radius.m, paddingHorizontal: sp.xl, flexDirection: 'row', gap: sp.s, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.m, overflow: 'hidden' },
  cardHead: { minHeight: 44, paddingLeft: sp.l, paddingRight: sp.s, flexDirection: 'row', alignItems: 'center' },
  row: { minHeight: 52, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp.m },
  rowValue: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: sp.s, flexWrap: 'wrap' },
  editable: { minHeight: 44, minWidth: 92, paddingHorizontal: sp.m, paddingVertical: 4, borderRadius: radius.s, alignItems: 'flex-end', justifyContent: 'center' },
  disclosure: { minHeight: 48, paddingRight: sp.l, paddingVertical: sp.s, flexDirection: 'row', alignItems: 'center', gap: sp.m },
  input: { borderRadius: radius.s, padding: sp.m, fontSize: 17 },
  sheetHead: { minHeight: 60, paddingHorizontal: sp.l, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth },
  sheetSide: { width: 110, alignItems: 'flex-start' },
  screenHead: { minHeight: 56, paddingHorizontal: sp.s, flexDirection: 'row', alignItems: 'center' },
});
