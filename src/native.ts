// Running as the iPhone app (Capacitor) vs. in a browser.
// In a browser the crew server is the page's own host. In the app the page
// is served from inside the phone, so the server's address has to be given at
// build time in VITE_API_URL (see .env.ios and IOS.md).
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

export const isNative = Capacitor.isNativePlatform();
const isAndroid = Capacitor.getPlatform() === 'android';

// Android's web view has no share sheet; the app's own helper opens one
// (android/app/src/main/java/com/bandwagon/crawl/BandwagonSharePlugin.java).
const AndroidShare = registerPlugin<{
  text(o: { title: string; text: string }): Promise<void>;
  image(o: { data: string; name: string; type: string; title: string }): Promise<void>;
}>('BandwagonShare');

const BASE = String(import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

/** Full address of an API path, e.g. api('/api/login'). */
export const api = (path: string) => BASE + path;

/** Address of the live connection. */
export function wsUrl() {
  if (BASE) return BASE.replace(/^http/, 'ws') + '/ws/crew';
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}/ws/crew`;
}

/** A tap of the phone's vibration motor. */
export function tap(ms: number | number[]) {
  if (isNative) {
    const long = (Array.isArray(ms) ? ms.reduce((a, b) => a + b, 0) : ms) > 30;
    Haptics.impact({ style: long ? ImpactStyle.Heavy : ImpactStyle.Light }).catch(() => {});
    return;
  }
  navigator.vibrate?.(ms);
}

/** The phone's share sheet with some text. Returns false if there is none. */
export async function shareText(title: string, text: string) {
  if (isAndroid) { await AndroidShare.text({ title, text }); return true; }
  if (navigator.share) { await navigator.share({ title, text }); return true; }
  return false;
}

/** True where images go through shareImage() instead of the web share sheet. */
export const sharesImagesNatively = isAndroid;

/** The phone's share sheet with an image (photo strip, story). Android only. */
export async function shareImage(blob: Blob, name: string, title: string) {
  const data = await new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });
  await AndroidShare.image({ data, name, type: blob.type || 'image/png', title });
}
