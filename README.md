# Urban Outlaw State

3D open-world Android action game built with Three.js and Jetpack Compose (`com.dakinora.urbanoutlawstate`).

## Install APK from GitHub

1. Open the repository **Actions** tab on GitHub and select the latest **Build Android APK** workflow run (or download from **Releases** when a `v*` tag is pushed).
2. Download the **UrbanOutlawState-debug-apk** artifact (contains `UrbanOutlawState-debug.apk`).
3. Transfer or download `UrbanOutlawState-debug.apk` onto your Android device (Android 7.0 / API 24 or newer).
4. Open the `.apk` file and allow **Install unknown apps** for your browser or file manager when prompted, then tap **Install**.

## Build Locally

Requirements: JDK 21, Android SDK, and Node.js 20+ (only needed if modifying `web_src/`).

1. Restore the signing keystore used by `debug` builds:
   ```bash
   base64 -d debug.keystore.base64 > debug.keystore
   ```
2. Optional — if you edited files in `web_src/`, rebuild the bundled Three.js assets:
   ```bash
   npm install
   npm run build:www
   ```
3. Build the installable APK:
   ```bash
   ./gradlew assembleDebug
   ```
   The generated APK is written to `app/build/outputs/apk/debug/app-debug.apk`.
