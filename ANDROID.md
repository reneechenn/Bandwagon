# Bandwagon on Android

The same React code, wrapped with Capacitor 8. The Android Studio project is in `android/`. For iPhone, see `IOS.md`.

## Try it in the emulator

1. Install **Android Studio** (free): developer.android.com/studio. Open it once and let it download the Android SDK.
2. In Android Studio, open **Device Manager** and create a phone emulator (any recent Pixel is fine).
3. Keep the dev server running (`npm run dev`, or the preview in the Claude app).
4. Build the web app into the Android project: `npm run android`
5. Open it: `npm run android:open`. Wait for Gradle to finish, pick the emulator, and press ▶.

Run `npm run android` again after every change to the app.

## How the app finds the server

The address is set in `.env.android`:

```
VITE_API_URL=http://10.0.2.2:5174
```

`10.0.2.2` is how the Android emulator reaches this Mac. **For a real phone or Google Play, change it to your hosted server's https address**, then run `npm run android` again.

While that address is plain `http://`, the app is allowed to call it. Once it's `https://`, that permission switches off by itself (see `capacitor.config.ts`), and `network_security_config.xml` only ever allows plain http to `10.0.2.2` and `localhost`.

## What's set up

- App name **Bandwagon**, package ID `com.bandwagon.crawl` (the same as iPhone).
- Permissions: camera (dare proof) and location (bars near me). Android asks people the first time each one is used.
- Portrait only.
- Vibration through `@capacitor/haptics`.
- Sharing: Android's web view has no share sheet, so the app has its own small share helper (`android/app/src/main/java/com/bandwagon/crawl/BandwagonSharePlugin.java`) for invites and the photo strip.

## Still to do before Google Play

1. **Host the crew server** on https and put its address in `.env.android`. This is the same server as for iPhone.
2. **Google Play developer account**: $25 once, plus ID verification (play.google.com/console).
3. **App icon**: in Android Studio, right-click `app/res` → New → Image Asset.
4. **Signed release**: Build → Generate Signed App Bundle → Android App Bundle (.aab). Keep the signing key safe. You need the same key for every update.
5. **Closed test**: new personal accounts need at least 12 testers for 14 days in a row before going public.
6. In Play Console: store listing, privacy policy URL, content rating questionnaire (alcohol: adults only), data safety form. Then submit.
