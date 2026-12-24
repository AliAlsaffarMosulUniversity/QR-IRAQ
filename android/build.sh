#!/bin/bash
# يبني download/QR-IRAQ.apk على أوبنتو. الحزم المطلوبة:
#   apt install default-jdk aapt apksigner zipalign dalvik-exchange libandroid-23-java
# مفتاح التوقيع لا يُحفظ في المستودع: KEYSTORE=مسار الملف  KSPASS=كلمة المرور
set -euo pipefail
cd "$(dirname "$0")"; R=$(cd .. && pwd); T=$(mktemp -d); JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
mkdir -p "$T/a/icons" "$T/c" "$T/g"
cp "$R"/{index.html,style.css,app.js,jsqr.js,manifest.webmanifest} "$T/a/"; cp -r "$R/fonts" "$T/a/"; cp "$R"/icons/{icon.svg,icon-180.png} "$T/a/icons/"
aapt package -f -m -J "$T/g" -M AndroidManifest.xml -S res -A "$T/a" -I "$JAR" -F "$T/u.apk"
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath "$JAR" -d "$T/c" $(find src "$T/g" -name '*.java')
dalvik-exchange --dex --min-sdk-version=23 --output="$T/classes.dex" "$T/c"
(cd "$T" && aapt add u.apk classes.dex >/dev/null)
zipalign -f 4 "$T/u.apk" "$T/z.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KSPASS --out "$R/download/QR-IRAQ.apk" "$T/z.apk"
rm -rf "$T" "$R/download/QR-IRAQ.apk.idsig"; ls -la "$R/download/QR-IRAQ.apk"
