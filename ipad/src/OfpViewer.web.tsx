// Only for checking the screens in a browser; the app runs on iPad.
import { Text, View } from 'react-native';
import type { OfpViewerProps } from './OfpViewer';

export function OfpViewer({ style }: OfpViewerProps) {
  return <View style={[style, { alignItems: 'center', justifyContent: 'center' }]}><Text>The OFP is shown on iPad.</Text></View>;
}
