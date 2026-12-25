// Only for checking the screens in a browser; the app runs on iPad.
import { Text, View } from 'react-native';
import type { OfpViewerProps } from './OfpViewer';

export function OfpViewer({ style, uri }: OfpViewerProps) {
  return <View testID="ofp-pdf" accessibilityLabel={uri} style={[style, { alignItems: 'center', justifyContent: 'center' }]}><Text>Browser check only. On iPad the original PDF is shown here.</Text></View>;
}
