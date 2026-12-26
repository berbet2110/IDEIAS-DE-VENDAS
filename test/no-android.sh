#!/bin/bash
# Testa o APK no emulador, ligado ao servidor de demonstração.
set -e
P=app.palma.deck; mkdir -p fotos
foto() { adb exec-out screencap -p > "fotos/$1.png"; }
npm run -s demo > demo.log & sleep 3
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n $P/.Principal; sleep 8; foto 1-inicio
adb shell am force-stop $P
K=$(node -p "require('./.demo/palma.json').token")
echo "<map><string name=\"endereco\">http://10.0.2.2:4750/?k=$K</string></map>" > p.xml
adb push p.xml /data/local/tmp/p.xml && adb shell chmod 644 /data/local/tmp/p.xml
adb shell "run-as $P sh -c 'mkdir -p shared_prefs && cat /data/local/tmp/p.xml > shared_prefs/palma.xml'"
adb shell am start -W -n $P/.Principal; sleep 15; foto 2-deck
adb logcat -d | grep -iE "chromium|AndroidRuntime" | tail -20 || true
node -e '
const W=require("ws"),fs=require("fs");const k=new URL(fs.readFileSync("demo.log","utf8").trim()).searchParams.get("k");
const w=new W("ws://127.0.0.1:4750/?k="+k);w.on("message",d=>{const m=JSON.parse(d);if(m.t==="conexao"){console.log("celulares:",m.celulares);process.exit(m.celulares===1?0:1)}});setTimeout(()=>process.exit(1),5000)'
kill %1; pkill -f src/demo.js || true; sleep 4; foto 3-sem-pc
adb shell am force-stop $P; adb shell am start -W -n $P/.Principal; sleep 8; foto 4-pc-desligado
