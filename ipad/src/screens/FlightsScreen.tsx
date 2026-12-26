import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../state';
import type { FlightRow } from '../storage.types';
import { mono, radius, sp, useColors, useLayout } from '../theme';
import { Brand, Button, Card, Field, IconButton, Sheet, shade, T } from '../ui';
import { SettingsSheet } from './SettingsSheet';

export function FlightsScreen() {
  const app = useApp();
  const c = useColors();
  const { gutter } = useLayout();
  const inset = useSafeAreaInsets();
  const [settings, setSettings] = useState(false);
  const [paste, setPaste] = useState(false);
  const [text, setText] = useState('');

  const pick = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (!r.canceled) await app.importPdf(r.assets[0].uri);
  };
  const remove = (f: FlightRow) => {
    if (Platform.OS === 'web' || f.report) { app.removeFlight(f.id); return; }
    Alert.alert(`Delete ${f.flight}?`, 'The flight, your notes, any safety report record and its OFP are deleted from this iPad.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => app.removeFlight(f.id) },
    ]);
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingTop: inset.top, paddingHorizontal: gutter }}>
        <View style={{ minHeight: 58, flexDirection: 'row', alignItems: 'center' }}>
          <T size="heading" bold accessibilityRole="header" style={{ flex: 1 }}>Flights</T><Brand />
          <View style={{ flex: 1, alignItems: 'flex-end' }}><IconButton icon="settings" label="Settings" onPress={() => setSettings(true)} /></View>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: gutter, paddingBottom: inset.bottom + sp.xl, alignItems: 'center' }}>
        <View style={{ width: '100%', maxWidth: 760, gap: sp.xl }}>
          <Card>
            {app.importing ? (
              <View style={{ minHeight: 116, alignItems: 'center', justifyContent: 'center', gap: sp.m }}><ActivityIndicator size="large" /><T tone="soft">Reading the OFP…</T></View>
            ) : (
              <View style={{ gap: sp.m }}>
                <T size="heading" bold>Import an OFP</T>
                <T size="small" tone="soft">{app.canImport ? 'Choose the PDF here, or share it to PilotBrief from Mail, Files or another app.' : 'Enter a current license key in Settings to import new flights.'}</T>
                <View style={{ flexDirection: 'row', gap: sp.m, flexWrap: 'wrap' }}>
                  <Button icon="add" label="Choose PDF" disabled={!app.canImport} onPress={() => void pick()} style={{ flexGrow: 1 }} />
                  <Button kind="soft" icon="paste" label="Paste OFP text" disabled={!app.canImport} onPress={() => setPaste(true)} style={{ flexGrow: 1 }} />
                </View>
              </View>
            )}
          </Card>
          {app.flights.length ? (
            <View style={{ gap: sp.m }}>
              {app.flights.map(f => (
                <Pressable key={f.id} onPress={() => app.openFlight(f.id)} accessibilityRole="button" accessibilityLabel={`${f.flight}, ${f.route}, ${f.date || 'no date'}${f.report ? `, ${app.operator.safetyReport} on` : ''}`}
                  style={({ pressed }) => [shade(c.dark), { minHeight: 76, paddingLeft: 20, paddingRight: sp.s, borderRadius: radius.l, backgroundColor: c.card, flexDirection: 'row', alignItems: 'center', opacity: pressed ? 0.6 : 1 }]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T bold size="heading" tone={f.report ? 'yellow' : 'main'}>{f.flight}</T>
                    <T size="small" tone="soft">{f.route}{f.date ? `  ·  ${f.date}` : ''}{f.hasPdf ? '' : '  ·  text only'}{f.report ? <T size="small" bold tone="yellow">{`  ·  ${app.operator.safetyReport}`}</T> : null}</T>
                  </View>
                  <IconButton icon="remove" label={`Delete ${f.flight}`} color={c.text3} onPress={() => remove(f)} />
                </Pressable>
              ))}
            </View>
          ) : <T tone="soft" style={{ textAlign: 'center' }}>Imported flights appear here and open without a network.</T>}
        </View>
      </ScrollView>
      <SettingsSheet visible={settings} onClose={() => setSettings(false)} />
      <Sheet visible={paste} title="Paste OFP text" onClose={() => setPaste(false)}
        action={<Button kind="plain" label="Import" disabled={!text.trim()} style={{ paddingHorizontal: 0 }} onPress={() => { setPaste(false); void app.importText(text); setText(''); }} />}>
        <T size="small" tone="soft">Paste the whole flight plan. Import the PDF when you have it: only a PDF can be viewed under OFP.</T>
        <Field label="OFP text" value={text} onChange={setText} multiline textAlignVertical="top" style={{ minHeight: 320, fontFamily: mono, fontSize: 14 }} />
      </Sheet>
    </View>
  );
}
