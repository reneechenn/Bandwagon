# Bandwagon on iPhone

The iPhone app is the same React code, wrapped with Capacitor 8. The Xcode project is in `ios/`.

## Try it in the simulator

1. Point the terminal at Xcode (once; it asks for your Mac password):
   `sudo xcode-select -s /Applications/Xcode.app`
2. Keep the dev server running (`npm run dev`, or the preview in the Claude app), so the crew server is up at `localhost:5174`.
3. Build the web app into the iOS project: `npm run ios`
4. Open it in Xcode: `npm run ios:open`. Pick an iPhone simulator at the top and press ▶.

Run `npm run ios` again after every change to the app.

## How the app finds the server

In a browser, the app talks to the server it was loaded from. Inside the iPhone app it can't, so the address is set when the app is built, in `.env.ios`:

```
VITE_API_URL=http://localhost:5174
```

`localhost` only works in the simulator on this Mac. **For a real phone, TestFlight or the App Store, change it to your hosted server's https address**, then run `npm run ios` again.

## What's set up

- `capacitor.config.ts`: app name **Bandwagon**, bundle ID `com.bandwagon.crawl`.
- Permission messages iPhone shows people: camera (dare proof), location (bars nearby), saving to Photos (photo strip).
- Portrait only, iPhone only (no iPad layout to review).
- Vibration uses the iPhone's haptics (`@capacitor/haptics`). Sharing uses the iPhone share sheet.
- The server accepts requests from the app (CORS). Logins use a token, not cookies.

## Still to do before the App Store

1. **Host the crew server** (Render, Railway, Fly.io…) on https, and move `server-data/db.json` to a real database. Put its address in `.env.ios`.
2. **Apple Developer Program** ($99/year): developer.apple.com/programs.
3. **Bundle ID:** register one in your developer account. If `com.bandwagon.crawl` is taken, pick your own, and change it in `capacitor.config.ts` and in Xcode (App target → Signing & Capabilities). Choose your team there too.
4. **App icon:** a 1024×1024 PNG, added in Xcode under App → Assets → AppIcon. Right now it's Capacitor's placeholder.
5. **In-app requirements:** report and block users, delete account, responsible-drinking wording.
6. **Privacy policy** page (a URL), screenshots, description, age rating 18+.
7. In Xcode: Product → Archive → Distribute App → App Store Connect. Test with TestFlight, then submit for review.
