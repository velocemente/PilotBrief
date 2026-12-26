// An uploaded PDF is only ever shown here: the file as it was received, in Apple's PDF reader. Text the app has
// taken out of a PDF never stands in for it; when the file cannot be opened, that is said.
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OfpViewer, type OfpViewerRef } from '../OfpViewer';
import { useApp } from '../state';
import { radius, sp, useColors } from '../theme';
import { IconButton, ScreenHead, T } from '../ui';

export function PdfMessage({ text }: { text: string }) {
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: sp.xl }}><T tone="soft" style={{ textAlign: 'center' }}>{text}</T></View>;
}

export function PdfPages({ uri, pills = [], failedText }: { uri: string; pills?: { label: string; pageNum: number }[]; failedText: string }) {
  const c = useColors();
  const viewer = useRef<OfpViewerRef>(null);
  const [at, setAt] = useState<{ page: number; of: number } | null>(null);
  const [failed, setFailed] = useState(false);
  if (failed) return <PdfMessage text={failedText} />;
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: sp.s, padding: sp.s }}>
          {pills.map((p, i) => (
            <Pressable key={i} onPress={() => void viewer.current?.goTo(p.pageNum)} accessibilityRole="button" accessibilityLabel={`${p.label}, page ${p.pageNum}`}
              style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', paddingHorizontal: sp.l, borderRadius: radius.l + 6, backgroundColor: c.fill, opacity: pressed ? 0.6 : 1 })}>
              <T size="small" bold tone="tint">{p.label}</T>
            </Pressable>
          ))}
        </ScrollView>
        {at ? <T size="caption" tone="soft" mono style={{ paddingHorizontal: sp.s }}>{at.page} / {at.of}</T> : null}
        <IconButton icon="find" label="Find in OFP" onPress={() => void viewer.current?.find()} />
      </View>
      <OfpViewer ref={viewer} uri={uri} style={{ flex: 1 }} onPage={e => setAt(e.nativeEvent)} onFail={() => setFailed(true)} />
    </View>
  );
}

// A PDF the app could not turn into a briefing can still be read.
export function UnreadPdfScreen({ uri, reason }: { uri: string; reason: string }) {
  const { closeUnreadPdf } = useApp();
  const inset = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, paddingBottom: inset.bottom }}>
      <ScreenHead title="PDF without a briefing" left={<IconButton icon="back" label="All flights" onPress={closeUnreadPdf} />} />
      <View style={{ paddingHorizontal: sp.l, paddingVertical: sp.m, gap: sp.xs }}>
        <T bold tone="red">{reason}</T>
        <T size="small" tone="soft">You can read the PDF here. It is not saved in PilotBrief.</T>
      </View>
      <PdfPages key={uri} uri={uri} failedText="This file could not be opened as a PDF either. Get the OFP again." />
    </View>
  );
}
