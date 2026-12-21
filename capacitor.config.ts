import type { CapacitorConfig } from '@capacitor/cli';
import { readFileSync } from 'node:fs';

// While .env.android points at a plain-http dev server, the Android app (served
// over https) may call it. Once it points at an https server, that is switched off.
const androidApi = (() => { try { return /VITE_API_URL=(\S+)/.exec(readFileSync(process.env.BANDWAGON_RELEASE ? '.env.release' : '.env.android', 'utf8'))?.[1] ?? ''; } catch { return ''; } })();

// The iPhone app. appId must be unique on the App Store and match the
// bundle ID you register in your Apple Developer account (see IOS.md).
const config: CapacitorConfig = {
  appId: 'com.bandwagon.crawl',
  appName: 'Bandwagon',
  webDir: 'dist',
  backgroundColor: '#F7E8D3',
  ios: { contentInset: 'never' },
  android: { allowMixedContent: androidApi.startsWith('http://') },
};

export default config;
