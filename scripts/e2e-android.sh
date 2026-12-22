#!/bin/sh
# Installs the APK on the running emulator and runs the Maestro flows.
# On failure it prints crashes and JavaScript errors and keeps the full log.
set -eu
output=maestro-output
mkdir -p "$output"

adb logcat -G 16M
# Slow CI emulators show "System UI isn't responding" over the app.
adb shell settings put global hide_error_dialogs 1
adb install -r "$1"
adb logcat -c

if maestro test --debug-output "$output" .maestro; then
  exit 0
fi

adb logcat -d > "$output/logcat.txt" || true
echo "===== Native crashes ====="
adb logcat -d -b crash | tail -n 60 || true
echo "===== JavaScript and app errors ====="
grep -E "ReactNativeJS|AndroidRuntime|ANR in|evcompanion.*(died|crash)" "$output/logcat.txt" | tail -n 60 || true
exit 1
