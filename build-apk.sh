#!/usr/bin/env bash
# ساخت APK روی کامپیوتر خودت (نیاز: Node 20+، JDK 17 یا 21 و Android SDK)
set -e
npm install
npm run build
[ -d android ] || npx cap add android
# مجوزهای اعلان (فقط یک‌بار اضافه می‌شود)
if ! grep -q POST_NOTIFICATIONS android/app/src/main/AndroidManifest.xml; then
  sed -i 's#</manifest>#    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />\n</manifest>#' android/app/src/main/AndroidManifest.xml
fi
npx cap sync android
cd android && ./gradlew assembleDebug
echo "APK: android/app/build/outputs/apk/debug/app-debug.apk"
