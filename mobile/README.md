# ChemTrack Driver

Open `mobile/` in Android Studio or `iosApp/Driver.xcodeproj` in Xcode. Shared Kotlin code owns the driver screens, session, API models and trip actions. Platform entry points provide the HTTP engine, map web view and native launcher. The app uses Arabic or English, Noto Sans Arabic, the ChemTrack mark and the workspace light and dark palettes.

## Driver sign-in and stops

The mobile app always sends the driver role on sign-in. Update installed clients before signing in again. The server requires the role and verifies account membership. The web client starts with an empty role selection.

On an active trip the assigned driver can record a stop with a reason and resume it when ready. Both actions require connectivity. The server timestamps each action. GPS sharing and incident reporting stay available during a stop. Resume before recording a checkpoint or ending the trip.

## Pre-trip check

The assigned driver confirms rest, vehicle inspection, load security and document matching. All four boxes start unchecked. Starting requires connectivity and sends a single event with the checklist. The server revalidates transport credentials before accepting it. The driver and carrier can expand the saved checklist under the start time. Previously started trips have no inferred answers.

Update the Android client before using the new start action. Older clients cannot send the required checklist. The local debug build uses the USB gateway and the release build connects to the public service.

## Local Android pilot

Use JDK 21, Android SDK 37.1 and the Gradle wrapper. From the repository root, with the local Compose database already configured:

```sh
./infra/init-mobile-tls.sh
docker compose --profile mobile up -d --build api mobile-tls
adb -d reverse tcp:18092 tcp:18092
adb -d reverse tcp:8000 tcp:8000
(cd mobile && ./gradlew :androidApp:assembleDebug)
adb -d install -r mobile/androidApp/build/outputs/apk/debug/androidApp-debug.apk
adb -d shell am start -n om.chemtrack.driver.debug/om.chemtrack.driver.DriverActivity
```

Login, trip data and telemetry use HTTPS over USB. The debug APK trusts the local pilot CA for loopback only. The CA and service key live under the ignored `.secrets/mobile-tls/` directory. The embedded map loads the public map interface from the existing Maps-authorized loopback origin on port 8000. The app passes map data in a URL fragment, which is excluded from HTTP requests. Its native session and device credentials stay outside the map view. Repeat the two USB forwards after reconnecting a phone.

On a started trip, tap **Share my location** and grant location access while using the app. The phone sends timestamped location updates over HTTPS for that trip while the app is active, including while navigating its other screens. Leaving the app or locking the screen pauses collection. Returning resumes sharing in the same session. Stop sharing from the trip, finish the trip or log out to end it. Closing the process clears the opt-in. The driver and carrier maps label these positions **Driver phone**. Each sampled fix is saved in app-private storage before upload. While the app is in the foreground, it retries saved points for the signed-in account with their original timestamps and message IDs. Stopping sharing ends new collection. Pending points survive app restarts and sync when that account is connected again.

## iOS

Use the **Driver** Xcode scheme. The debug simulator connects to the same local HTTPS gateway. With the intended development simulator booted, trust the pilot CA inside that simulator using:

```sh
xcrun simctl keychain booted add-root-cert .secrets/mobile-tls/android-res/raw/local_ca.pem
```

Physical iOS and Android release builds use `https://chemtrack.optimistgm.xyz`. Deployment, signing and hardware integration are separate milestones. The project uses the [Kotlin direct Xcode integration](https://kotlinlang.org/docs/multiplatform/multiplatform-direct-integration.html).

## Device verification

The instrumented Android test consumes a one-use `gps-pilot-test.json` from the debug app's private cache. Its fields are `user`, `password`, `trip`. Run the methods individually and provision a fresh fixture for each run. **driverWorkflow** signs in, opens the trip, checks the location sharing control and signs out. Set `disposable: true` only with a disposable backend and an assigned trip. That mode also starts and ends the trip, records a checkpoint, files an incident and changes the fixture password. **mapAndCheckpointPicker** opens the route, selects a position on the map and discards the draft. The fixture is removed when the test starts.
