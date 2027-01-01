// Ponte com o Windows, por um PowerShell que fica aberto. Quando ele fecha, a barra original volta.
const { spawn, execFile } = require('child_process');
const { EventEmitter } = require('events');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const SYS = process.env.SystemRoot || 'C:\\Windows';
const PS = path.join(SYS, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const ARGS = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File'];
const IGNORAR = /uninstall|desinstalar|readme|leia-me|release notes|\b(help|ajuda|manual|website|documentation)\b/i;
const txt = (b) => Buffer.from(b || '', 'base64').toString('utf8');

class Windows extends EventEmitter {
  constructor(pasta) {
    super();
    this.pasta = pasta; this.icones = path.join(pasta, 'icones'); this.quedas = 0; this.ultimaBarra = null;
    fs.mkdirSync(this.icones, { recursive: true });
  }
  iniciar() {
    // O Windows mata os filhos diretos junto com a Orla. Passando pelo cmd, o ajudante é "neto":
    // ele sobrevive o bastante para perceber que a Orla fechou e devolver a barra.
    const linha = [PS, ...ARGS, path.join(__dirname, 'win', 'ajudante.ps1'), '-Dono', String(process.pid)].map((x) => `"${x}"`).join(' ');
    const p = (this.ps = spawn(path.join(SYS, 'System32', 'cmd.exe'), ['/d', '/s', '/c', `"${linha}"`], { windowsHide: true, windowsVerbatimArguments: true }));
    const nasceu = Date.now(); this.pid = null;
    this.ultima = nasceu + 90000; // com o PC ligando, compilar o ajudante pode demorar
    let resto = '', erro = '';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d) => { const l = (resto + d).split(/\r?\n/); resto = l.pop(); l.filter(Boolean).forEach((x) => this.linha(x)); });
    p.stderr.on('data', (d) => (erro = (erro + d).slice(-600)));
    p.stdin.on('error', () => {});
    p.on('error', (e) => (erro = e.message));
    p.on('close', () => {
      if (this.parado) return;
      if (Date.now() - nasceu > 60000) this.quedas = 0;
      // Nunca desiste: se falhar várias vezes, avisa uma vez e tenta com mais calma.
      if (++this.quedas === 4) this.emit('falha', 'A ligação com o Windows falhou. A Orla vai continuar tentando. ' + erro);
      setTimeout(() => !this.parado && this.iniciar(), this.quedas < 4 ? 1500 : 30000);
    });
    if (this.ultimaBarra) this.mandar(this.ultimaBarra);
    if (this.ultimaMesa) this.mandar(this.ultimaMesa);
    this.mandar('qualpapel');
    this.vigia ??= setInterval(() => this.vigiar(), 5000);
  }
  // Se o ajudante parar de dar sinal, derruba e abre outro. Um salto no relógio é o PC que dormiu, não uma trava.
  vigiar() {
    const agora = Date.now(), dormiu = agora - (this.tique || agora) > 15000; this.tique = agora;
    if (dormiu) this.conferir(); else if (agora - this.ultima > 20000) this.derrubar();
  }
  conferir() {
    if (this.parado || Date.now() < this.ultima - 1000) return;
    const p = this.ps, antes = this.linhas; this.mandar('oi');
    setTimeout(() => { if (!this.parado && p === this.ps && antes === this.linhas) this.derrubar(); }, 6000);
  }
  derrubar() {
    this.ultima = Date.now() + 90000;
    execFile(path.join(SYS, 'System32', 'taskkill.exe'), ['/f', '/t', '/pid', String(this.ps.pid)], { windowsHide: true }, () => {});
  }
  linha(l) {
    const [tipo, ...v] = l.split('\t');
    this.ultima = Date.now(); this.linhas = (this.linhas || 0) + 1;
    if (tipo === 'aparelho') this.emit('aparelho', { bateria: v[0] === '' ? null : Number(v[0]), carregando: v[1] === '1', rede: v[2] });
    if (tipo === 'pid') this.pid = Number(v[0]);
    if (tipo === 'volume') this.emit('volume', { volume: Number(v[0]), mudo: v[1] === '1' });
    if (tipo === 'foco') { const [h, x, y, r, b, max, mesa, atras, cheia] = v.map(Number); this.emit('foco', { h, ret: { x, y, width: r - x, height: b - y }, maximizada: !!max, mesa: !!mesa, atras: !!atras, cheia: !!cheia }); }
    if (tipo === 'janelas') this.emit('janelas', v.filter(Boolean).map((j) => { const [h, exe, aumid, titulo] = j.split('|'); return { h: Number(h), exe: txt(exe), aumid: txt(aumid), titulo: txt(titulo) }; }));
    if (tipo === 'papel') this.emit('papel', txt(v[0]));
    if (tipo === 'barra') this.emit('barra', v[0] === '1');
  }
  mandar(l) { if (this.ps?.stdin.writable) this.ps.stdin.write(l + '\n'); }
  // reserva e topo: alturas em pixels, embaixo e em cima, que janelas maximizadas devem respeitar.
  barra(visivel, reserva = 0, topo = 0) { this.ultimaBarra = visivel ? 'barra mostrar' : 'barra esconder ' + Math.round(reserva) + ' ' + Math.round(topo); this.mandar(this.ultimaBarra); }
  mesa(limpa) { this.ultimaMesa = limpa ? 'mesa limpa' : 'mesa normal'; this.mandar(this.ultimaMesa); }
  papel(arquivo) { this.mandar('papel ' + Buffer.from(arquivo).toString('base64')); }
  tema(t) { this.mandar('tema ' + t); }
  fundo(h) { this.mandar('fundo ' + h); }
  // Cópia que o Windows guarda do papel atual, já com apresentação de slides e temas aplicados.
  arquivoPapel(nome) { const t = path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Themes', 'TranscodedWallpaper'); return fs.existsSync(t) ? t : nome; }
  temaAtual() {
    return new Promise((ok) => execFile(path.join(SYS, 'System32', 'reg.exe'), ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', '/v', 'AppsUseLightTheme'], { windowsHide: true }, (e, o) => ok(!e && /0x0\s*$/.test(o.trim()) ? 'escuro' : 'claro')));
  }
  focar(h) { this.mandar('focar ' + h); }
  minimizar(h) { this.mandar('minimizar ' + h); }
  maximizar(h) { this.mandar('maximizar ' + h); }
  atalho(h, letra) { this.mandar(`atalho ${h} ${letra}`); }
  lado(h, qual) { this.mandar(`lado ${h} ${qual}`); }
  verMesa() { this.mandar('vermesa'); }
  lugar(nome) { return this.rodar('explorer.exe', ['shell:' + nome]); }
  fechar(h) { this.mandar('fechar ' + h); }
  volume(v) { this.mandar('volume ' + v.toFixed(3)); }
  mudo() { this.mandar('mudo'); }
  painel(qual) { this.mandar(qual === 'avisos' ? 'avisos' : 'rapidos'); }
  rodar(exe, args) {
    return new Promise((ok, falha) => { const p = spawn(path.join(SYS, exe), args, { detached: true, stdio: 'ignore', windowsHide: true }); p.on('error', falha); p.on('spawn', () => { p.unref(); ok(); }); });
  }
  abrir(id) { return this.rodar('explorer.exe', ['shell:AppsFolder\\' + id]); }
  energia(q) {
    const c = { bloquear: ['System32\\rundll32.exe', ['user32.dll,LockWorkStation']], suspender: ['System32\\rundll32.exe', ['powrprof.dll,SetSuspendState', '0,1,0']], reiniciar: ['System32\\shutdown.exe', ['/r', '/t', '0']], desligar: ['System32\\shutdown.exe', ['/s', '/t', '0']] }[q];
    return c ? this.rodar(...c) : undefined;
  }
  apps() {
    const saida = path.join(this.pasta, 'apps.json');
    return new Promise((ok, falha) => execFile(PS, [...ARGS, path.join(__dirname, 'win', 'apps.ps1'), '-Saida', saida, '-Icones', this.icones], { windowsHide: true, timeout: 180000 }, (e) => {
      if (e) return falha(e);
      try { ok(this.lerApps(saida)); } catch (x) { falha(x); }
    }));
  }
  // Lista da última vez, para a dock aparecer na hora enquanto a nova é montada.
  appsGuardados() { try { return this.lerApps(path.join(this.pasta, 'apps.json')); } catch { return []; } }
  lerApps(arquivo) {
    return JSON.parse(fs.readFileSync(arquivo, 'utf8').replace(/^\uFEFF/, '')).filter((a) => a.nome && a.id && !/^https?:/i.test(a.id) && !IGNORAR.test(a.nome)).map((a) => {
      const f = path.join(this.icones, crypto.createHash('sha1').update(a.id).digest('hex') + '.png');
      return { id: a.id, nome: a.nome, exe: a.exe || '', icone: fs.existsSync(f) ? pathToFileURL(f).href : null };
    }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }
  // Fechar a entrada faz o ajudante devolver a barra e sair sozinho.
  parar() { this.parado = true; clearInterval(this.vigia); return new Promise((ok) => { if (!this.ps || this.ps.exitCode !== null) return ok(); this.ps.once('close', ok); this.ps.stdin.end(); setTimeout(ok, 3000); }); }
}
module.exports = { Windows };
