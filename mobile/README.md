# ChemTrack Driver

Open `mobile/` in Android Studio or `iosApp/Driver.xcodeproj` in Xcode. Shared Kotlin code owns the driver screens, session, API models and trip actions. Platform entry points provide the HTTP engine, map web view and native launcher. The app uses Arabic or English, Noto Sans Arabic, the ChemTrack mark and the workspace light and dark palettes.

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

Use an assigned driver account. On a started trip, **GPS relay test** takes the provisioned token for the simulated `CT-IOT-DEMO` unit. The API checks the unit, driver, capture time and selected trip. Following a connection failure, retry in the same form to reuse the message ID. Operational trip actions and incident reports use the same APIs as the dashboard. Changing a password ends the session.

## iOS

Use the **Driver** Xcode scheme. The debug simulator connects to the same local HTTPS gateway. With the intended development simulator booted, trust the pilot CA inside that simulator using:

```sh
xcrun simctl keychain booted add-root-cert .secrets/mobile-tls/android-res/raw/local_ca.pem
```

Physical iOS and Android release builds use `https://chemtrack.optimistgm.xyz`. Deployment, signing and hardware integration are separate milestones. The project uses the [Kotlin direct Xcode integration](https://kotlinlang.org/docs/multiplatform/multiplatform-direct-integration.html).

## Device verification

The instrumented Android test consumes a one-use `gps-pilot-test.json` from the debug app's private cache. Its fields are `user`, `password`, `trip` and the simulated device `token`. Run the methods individually and provision a fresh fixture for each run. **driverWorkflow** signs in, opens the trip, sends a simulated reading and signs out. Set `disposable: true` only with a disposable backend and an assigned trip. That mode also starts and ends the trip, records a checkpoint, files an incident and changes the fixture password. **mapAndCheckpointPicker** opens the route, selects a position on the map and discards the draft. The fixture is removed when the test starts.
