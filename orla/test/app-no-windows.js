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
  const perguntar = (tela, js) => new Promise((ok, nao) => { setTimeout(() => nao(new Error('sem resposta: ' + tela + ' ' + js.slice(0, 50))), 10000).unref(); const w = new WebSocket(telas.find((t) => t.url.includes(tela)).webSocketDebuggerUrl); w.onopen = () => w.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: js, returnByValue: true } })); w.onmessage = (m) => { ok(JSON.parse(m.data).result.result.value); w.close(); }; });
  const dock = await perguntar('dock', `({ botoes: [...document.querySelectorAll('.b')].map(b => b.getAttribute('aria-label')), imagens: [...document.images].filter(i => i.naturalWidth).length, vidro: !!document.querySelector('#dock.vidro canvas') })`);
  ver('a dock tem botões', dock.botoes.length > 2, dock); ver('o vidro está ligado', dock.vidro, dock.vidro);
  const menu = await perguntar('menu', `document.querySelectorAll('.app').length`); ver('o menu lista os apps', menu > 5, menu);
  // Com um app maximizado, ele usa a tela toda e a dock só volta com o mouse embaixo.
  const mouse = (x, y) => ps('-Command', `Add-Type -AssemblyName System.Windows.Forms; [Windows.Forms.Cursor]::Position = New-Object Drawing.Point ${x}, ${y}`);
  const oculta = () => perguntar('dock', `document.body.classList.contains('oculta')`);
  const tela = JSON.parse(ps('-Command', `Add-Type -AssemblyName System.Windows.Forms; $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; "[$($b.Width),$($b.Height)]"`));
  mouse(300, 200); await perguntar('ajustes', 'setTimeout(() => window.close(), 300); 1'); await dormir(1500);
  ver('na área de trabalho a dock aparece', (await oculta()) === false);
  ps('-Command', 'Start-Process msinfo32'); await dormir(6000);
  const jan = JSON.parse(ps('-File', path.join(__dirname, 'espiao.ps1'), '-Programa', 'msinfo32'));
  ver('o app maximizado usa a tela toda abaixo da barra de cima', jan.maximizada && jan.r >= tela[0] && jan.b >= tela[1] && jan.t <= 30 && jan.t > 0, { jan, tela });
  ver('a dock some', (await oculta()) === true);
  mouse(tela[0] / 2, tela[1] - 1); await dormir(900); ver('mouse embaixo: a dock aparece', (await oculta()) === false);
  mouse(tela[0] / 2, tela[1] - 40); await dormir(1200); ver('mouse na dock: ela fica', (await oculta()) === false);
  mouse(300, 200); await dormir(1500); ver('mouse longe: ela some de novo', (await oculta()) === true);
  ps('-Command', 'Stop-Process -Name msinfo32 -Force'); await dormir(2000); ver('fechou o app: a dock volta', (await oculta()) === false);
  ps('-Command', `Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $r = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $b = New-Object Drawing.Bitmap $r.Width, $r.Height; [Drawing.Graphics]::FromImage($b).CopyFromScreen(0, 0, 0, 0, $b.Size); $b.Save("$pwd/dist/foto.png")`);
  ver('continua aberto', p.exitCode === null, p.exitCode);
  execFileSync('taskkill', ['/f', '/im', 'Orla.exe']); await dormir(3000);
  const f = olhar(); ver('morto à força, a barra volta', f.visivel === antes.visivel && f.area === antes.area, f);
  process.exit(ruim);
})().catch((e) => { console.log('FALHA', e); try { execFileSync('taskkill', ['/f', '/im', 'Orla.exe']); } catch {} process.exit(1); });
