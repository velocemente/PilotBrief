import Constants from 'expo-constants';
import { View } from 'react-native';
import createEngine from '../../core/generated/engine';
import { useApp } from '../state';
import { sp } from '../theme';
import { Badge, Button, Card, Row, Sheet, T } from '../ui';
import { LicenseEntry } from './LicenseEntry';
import { OperatorList, Preferences } from './SetupScreen';

const RULES_VERSION = createEngine().APP_VERSION;

export function SettingsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { settings, saveSettings, license, removeLicense } = useApp();
  if (!settings) return null;
  const l = license && license.status !== 'refused' ? license.license : null;
  return (
    <Sheet visible={visible} title="Settings" closeLabel="Done" onClose={onClose}>
      <Card title="License">
        {l ? (
          <>
            <Row label="Holder"><T>{l.holder}</T></Row>
            <Row label="Valid until"><T mono>{l.expires ?? 'No end date'}</T>{license!.status === 'expired' ? <Badge level="red" label="ENDED" /> : null}</Row>
            <Row label="Key number" last><T mono>{l.id}</T></Row>
            <Button kind="danger" label="Remove license key" onPress={() => void removeLicense()} />
          </>
        ) : (
          <View style={{ gap: sp.m }}>
            <T tone="soft" size="small">{settings.betaAccess ? 'This iPad uses beta access. You can enter a license key at any time.' : 'Enter a license key to import new flights.'}</T>
            <LicenseEntry />
          </View>
        )}
        {license?.status === 'expired' ? <View style={{ marginTop: sp.m }}><LicenseEntry /></View> : null}
      </Card>
      <OperatorList value={settings.operatorId} onChange={operatorId => saveSettings({ ...settings, operatorId })} />
      <Preferences value={settings} onChange={p => saveSettings({ ...settings, ...p })} />
      <T size="caption" tone="faint" style={{ textAlign: 'center' }}>{`PilotBrief ${Constants.expoConfig?.version ?? ''} · rules from web version ${RULES_VERSION}\nFlights stay on this iPad. Nothing is sent anywhere.`}</T>
    </Sheet>
  );
}
