import type { ExpoConfig } from 'expo/config';

// beta: TestFlight builds, unlocked by a license key or by beta access.
// store: the App Store version. Individuals must be able to buy inside the app there (guideline 3.1.1),
// which is not built yet, so a store build stops here instead of shipping without a way to pay.
const channel = process.env.EXPO_PUBLIC_CHANNEL ?? 'beta';
if (channel === 'store') throw new Error('The App Store version needs in-app purchase, which is not built yet.');
if (channel !== 'beta') throw new Error(`EXPO_PUBLIC_CHANNEL is "${channel}"; use beta or store.`);

const config: ExpoConfig = {
  name: 'PilotBrief',
  slug: 'pilotbrief',
  version: '0.1.0',
  scheme: 'pilotbrief',
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  platforms: ['ios', 'web'],
  ios: {
    bundleIdentifier: process.env.PB_BUNDLE_ID ?? 'com.pilotbrief.app',
    buildNumber: process.env.PB_BUILD_NUMBER ?? '1',
    supportsTablet: true,
    config: { usesNonExemptEncryption: false },   // it only checks signatures
    infoPlist: {
      // "Open in PilotBrief" from Mail, Files or the browser.
      CFBundleDocumentTypes: [{
        CFBundleTypeName: 'Flight plan (PDF)', CFBundleTypeRole: 'Viewer',
        LSHandlerRank: 'Alternate', LSItemContentTypes: ['com.adobe.pdf'],
      }],
      LSSupportsOpeningDocumentsInPlace: false,
    },
    privacyManifests: { NSPrivacyTracking: false, NSPrivacyCollectedDataTypes: [] },
  },
  plugins: [
    'expo-sqlite', 'expo-secure-store',
    // Only while the app is in use, never in the background.
    ['expo-location', {
      locationWhenInUsePermission: 'When you turn on FCIR/ASAP, PilotBrief records your position with the time. It stays on this iPad.',
      locationAlwaysPermission: false, locationAlwaysAndWhenInUsePermission: false,
      motionUsagePermission: false, locationFullAccuracyPermission: false,
    }],
    ['expo-build-properties', { ios: { deploymentTarget: '17.0' } }],
  ],
};
export default config;
