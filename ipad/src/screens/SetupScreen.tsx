// First start: license, then the operator and two preferences. Two short steps, both changeable later.
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { operatorById, OPERATORS } from '../../core/operators';
import type { Settings } from '../storage.types';
import { useApp } from '../state';
import { radius, sp, useColors } from '../theme';
import { Button, Card, Icon, Row, Segmented, Stepper, T } from '../ui';
import { LocationRow } from './LocationRow';
import { LicenseEntry } from './LicenseEntry';

export function SetupScreen() {
  const { license, saveSettings } = useApp();
  const c = useColors();
  const inset = useSafeAreaInsets();
  const [beta, setBeta] = useState(false);
  const [step, setStep] = useState<'license' | 'operator'>(license?.status === 'valid' ? 'operator' : 'license');
  const licensed = license && license.status !== 'refused' ? license.license.operator : null;
  const [draft, setDraft] = useState<Omit<Settings, 'betaAccess'>>({ operatorId: licensed ?? OPERATORS[0].id, restBufferMins: OPERATORS[0].restBufferMins, appearance: 'system' });
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: sp.xl, paddingTop: inset.top + sp.xl }}>
        <View style={{ width: '100%', maxWidth: 560, gap: sp.xl }}>
          <View style={{ gap: sp.s }}>
            <T size="title" bold accessibilityRole="header" style={{ color: c.brand }}>PilotBrief</T>
            <T tone="soft">{step === 'license' ? 'Enter your license key. The key is checked on this iPad, so no network is needed.' : 'Choose your operator. You can change all of this later in Settings.'}</T>
          </View>
          {step === 'license' ? (
            <>
              <LicenseEntry onAccepted={r => {
                if (OPERATORS.some(o => o.id === r.license.operator)) setDraft(d => ({ ...d, operatorId: r.license.operator }));
                setStep('operator');
              }} />
              <Button kind="plain" label="Continue with beta access" onPress={() => { setBeta(true); setStep('operator'); }} />
            </>
          ) : (
            <>
              <OperatorList value={draft.operatorId} onChange={o => setDraft(d => ({ ...d, operatorId: o, restBufferMins: OPERATORS.find(x => x.id === o)!.restBufferMins }))} />
              <Preferences value={draft} onChange={p => setDraft(d => ({ ...d, ...p }))} />
              <Button label="Start using PilotBrief" onPress={() => saveSettings({ ...draft, betaAccess: beta })} />
              <Button kind="plain" label="Back" onPress={() => { setBeta(false); setStep('license'); }} />
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function OperatorList({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const c = useColors();
  return (
    <Card title="Operator" flush>
      {OPERATORS.map(o => (
        <Pressable key={o.id} onPress={() => onChange(o.id)} accessibilityRole="radio" accessibilityState={{ checked: o.id === value }}
          style={{ minHeight: 56, margin: sp.s, marginTop: 0, paddingHorizontal: sp.s, borderRadius: radius.s, flexDirection: 'row', alignItems: 'center', backgroundColor: o.id === value ? c.tintFill : 'transparent' }}>
          <T bold={o.id === value} style={{ flex: 1 }}>{o.name}</T>
          {o.id === value ? <Icon name="done" /> : null}
        </Pressable>
      ))}
    </Card>
  );
}

export function Preferences({ value, onChange }: { value: Pick<Settings, 'operatorId' | 'restBufferMins' | 'appearance'>; onChange: (p: Partial<Settings>) => void }) {
  return (
    <Card title="Preferences">
      <Row label="Crew rest ends before landing">
        <Stepper label="time before landing" value={value.restBufferMins} unit="min" step={10} onChange={v => { if (v >= 0 && v <= 180) onChange({ restBufferMins: v }); }} />
      </Row>
      <LocationRow operator={operatorById(value.operatorId) ?? OPERATORS[0]} />
      <Row label="Appearance" last>
        <View style={{ width: 300, maxWidth: '100%' }}>
          <Segmented value={value.appearance} onChange={appearance => onChange({ appearance })}
            options={[{ value: 'system', label: 'As iPad' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
        </View>
      </Row>
    </Card>
  );
}
