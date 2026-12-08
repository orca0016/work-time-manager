#!/usr/bin/env bash
# ساخت APK روی کامپیوتر خودت (نیاز: Node 24+، JDK 21 و Android SDK 37)
set -euo pipefail

npm ci
npm run check

if [ -d android ]; then
  npx cap sync android
else
  npx cap add android
fi

(
  cd android
  ./gradlew assembleDebug
)

echo "APK: android/app/build/outputs/apk/debug/app-debug.apk"
