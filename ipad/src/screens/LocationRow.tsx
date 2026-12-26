import * as Location from 'expo-location';
import { Linking } from 'react-native';
import type { Operator } from '../../core/operators';
import { Button, Row, T } from '../ui';

// Optional, so that the system question does not come up for the first time during an event.
export function LocationRow({ operator }: { operator: Operator }) {
  const [permission, ask] = Location.useForegroundPermissions();
  return (
    <Row label={`Location for ${operator.safetyReport}`} note="Used only when you turn it on. It stays on this iPad.">
      {!permission ? null : permission.granted ? <T tone="soft">Allowed</T>
        : permission.canAskAgain ? <Button kind="soft" label="Set up" onPress={() => void ask()} />
        : <Button kind="soft" label="Off, open Settings" onPress={() => void Linking.openSettings()} />}
    </Row>
  );
}
