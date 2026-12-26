import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { View } from 'react-native';
import type { License } from '../../core/license';
import { useApp } from '../state';
import { sp } from '../theme';
import { Button, Field, T } from '../ui';

export function LicenseEntry({ onAccepted }: { onAccepted?: (r: { license: License }) => void }) {
  const { enterLicense } = useApp();
  const [text, setText] = useState('');
  const [reason, setReason] = useState('');
  const check = async (key: string) => {
    const r = await enterLicense(key);
    if (r.status === 'refused') setReason(r.reason);
    else if (r.status === 'expired') setReason(`This license ended on ${r.license.expires}. Your saved flights still open, but new flights need a current key.`);
    else { setReason(''); setText(''); onAccepted?.(r); }
  };
  return (
    <View style={{ gap: sp.m }}>
      <Field label="License key" placeholder="PB1…" value={text} multiline autoCapitalize="none" onChange={t => { setText(t); setReason(''); }} style={{ minHeight: 96 }} />
      {reason ? <T size="small" tone="red" accessibilityLiveRegion="polite">{reason}</T> : null}
      <View style={{ flexDirection: 'row', gap: sp.m }}>
        <Button kind="soft" icon="paste" label="Paste" style={{ flex: 1 }} onPress={async () => { const t = await Clipboard.getStringAsync(); setText(t); if (t.trim()) await check(t); }} />
        <Button label="Check key" disabled={!text.trim()} style={{ flex: 1 }} onPress={() => void check(text)} />
      </View>
    </View>
  );
}
