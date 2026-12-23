#!/bin/bash
# Installs the APK on the running emulator and walks through the app. Results show as notes on the check.
mkdir -p screens
adb install -r ALIGN.apk || { echo "::error title=Install::The APK did not install"; exit 1; }
# The emulator's own launcher can be slow after boot. Its "isn't responding" window must not cover the app.
adb shell settings put global hide_error_dialogs 1
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null
sleep 20
adb logcat -c
status=0
for flow in first-day saved camera; do
  if "$HOME/.maestro/bin/maestro" test --no-ansi ".maestro/$flow.yaml" > "screens/$flow.log" 2>&1; then
    echo "::notice title=$flow::passed"
  else
    status=1
    adb exec-out screencap -p > "screens/$flow-failed.png"
    echo "::error title=$flow::$( (grep -aE 'FAILED|not visible|Element|Assert' "screens/$flow.log" | head -8; "$HOME/.maestro/bin/maestro" hierarchy 2>/dev/null | grep -oE '"(text|accessibilityText)" *: *"[^"]+"' | cut -d: -f2- | sort -u | head -40) | tr '\n' '|' | head -c 3000)"
  fi
done
crash=$(adb logcat -d | grep -aE 'FATAL EXCEPTION|ReactNativeJS.*(Error|Exception)|AndroidRuntime.*Exception' | head -5 | tr '\n' '|' | head -c 2000)
if [ -n "$crash" ]; then echo "::error title=Crash::$crash"; status=1; fi
adb logcat -d > screens/logcat.txt
mv ./*.png screens/ 2>/dev/null
exit $status
