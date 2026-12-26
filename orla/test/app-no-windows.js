// Abre o app empacotado, confere a barra e depois o mata à força: a barra do Windows precisa voltar.
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const ps = (...a) => execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', ...a], { encoding: 'utf8' });
const olhar = () => JSON.parse(ps('-File', path.join(__dirname, 'espiao.ps1')));
(async () => {
  let ruim = 0; const ver = (n, ok, x) => { console.log(ok ? 'ok   ' : 'FALHA', n, JSON.stringify(x)); if (!ok) ruim = 1; };
  const antes = olhar(); console.log('antes', antes);
  const p = spawn(path.resolve(process.argv[2]), ['--remote-debugging-port=9333'], { stdio: 'inherit' });
  let telas = [], d;
  for (let i = 0; i < 30; i++) { await dormir(1000); try { telas = (await (await fetch('http://127.0.0.1:9333/json')).json()).filter((t) => t.type === 'page'); } catch {} d = olhar(); if (telas.length >= 4 && !d.visivel) break; }
  ver('abre as telas', telas.length >= 4, telas.map((t) => t.url.split('/').pop()));
  ver('esconde a barra do Windows', !d.visivel, d);
  await dormir(12000); // tempo de listar os apps
  const perguntar = (tela, js) => new Promise((ok) => { const w = new WebSocket(telas.find((t) => t.url.includes(tela)).webSocketDebuggerUrl); w.onopen = () => w.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: js, returnByValue: true } })); w.onmessage = (m) => { ok(JSON.parse(m.data).result.result.value); w.close(); }; });
  const dock = await perguntar('dock', `({ botoes: [...document.querySelectorAll('.b')].map(b => b.getAttribute('aria-label')), imagens: [...document.images].filter(i => i.naturalWidth).length, vidro: !!document.querySelector('#dock.vidro canvas') })`);
  ver('a dock tem botões', dock.botoes.length > 2, dock); ver('o vidro está ligado', dock.vidro, dock.vidro);
  const menu = await perguntar('menu', `document.querySelectorAll('.app').length`); ver('o menu lista os apps', menu > 5, menu);
  ps('-Command', `Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $r = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $b = New-Object Drawing.Bitmap $r.Width, $r.Height; [Drawing.Graphics]::FromImage($b).CopyFromScreen(0, 0, 0, 0, $b.Size); $b.Save("$pwd/dist/foto.png")`);
  ver('continua aberto', p.exitCode === null, p.exitCode);
  execFileSync('taskkill', ['/f', '/im', 'Orla.exe']); await dormir(3000);
  const f = olhar(); ver('morto à força, a barra volta', f.visivel === antes.visivel && f.area === antes.area, f);
  process.exit(ruim);
})().catch((e) => { console.log('FALHA', e); process.exit(1); });
