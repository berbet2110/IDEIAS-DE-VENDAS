// Clica de verdade na dock: abertura normal, depois de travar e aberta antes da área de trabalho, como ao ligar o PC.
// Uso: node cliques-no-windows.js Orla.exe [trava|ligar]
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const mouse = (...a) => execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'mouse.ps1'), ...a.map(String)], { encoding: 'utf8', timeout: 45000 });
const t0 = Date.now(), passo = (...x) => console.log('     ', ((Date.now() - t0) / 1000).toFixed(1) + 's', ...x);
const cena = process.argv[3] || 'trava';
(async () => {
  let ruim = 0; const ver = (n, ok, x = '') => { console.log(ok ? 'ok   ' : 'FALHA', n, JSON.stringify(x)); if (!ok) ruim = 1; };
  if (cena === 'ligar') {
    execFileSync('reg', ['add', 'HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Winlogon', '/v', 'AutoRestartShell', '/t', 'REG_DWORD', '/d', '0', '/f']);
    execFileSync('taskkill', ['/f', '/im', 'explorer.exe']); await dormir(1500);
    for (let i = 0; i < require('os').cpus().length * 2; i++) spawn(process.execPath, ['-e', 'const f = Date.now() + 20000; while (Date.now() < f);'], { stdio: 'ignore' });
    setTimeout(() => { passo('abre o Explorer'); spawn('explorer.exe', { detached: true, stdio: 'ignore' }).unref(); }, 5000);
  }
  const p = spawn(path.resolve(process.argv[2]), ['--remote-debugging-port=9334'], { stdio: 'inherit' });
  let telas = [];
  for (let i = 0; i < 30 && telas.length < 3; i++) { await dormir(1000); try { telas = (await (await fetch('http://127.0.0.1:9334/json')).json()).filter((t) => t.type === 'page'); } catch {} }
  const perguntar = (tela, js) => new Promise((ok, nao) => { setTimeout(() => nao(new Error('sem resposta: ' + tela + ' ' + js.slice(0, 40))), 10000).unref(); const w = new WebSocket(telas.find((t) => t.url.includes(tela)).webSocketDebuggerUrl); w.onopen = () => w.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: js, returnByValue: true } })); w.onmessage = (m) => { ok(JSON.parse(m.data).result.result.value); w.close(); }; });
  await dormir(cena === 'ligar' ? 25000 : 9000); passo('começa');
  const botao = (n) => perguntar('dock', `(() => { const r = [...document.querySelectorAll('.b')].find(b => b.getAttribute('aria-label') === ${JSON.stringify(n)}).getBoundingClientRect(); return [Math.round(screenX + r.x + r.width / 2), Math.round(screenY + r.y + r.height / 2)]; })()`);
  const embaixo = await perguntar('dock', '[Math.round(screen.width / 2), screen.height - 1]');
  const clicar = async (n) => { mouse('ir', ...embaixo); await dormir(800); const onde = await botao(n); mouse('clicar', ...onde); passo('clicou', n, onde, 'dock escondida:', await perguntar('dock', `document.body.classList.contains('oculta')`)); await dormir(1200); };
  const menuAberto = () => perguntar('menu', 'document.hasFocus()');
  const rodada = async (quando) => {
    await clicar('Menu'); ver(quando + ': o botão Menu abre o menu', await menuAberto());
    await clicar('Menu'); ver(quando + ': outro clique fecha', !(await menuAberto()));
    mouse('ir', 300, 200); await dormir(800);
  };
  await rodada('ao abrir');
  if (cena === 'trava') { passo('trava'); mouse('travar', 0, 0, p.pid); passo('destrava'); await dormir(3000); await rodada('depois de travar'); }
  else { const b = JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'espiao.ps1')], { encoding: 'utf8' })); ver('a barra do Windows continua escondida', !b.visivel, b); }
  await clicar('File Explorer'); await dormir(4000);
  ver('o botão do Explorador abre uma janela', await perguntar('dock', `!!document.querySelector('.b.ponto[aria-label="File Explorer"]')`));
  execFileSync('taskkill', ['/f', '/im', 'Orla.exe']); await dormir(1500);
  process.exit(ruim);
})().catch((e) => { console.log('FALHA', e);
  // Quem parou: o processo principal ou a tela?
  try { console.log(execFileSync('powershell.exe', ['-NoProfile', '-Command', "Get-Process Orla | ForEach-Object { $w = $_.Threads | Group-Object WaitReason | ForEach-Object { $_.Name + '=' + $_.Count }; 'diag pid ' + $_.Id + ' cpu ' + $_.CPU + ' responde ' + $_.Responding + ' ' + ($w -join ' ') }"], { encoding: 'utf8' })); } catch {}
  try { execFileSync('taskkill', ['/f', '/im', 'Orla.exe']); } catch {} process.exit(1); });
