import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.chaserun',
  appName: 'Chase',
  webDir: 'dist',
  backgroundColor: '#fff8f3',
  android: {
    // Keeps background location updates flowing past Android's 5-minute WebView throttle
    // (see @capacitor-community/background-geolocation README).
    useLegacyBridge: true,
  },
};

export default config;
