// Clica de verdade na dock: abertura normal, depois de travar e aberta antes da área de trabalho, como ao ligar o PC.
// Uso: node cliques-no-windows.js Orla.exe [trava|ligar|topo|volta]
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
  for (let i = 0; i < 30 && telas.length < 5; i++) { await dormir(1000); try { telas = (await (await fetch('http://127.0.0.1:9334/json')).json()).filter((t) => t.type === 'page'); } catch {} }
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
  else if (cena === 'ligar') { const b = JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'espiao.ps1')], { encoding: 'utf8' })); ver('a barra do Windows continua escondida', !b.visivel, b); }
  const ps = (c) => execFileSync('powershell.exe', ['-NoProfile', '-Command', c], { encoding: 'utf8' }).trim();
  if (cena === 'topo') {
    const noTopo = async (n) => { const [x, y] = await perguntar('topo', `(() => { const r = document.querySelector('[data-n="${n}"]').getBoundingClientRect(); return [Math.round(screenX + r.x + r.width / 2), Math.round(screenY + r.y + r.height / 2)]; })()`); mouse('clicar', x, y); await dormir(900); };
    const noSuspenso = async (t) => { const [x, y] = await perguntar('suspenso', `(() => { const r = [...document.querySelectorAll('.it')].find(b => b.textContent.startsWith('${t}')).getBoundingClientRect(); return [Math.round(screenX + r.x + 40), Math.round(screenY + r.y + 14)]; })()`); mouse('clicar', x, y); await dormir(1200); };
    await perguntar('topo', `window.log = []; for (const t of ['mousedown', 'mouseup', 'click', 'mouseenter', 'mousemove', 'mouseout', 'blur']) addEventListener(t, (ev) => log.push(t + ' ' + (ev.target.closest?.('button')?.dataset.n || '-') + ' ' + Math.round(performance.now())), true); orla.ouvir((t, d) => t === 'aberto' && log.push('aberto=' + d + ' ' + Math.round(performance.now()))); 1`);
    await noTopo('orla'); ver('barra de cima: o ícone da Orla abre o menu', await perguntar('suspenso', 'document.hasFocus()'), await perguntar('suspenso', 'document.body.innerText.slice(0, 90)'));
    await noTopo('orla'); ver('barra de cima: outro clique fecha', !(await perguntar('suspenso', 'document.hasFocus()')), await perguntar('topo', `document.querySelector('.aberto')?.dataset.n || 'nenhum'`));
    const quem = (x, y) => ps(`Add-Type 'using System;using System.Text;using System.Runtime.InteropServices;public static class Q{[StructLayout(LayoutKind.Sequential)]public struct P{public int x,y;}[StructLayout(LayoutKind.Sequential)]public struct R{public int l,t,r,b;}[DllImport("user32.dll")]public static extern IntPtr WindowFromPoint(P p);[DllImport("user32.dll")]public static extern bool GetWindowRect(IntPtr h,out R r);[DllImport("user32.dll",CharSet=CharSet.Unicode)]public static extern int GetClassName(IntPtr h,StringBuilder s,int n);[DllImport("user32.dll",CharSet=CharSet.Unicode)]public static extern int GetWindowText(IntPtr h,StringBuilder s,int n);public static string V(int x,int y){P p;p.x=x;p.y=y;IntPtr h=WindowFromPoint(p);R r;GetWindowRect(h,out r);var s=new StringBuilder(99);GetClassName(h,s,99);var t=new StringBuilder(99);GetWindowText(h,t,99);return s+"/"+t+" "+r.l+","+r.t+","+r.r+","+r.b;}}'; [Q]::V(${x},${y})`);
    passo('quem está em 26,15', quem(26, 15), '| 130,15', quem(130, 15));
    const janelas = () => ps(`Add-Type 'using System;using System.Text;using System.Runtime.InteropServices;public static class W{public delegate bool E(IntPtr h,IntPtr p);[StructLayout(LayoutKind.Sequential)]public struct R{public int l,t,r,b;}[DllImport("user32.dll")]public static extern bool EnumWindows(E e,IntPtr p);[DllImport("user32.dll")]public static extern bool IsWindowVisible(IntPtr h);[DllImport("user32.dll")]public static extern int GetWindowLong(IntPtr h,int i);[DllImport("user32.dll")]public static extern bool GetWindowRect(IntPtr h,out R r);[DllImport("user32.dll",CharSet=CharSet.Unicode)]public static extern int GetWindowText(IntPtr h,StringBuilder s,int n);public static string V(){var o="";EnumWindows(delegate(IntPtr h,IntPtr p){var t=new StringBuilder(99);GetWindowText(h,t,99);R r;GetWindowRect(h,out r);if(IsWindowVisible(h)&&r.b>r.t)o+=" # "+t+" ex="+GetWindowLong(h,-20).ToString("X")+" "+r.l+","+r.t+","+r.r+","+r.b;return true;},IntPtr.Zero);return o;}}'; [W]::V()`);
    passo('com menu aberto:', janelas(), 'alfa', await perguntar('topo', `(() => { const c = document.querySelector('#topo canvas'); return c ? [...c.getContext('2d').getImageData(26, 15, 1, 1).data].join() + ' ' + document.visibilityState : 'sem canvas'; })()`));
    await perguntar('suspenso', `orla.mandar('fecharSuspenso'); 1`); await dormir(900); passo('fechado:', janelas(), 'quem', quem(26, 15));
    mouse('ir', 700, 300); await dormir(400); await noTopo('orla'); passo('saindo e voltando:', await perguntar('topo', `document.querySelector('.aberto')?.dataset.n || 'nenhum'`));
    passo('eventos', await perguntar('topo', 'log.join(" | ")'));
    ver('barra de cima: relógio', /\d\d:\d\d/.test(await perguntar('topo', `document.getElementById('hora').textContent`)), await perguntar('topo', 'document.body.innerText'));
    const txt = path.join(require('os').tmpdir(), 'orla.txt'); require('fs').writeFileSync(txt, 'texto da orla'); ps('Set-Clipboard -Value vazio');
    spawn('notepad.exe', [txt], { detached: true, stdio: 'ignore' }).unref(); await dormir(3500);
    await noTopo('editar'); await noSuspenso('Selecionar tudo'); await noTopo('editar'); await noSuspenso('Copiar');
    ver('menu Editar age no app aberto', ps('Get-Clipboard') === 'texto da orla', [await perguntar('topo', `document.querySelector('.app').innerText`), ps('Get-Clipboard')]);
    ps('Stop-Process -Name notepad -Force'); await dormir(1000);
  }
  if (cena === 'volta') {
    // Derruba cada parte e confere se volta sozinha.
    ps('Stop-Process -Name explorer -Force'); await dormir(6000); ps('if (-not (Get-Process explorer -ErrorAction SilentlyContinue)) { Start-Process explorer }'); await dormir(6000);
    await rodada('Explorer reiniciou');
    execFileSync('taskkill', ['/f', '/pid', ps("(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'Orla.exe' -and $_.CommandLine -match 'gpu-process' }).ProcessId")]); await dormir(5000);
    ver('placa de vídeo reiniciou: o vidro volta', await perguntar('dock', `(() => { const c = document.querySelector('#dock canvas'); return !!c && c.getContext('2d').getImageData(c.width / 2 | 0, 6, 1, 1).data[3] > 200; })()`));
    await rodada('placa de vídeo reiniciou');
    await perguntar('dock', `setTimeout(() => { for (;;); }, 50); 1`); passo('tela da dock travada'); await dormir(36000);
    await rodada('a tela da dock travou');
    const ajudante = () => ps("(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'powershell.exe' -and $_.CommandLine -match 'ajudante.ps1' -and $_.ProcessId -ne $PID }).ProcessId");
    const velho = ajudante(); mouse('pausar', 0, 0, velho); passo('ajudante travado', velho); await dormir(45000);
    const novo = ajudante(); ver('ajudante travado foi trocado', !!novo && novo !== velho, [velho, novo]);
  }
  await clicar('File Explorer'); await dormir(4000);
  ver('o botão do Explorador abre uma janela', await perguntar('dock', `!!document.querySelector('.b.ponto[aria-label="File Explorer"]')`));
  execFileSync('taskkill', ['/f', '/im', 'Orla.exe']); await dormir(1500);
  process.exit(ruim);
})().catch((e) => { console.log('FALHA', e);
  // Quem parou: o processo principal ou a tela?
  try { console.log(execFileSync('powershell.exe', ['-NoProfile', '-Command', "Get-Process Orla | ForEach-Object { $w = $_.Threads | Group-Object WaitReason | ForEach-Object { $_.Name + '=' + $_.Count }; 'diag pid ' + $_.Id + ' cpu ' + $_.CPU + ' responde ' + $_.Responding + ' ' + ($w -join ' ') }"], { encoding: 'utf8' })); } catch {}
  try { execFileSync('taskkill', ['/f', '/im', 'Orla.exe']); } catch {} process.exit(1); });
