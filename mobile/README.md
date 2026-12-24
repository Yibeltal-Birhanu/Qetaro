# TeraHub for customers

Flutter app for Android and iOS. Customers can browse the verified Hawassa directory without an account. The app asks them to sign in or register when they review a booking. Appointment times use East Africa Time (UTC+3). The server determines availability, booking ownership, cancellation and rescheduling eligibility.

## Customer app preview

[View the TeraHub launch screen](screens/splash.png). The app renders the supplied 2.4-second clock animation locally and skips it when reduced motion is enabled.

Sample data is shown below. The four locally bundled [barbershop](https://images.unsplash.com/photo-1585747860715-2ba37e788b70), [salon](https://images.unsplash.com/photo-1560066984-138dadb4c035), [spa](https://images.unsplash.com/photo-1544161515-4ab6ce6db874) and [clinic](https://images.unsplash.com/photo-1505751172876-fa1923c5c528) photos from Unsplash illustrate categories. The app uses these as fallbacks until the business publishes photos in Dashboard → Gallery. Customers can tap a heart to save businesses, services and individual professionals. [Open the Favorites preview](screens/favorites.png).

| Explore | Service selection | Booking |
| --- | --- | --- |
| ![Explore businesses](screens/home.png) | ![Business profile](screens/profile.png) | ![Choose provider, date and time](screens/time.png) |

| Confirmation | Appointments | Account |
| --- | --- | --- |
| ![Confirmation and booking reference](screens/success.png) | ![Manage appointments](screens/visits.png) | ![Account and booking help](screens/account.png) |

## Hosted app

The app defaults to [the Render API](https://qetaro-api-1y6o.onrender.com/api/v1/health). Run `flutter run` to use the hosted service. The [website](https://qetaro.vercel.app) shares the same database. Use a local build for demo accounts and test data.

## Local development

Use the database setup in the [project README](../README.md). Run the Next.js API from the repository root in one terminal.

```powershell
npm run dev -- --hostname 127.0.0.1 --port 3078
```

If port 3078 already serves the updated app, use that instance. Start the Android emulator, then use another terminal.

```powershell
cd mobile
flutter pub get
flutter run --dart-define=QETARO_API_URL=http://10.0.2.2:3078
```

The command above uses the Android emulator's host alias. For the iOS simulator use `--dart-define=QETARO_API_URL=http://localhost:3078`. iOS requires Xcode on macOS. For a USB-connected Android device with debugging enabled, use a local port forward.

```powershell
adb reverse tcp:3078 tcp:3078
flutter run --dart-define=QETARO_API_URL=http://127.0.0.1:3078
```

Use local demo accounts only on HTTP. For a deployed server, supply the HTTPS origin without an API path via `--dart-define=QETARO_API_URL=https://your-host.example`. Non-debug builds require HTTPS. The app keeps the session token in platform secure storage, scoped to the configured origin. Configure distribution signing and verify on devices before publishing.

## Verification

From the repository root, `node scripts/customer-mobile.mjs` checks the seeded local API on port 3078, including rejection of staff logins. This check creates and ends a demo customer session and leaves bookings unchanged.

From this directory run `flutter analyze`, `flutter test` and `flutter build apk --debug`. The widget test runs the customer journey against a test double. The debug APK is written to `build/app/outputs/flutter-apk/app-debug.apk`.
