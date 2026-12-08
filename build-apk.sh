#!/usr/bin/env bash
# ساخت APK روی کامپیوتر خودت (نیاز: Node 20+، JDK 17 یا 21 و Android SDK)
set -e
npm install
npm run build
[ -d android ] || npx cap add android

# --- اصلاح خودکار نسخه Kotlin (حل خطای kotlin()) ---
BUILD_GRADLE="android/build.gradle"
# بررسی اینکه فایل وجود دارد و خطای kotlin_version در آن هست یا خیر
if [ -f "$BUILD_GRADLE" ] && grep -q "ext.kotlin_version" "$BUILD_GRADLE"; then
  # نسخه را به 1.9.25 تغییر می‌دهد (نسخه‌ای که با Gradle 8.11.1 سازگار است)
  sed -i.bak "s/ext.kotlin_version = .*/ext.kotlin_version = '1.9.25'/" "$BUILD_GRADLE"
  echo "✅ نسخه Kotlin در $BUILD_GRADLE به 1.9.25 تغییر یافت."
fi
# -------------------------------------------------

# مجوزهای اعلان (فقط یک‌بار اضافه می‌شود)
if ! grep -q POST_NOTIFICATIONS android/app/src/main/AndroidManifest.xml; then
  sed -i 's#</manifest>#    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />\n</manifest>#' android/app/src/main/AndroidManifest.xml
fi
npx cap sync android
cd android && ./gradlew assembleDebug
echo "APK: android/app/build/outputs/apk/debug/app-debug.apk"