import { StatusBar } from 'expo-status-bar';
import { Alert, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useEffect } from 'react';
import { FlightScreen } from './src/screens/FlightScreen';
import { FlightsScreen } from './src/screens/FlightsScreen';
import { UnreadPdfScreen } from './src/screens/PdfPages';
import { SetupScreen } from './src/screens/SetupScreen';
import { AppProvider, useApp } from './src/state';
import { ThemeProvider, useColors } from './src/theme';

export default function App() {
  return <SafeAreaProvider><AppProvider><Themed /></AppProvider></SafeAreaProvider>;
}
function Themed() {
  const { settings } = useApp();
  return <ThemeProvider appearance={settings?.appearance ?? 'system'}><Root /></ThemeProvider>;
}
function Root() {
  const { settings, open, unreadPdf, problem, clearProblem } = useApp();
  const c = useColors();
  useEffect(() => {
    if (!problem) return;
    if (Platform.OS === 'web') { console.warn(problem); clearProblem(); return; }
    Alert.alert('PilotBrief', problem, [{ text: 'OK', onPress: clearProblem }]);
  }, [problem, clearProblem]);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      {!settings ? <SetupScreen /> : unreadPdf ? <UnreadPdfScreen {...unreadPdf} /> : open ? <FlightScreen key={open.row.id} open={open} /> : <FlightsScreen />}
    </View>
  );
}
