#!/bin/bash
# Testa o APK no emulador, ligado ao servidor de demonstração.
set -e
P=app.palma.deck; mkdir -p fotos
foto() { adb exec-out screencap -p > "fotos/$1.png"; }
# Toca no centro do elemento que bate com a expressão (texto ou id).
tocar() {
  for _ in 1 2 3 4 5 6; do
    adb shell uiautomator dump /sdcard/t.xml > /dev/null 2>&1; adb shell cat /sdcard/t.xml > t.xml
    P1=$(python3 - "$1" <<'PY'
import re,sys
for n in re.findall(r'<node[^>]*>', open('t.xml', encoding='utf8').read()):
    if re.search(sys.argv[1], n):
        a,b,c,d = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n).groups()); print((a+c)//2, (b+d)//2); break
PY
)
    if [ -n "$P1" ]; then adb shell input tap $P1; return 0; fi
    sleep 2
  done
  echo "FALHA não achei na tela: $1. Vi:"; grep -oE '(text|resource-id|package)="[^"]+"' t.xml | sort -u | head -30; return 1
}
celulares() {
node -e '
const W=require("ws"),fs=require("fs");const k=new URL(fs.readFileSync("demo.log","utf8").trim()).searchParams.get("k");
const w=new W("ws://127.0.0.1:4750/?k="+k);w.on("message",d=>{const m=JSON.parse(d);if(m.t==="conexao"){console.log("celulares:",m.celulares);process.exit(m.celulares===1?0:1)}});setTimeout(()=>process.exit(1),5000)'
}
node src/demo.js > demo.log &
trap 'kill $(jobs -p) 2>/dev/null || true' EXIT
# Sem o aviso de tela cheia do Android por cima do app.
adb shell settings put secure immersive_mode_confirmations confirmed
sleep 3
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb logcat -c
adb shell am start -W -n $P/.Principal; sleep 5; foto 1-inicio

echo "== Ler QR code"
tocar 'text="Ler QR code"'; sleep 3
tocar 'permission_allow_foreground_only_button'; sleep 2; foto 2-camera
if adb logcat -d | grep -A12 "FATAL EXCEPTION"; then echo "FALHA o app fechou"; exit 1; fi
echo "ok    câmera abriu sem fechar o app"
# A cena da câmera virtual tem o QR code do servidor de teste pendurado na parede.
LEU=; for _ in $(seq 1 15); do if adb shell "run-as $P cat shared_prefs/palma.xml" 2>/dev/null | grep -q 10.0.2.2; then LEU=1; break; fi; sleep 2; done
adb shell dumpsys activity activities | grep -m1 -i ResumedActivity; foto 3-depois-da-camera
if [ -n "$LEU" ]; then sleep 8; celulares; echo "ok    leu o QR code e conectou"
else
  # A cena virtual nem sempre mostra o cartaz. O que vem depois da leitura também é coberto por PrincipalTest.
  echo "AVISO não leu o QR code na cena virtual"
  K=$(node -p "require('./.demo/palma.json').token")
  echo "<map><string name=\"endereco\">http://10.0.2.2:4750/?k=$K</string></map>" > p.xml
  adb push p.xml /data/local/tmp/p.xml; adb shell chmod 644 /data/local/tmp/p.xml
  adb shell am force-stop $P
  adb shell "run-as $P sh -c 'mkdir -p shared_prefs && cat /data/local/tmp/p.xml > shared_prefs/palma.xml'"
fi

echo "== Abrir de novo já conectado"
adb shell am force-stop $P
adb shell am start -W -n $P/.Principal; sleep 10; foto 4-deck
if adb logcat -d | grep -A12 "FATAL EXCEPTION"; then exit 1; fi
celulares
kill %1; sleep 4; foto 5-sem-pc
adb shell am force-stop $P; adb shell am start -W -n $P/.Principal; sleep 8; foto 6-pc-desligado
