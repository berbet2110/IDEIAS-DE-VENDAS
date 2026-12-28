// Clica de verdade na dock, numa abertura normal (não a primeira) e depois de a Orla ficar travada.
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const mouse = (...a) => execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'mouse.ps1'), ...a.map(String)], { encoding: 'utf8' });
(async () => {
  let ruim = 0; const ver = (n, ok, x = '') => { console.log(ok ? 'ok   ' : 'FALHA', n, JSON.stringify(x)); if (!ok) ruim = 1; };
  const p = spawn(path.resolve(process.argv[2]), ['--remote-debugging-port=9334'], { stdio: 'inherit' });
  let telas = [];
  for (let i = 0; i < 30 && telas.length < 3; i++) { await dormir(1000); try { telas = (await (await fetch('http://127.0.0.1:9334/json')).json()).filter((t) => t.type === 'page'); } catch {} }
  const perguntar = (tela, js) => new Promise((ok) => { const w = new WebSocket(telas.find((t) => t.url.includes(tela)).webSocketDebuggerUrl); w.onopen = () => w.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: js, returnByValue: true } })); w.onmessage = (m) => { ok(JSON.parse(m.data).result.result.value); w.close(); }; });
  await dormir(9000);
  const botao = (n) => perguntar('dock', `(() => { const r = [...document.querySelectorAll('.b')].find(b => b.getAttribute('aria-label') === ${JSON.stringify(n)}).getBoundingClientRect(); return [Math.round(screenX + r.x + r.width / 2), Math.round(screenY + r.y + r.height / 2)]; })()`);
  const embaixo = await perguntar('dock', '[Math.round(screen.width / 2), screen.height - 1]');
  const clicar = async (n) => { mouse('ir', ...embaixo); await dormir(800); mouse('clicar', ...(await botao(n))); await dormir(1200); };
  const menuAberto = () => perguntar('menu', 'document.hasFocus()');
  const rodada = async (quando) => {
    await clicar('Menu'); ver(quando + ': o botão Menu abre o menu', await menuAberto());
    await clicar('Menu'); ver(quando + ': outro clique fecha', !(await menuAberto()));
    mouse('ir', 300, 200); await dormir(800);
  };
  await rodada('ao abrir');
  mouse('travar', 0, 0, p.pid); await dormir(3000);
  await rodada('depois de travar');
  await clicar('File Explorer'); await dormir(4000);
  ver('o botão do Explorador abre uma janela', await perguntar('dock', `!!document.querySelector('.b.ponto[aria-label="File Explorer"]')`));
  execFileSync('taskkill', ['/f', '/im', 'Orla.exe']); await dormir(1500);
  process.exit(ruim);
})().catch((e) => { console.log('FALHA', e); process.exit(1); });
