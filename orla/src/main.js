const { app, BrowserWindow, Tray, Menu, screen, ipcMain, globalShortcut, nativeImage, dialog, powerMonitor } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const L = require('./logica');

// O vidro desenha o papel de parede atrás dele: aceleração de vídeo deixa isso leve.
const TELAS = path.join(__dirname, '..', 'telas');
const win = process.platform === 'win32';
// O vidro também funciona em PCs sem placa de vídeo. As telas são só locais, então é seguro.
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const estado = { apps: [], prontos: false, janelas: [], ativa: 0, volume: { volume: 0.5, mudo: false }, itens: [], tela: null, sistema: null, papeis: [] };
let config, arquivo, sis, bandeja, dock, menu, volume, ajustes, foco, saindo = false, reveladaAte = 0, larguraDock = 600, larguraViva = 0, mouseDentro = false, arrastando = false, oculta = false, barraTemporaria = false, volumeAlvo = null, somVisto = false, tempoVolume;
const icones = new Map(), widgets = {};
const TAMANHOS = { relogio: [300, 150], calendario: [270, 290], sistema: [270, 170], notas: [290, 270] };
let pasta, arquivoGuardado, guardado = {}, assinaturaPapel = '';

const nova = (nome, op) => {
  const w = new BrowserWindow({ show: false, frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false, skipTaskbar: true, hasShadow: false, fullscreenable: false, title: 'Orla', icon: path.join(TELAS, 'icone.png'), ...op,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false } });
  w.loadFile(path.join(TELAS, nome + '.html'), op.query ? { query: op.query } : undefined);
  const pos = () => !w.isDestroyed() && w.webContents.send('orla', 'lugar', w.getContentBounds());
  w.on('move', pos); w.on('resize', pos); w.on('show', pos); w.webContents.on('did-finish-load', pos);
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('render-process-gone', () => setTimeout(() => !saindo && !w.isDestroyed() && w.reload(), 1000));
  w.webContents.on('will-navigate', (e) => e.preventDefault());
  w.webContents.on('did-finish-load', () => { enviar(w); enviarPapel(w); });
  return w;
};
// Sem travar o app enquanto o aviso está aberto.
const avisar = (t) => dialog.showMessageBox({ type: 'warning', title: 'Orla', message: t });
let papel = null;
const enviarPapel = (w) => papel && w && !w.isDestroyed() && w.webContents.send('orla', 'papel', papel);
const enviar = (w) => w && !w.isDestroyed() && w.webContents.send('orla', 'estado', { ...estado, config, login: app.getLoginItemSettings().openAtLogin });
const difundir = () => [dock, menu, volume, ajustes, ...Object.values(widgets)].forEach(enviar);
const alturaDock = () => Math.round(config.tamanho + (config.forma === 'colada' ? 18 : 34));

function montar() {
  estado.itens = L.montarDock(config.fixos, estado.apps, estado.janelas, estado.ativa);
  // Programas fora do Menu Iniciar: pega o ícone direto do arquivo.
  for (const i of estado.itens) if (!i.icone && i.exe) {
    if (icones.has(i.exe)) i.icone = icones.get(i.exe);
    else { icones.set(i.exe, null); app.getFileIcon(i.exe, { size: 'large' }).then((n) => { icones.set(i.exe, n.toDataURL()); montar(); }, () => {}); }
  }
  difundir();
}
function salvar(mudanca) {
  config = L.limparConfig({ ...config, ...mudanca });
  fs.writeFileSync(arquivo + '.tmp', JSON.stringify(config, null, 2));
  fs.renameSync(arquivo + '.tmp', arquivo);
}
// Guarda como o Windows estava antes, para poder devolver.
function guardar(m) { guardado = { ...guardado, ...m }; fs.writeFileSync(arquivoGuardado, JSON.stringify(guardado)); }
function lerPapel(nome) {
  const f = sis.arquivoPapel(nome);
  try {
    const st = fs.statSync(f), ass = [f, st.mtimeMs, st.size].join();
    if (ass === assinaturaPapel) return;
    const t = screen.getPrimaryDisplay(), W = Math.min(1920, Math.round(t.size.width * t.scaleFactor)), H = Math.round(W * t.size.height / t.size.width);
    let img = nativeImage.createFromPath(f);
    if (img.isEmpty()) img = nativeImage.createFromBuffer(fs.readFileSync(f));
    if (img.isEmpty()) return;
    assinaturaPapel = ass;
    // Mesmo corte do "Preencher" do Windows.
    const { width: w, height: h } = img.getSize(), k = Math.max(W / w, H / h), cw = Math.round(W / k), ch = Math.round(H / k);
    img = img.crop({ x: Math.floor((w - cw) / 2), y: Math.floor((h - ch) / 2), width: Math.min(cw, w), height: Math.min(ch, h) }).resize({ width: W, height: H, quality: 'good' });
    papel = 'data:image/jpeg;base64,' + img.toJPEG(88).toString('base64');
    [dock, menu, volume, ajustes, ...Object.values(widgets)].forEach(enviarPapel);
  } catch {}
}
async function trocarPapel(arquivo) {
  // O Windows aponta para o arquivo original, então a cópia precisa ficar em um lugar fixo.
  const destino = path.join(pasta, 'meu-papel-' + Date.now() + path.extname(arquivo).toLowerCase());
  if (guardado.papel === undefined) guardar({ papel: estado.papelNome || '' });
  fs.copyFileSync(arquivo, destino); sis.papel(destino);
  for (const f of fs.readdirSync(pasta)) if (/^meu-papel-/.test(f) && path.join(pasta, f) !== destino) fs.rmSync(path.join(pasta, f), { force: true });
}
async function aplicarTemaWindows() {
  if (config.ligada && config.temaWindows) { if (!guardado.tema) guardar({ tema: await sis.temaAtual() }); sis.tema(config.tema); }
  else if (guardado.tema) { sis.tema(guardado.tema); guardar({ tema: undefined }); }
}
function aplicarWidgets() {
  const a = screen.getPrimaryDisplay().workArea, fim = screen.getPrimaryDisplay().bounds.y + screen.getPrimaryDisplay().bounds.height - alturaDock() - 12;
  let y = a.y + 32, direita = a.x + a.width - 28;
  for (const [n, [w, h]] of Object.entries(TAMANHOS)) {
    const c = config.widgets[n], quer = config.ligada && c.on;
    if (!quer) { if (widgets[n]) { widgets[n].destroy(); delete widgets[n]; } continue; }
    if (y + h > fim) { y = a.y + 32; direita -= 308; } // coluna cheia: começa outra ao lado
    if (widgets[n]) { y += h + 4; continue; }
    // Volta para a tela se o monitor onde ele estava foi desligado.
    const visivel = c.x !== undefined && screen.getAllDisplays().some(({ bounds: b }) => c.x + w / 2 > b.x && c.x + w / 2 < b.x + b.width && c.y + 40 > b.y && c.y + 40 < b.y + b.height);
    const j = (widgets[n] = nova('widget', { width: w, height: h, x: visivel ? c.x : direita - w, y: visivel ? c.y : y, focusable: n === 'notas', query: { tipo: n } }));
    y += h + 4;
    const atras = () => !j.isDestroyed() && win && sis.fundo(j.getNativeWindowHandle().readInt32LE(0));
    j.once('ready-to-show', () => { j.showInactive(); atras(); });
    j.on('blur', atras);
    j.on('moved', () => { const [x, y2] = j.getPosition(); salvar({ widgets: { ...config.widgets, [n]: { on: true, x, y: y2 } } }); atras(); });
  }
}
let cpuAntes;
function medirSistema() {
  if (!widgets.sistema) return;
  const t = os.cpus().reduce((s, c) => { const u = c.times, tot = u.user + u.nice + u.sys + u.idle + u.irq; return [s[0] + tot, s[1] + u.idle]; }, [0, 0]);
  const cpu = cpuAntes && t[0] > cpuAntes[0] ? 1 - (t[1] - cpuAntes[1]) / (t[0] - cpuAntes[0]) : 0; cpuAntes = t;
  estado.sistema = { cpu, memoria: 1 - os.freemem() / os.totalmem(), total: os.totalmem(), ligadoHa: os.uptime() };
  enviar(widgets.sistema);
}
function aplicar() {
  const t = screen.getPrimaryDisplay(), alto = Math.round(config.tamanho * config.zoom + 90);
  estado.tela = t.bounds;
  dock.setBounds({ x: t.bounds.x, y: t.bounds.y + t.bounds.height - alto, width: t.bounds.width, height: alto });
  const esconder = config.ligada && !barraTemporaria;
  sis.barra(!esconder, config.esconder ? 0 : alturaDock() * t.scaleFactor);
  globalShortcut.unregisterAll();
  if (config.ligada) {
    globalShortcut.register('Alt+Space', alternarMenu);
    if (config.volume) {
      // Quem muda o volume é a Orla, então o indicador original do Windows nem aparece.
      globalShortcut.register('VolumeUp', () => passoVolume(0.02));
      globalShortcut.register('VolumeDown', () => passoVolume(-0.02));
      globalShortcut.register('VolumeMute', () => { sis.mudo(); mostrarVolume(); });
    }
  } else menu.hide();
  sis.mesa(config.ligada && config.mesaLimpa); aplicarWidgets();
  conferirDock(); montar();
}
function passoVolume(d) {
  const de = volumeAlvo ?? estado.volume.volume;
  volumeAlvo = Math.min(1, Math.max(0, Math.round((de + d) * 50) / 50));
  sis.volume(volumeAlvo); estado.volume = { volume: volumeAlvo, mudo: false };
  mostrarVolume();
}
function mostrarVolume() {
  if (!config.ligada || !config.volume) return;
  enviar(volume);
  const a = screen.getPrimaryDisplay().bounds, [w, h] = volume.getSize();
  volume.setPosition(Math.round(a.x + (a.width - w) / 2), { topo: a.y + 28, centro: Math.round(a.y + (a.height - h) / 2), baixo: a.y + a.height - alturaDock() - h - 8 }[config.volumeLugar]);
  if (!volume.isVisible()) volume.showInactive();
  volume.webContents.send('orla', 'mostrar');
  clearTimeout(tempoVolume);
  tempoVolume = setTimeout(() => { volumeAlvo = null; volume.webContents.send('orla', 'sumir'); tempoVolume = setTimeout(() => volume.hide(), 260); }, 1500);
}
function areaDock() {
  const t = screen.getPrimaryDisplay().bounds;
  return { x: t.x + (t.width - larguraDock) / 2, y: t.y + t.height - alturaDock(), width: larguraDock, height: alturaDock() };
}
function conferirDock() {
  if (!dock || dock.isDestroyed()) return;
  const tela = screen.getPrimaryDisplay().bounds;
  const f = foco && { ...foco, ret: win ? screen.screenToDipRect(null, foco.ret) : foco.ret };
  const motivo = !config.ligada ? 'total' : L.deveEsconder({ foco: f, tela, dock: areaDock(), esconder: config.esconder });
  let some = !!motivo;
  if (motivo === 'auto') {
    const c = screen.getCursorScreenPoint(), a = areaDock();
    const naBorda = c.y >= tela.y + tela.height - 2 && c.x >= tela.x && c.x < tela.x + tela.width;
    const emCima = !oculta && c.y >= a.y - 12 && c.x > a.x - 20 && c.x < a.x + a.width + 20;
    if (naBorda || emCima || menu.isVisible()) reveladaAte = Date.now() + 400;
    some = Date.now() > reveladaAte;
  }
  // Em tela cheia a janela sai de verdade, para não custar nada ao jogo.
  if (motivo === 'total' ? dock.isVisible() : !dock.isVisible()) motivo === 'total' ? dock.hide() : dock.showInactive();
  if (some !== oculta) { oculta = some; dock.webContents.send('orla', 'oculta', some); conferirMouse(); }
}
// A dock só recebe o mouse quando ele está em cima dela; no resto, o clique passa para o que está atrás.
// Medimos a posição aqui, sem o "forward" do Electron: ele usa um gancho que o Windows desliga
// sem avisar quando o PC está lento (ao ligar, por exemplo), e aí nenhum botão funciona.
function conferirMouse() {
  if (!dock || dock.isDestroyed()) return;
  let d = false;
  if (dock.isVisible() && !oculta) {
    const c = screen.getCursorScreenPoint(), a = areaDock(), t = screen.getPrimaryDisplay().bounds;
    const w = config.forma === 'colada' ? t.width : mouseDentro ? Math.max(larguraViva, larguraDock) : larguraDock;
    const x = t.x + (t.width - w) / 2, sobe = mouseDentro ? config.tamanho * (config.zoom - 1) : 0;
    d = arrastando || (c.x >= x && c.x < x + w && c.y >= a.y - sobe && c.y < t.y + t.height);
  }
  if (d === mouseDentro) return;
  mouseDentro = d; dock.setIgnoreMouseEvents(!d);
  if (!d) dock.webContents.send('orla', 'fora');
}
function alternarMenu() {
  if (menu.isVisible()) { menu.hide(); return; }
  const t = screen.getPrimaryDisplay().bounds, w = config.menuColunas * 104 + 60, h = Math.min(640, t.height - alturaDock() - 40);
  menu.setBounds({ x: Math.round(t.x + (t.width - w) / 2), y: Math.round(t.y + t.height - alturaDock() - h - 8), width: w, height: h });
  menu.show(); menu.focus(); menu.webContents.send('orla', 'abriu');
}
function abrirAjustes() {
  if (ajustes && !ajustes.isDestroyed()) { ajustes.show(); ajustes.focus(); return; }
  ajustes = nova('ajustes', { width: 1000, height: 720, minWidth: 860, minHeight: 600, resizable: true, frame: true, transparent: false, minimizable: true, skipTaskbar: false, hasShadow: true, backgroundColor: '#14191c', autoHideMenuBar: true, title: 'Ajustes da Orla' });
  ajustes.once('ready-to-show', () => ajustes.show());
}
function menuDoItem(chave) {
  const i = estado.itens.find((x) => x.chave === chave), fixos = config.fixos || [];
  const itens = [];
  if (i) {
    for (const j of i.janelas) itens.push({ label: j.titulo.slice(0, 60).replace(/&/g, '&&'), click: () => sis.focar(j.h) });
    if (i.janelas.length) itens.push({ type: 'separator' });
    if (i.id) itens.push({ label: i.janelas.length ? 'Abrir outra janela' : 'Abrir', click: () => sis.abrir(i.id) },
      i.fixo ? { label: 'Tirar da dock', click: () => { salvar({ fixos: fixos.filter((x) => x !== i.id) }); montar(); } } : { label: 'Manter na dock', click: () => { salvar({ fixos: [...fixos, i.id] }); montar(); } });
    if (i.janelas.length) itens.push({ label: i.janelas.length > 1 ? 'Fechar todas' : 'Fechar', click: () => i.janelas.forEach((j) => sis.fechar(j.h)) });
    itens.push({ type: 'separator' });
  }
  itens.push({ label: 'Mostrar a barra do Windows por 15 segundos', click: () => { barraTemporaria = true; aplicar(); setTimeout(() => { barraTemporaria = false; if (!saindo) aplicar(); }, 15000); } }, { label: 'Esconder a dock quando houver um app embaixo', type: 'checkbox', checked: config.esconder, click: () => { salvar({ esconder: !config.esconder }); aplicar(); } }, { label: 'Ajustes da Orla', click: abrirAjustes });
  Menu.buildFromTemplate(itens).popup({ window: dock });
}
const acoes = {
  larguraViva: (w) => { if (Number.isFinite(w)) larguraViva = w; },
  arrastando: (v) => { arrastando = !!v; },
  largura: (w) => { if (Number.isFinite(w)) larguraDock = w; },
  clicar: (chave) => { const i = estado.itens.find((x) => x.chave === chave); if (!i) return; const a = L.acaoDoClique(i, estado.ativa); if (a.t === 'abrir') sis.abrir(a.id); else sis[a.t](a.h); menu.hide(); },
  menuItem: menuDoItem,
  ordem: (fixos) => { salvar({ fixos }); montar(); },
  fixar: (id) => { const f = config.fixos || []; salvar({ fixos: f.includes(id) ? f.filter((x) => x !== id) : [...f, id] }); montar(); },
  abrir: (id) => { if (estado.apps.some((a) => a.id === id)) { menu.hide(); sis.abrir(id); } },
  menu: alternarMenu, fecharMenu: () => menu.hide(), ajustes: () => { menu.hide(); abrirAjustes(); },
  painel: (q) => sis.painel(q), energia: (q) => { menu.hide(); sis.energia(q); },
  config: (m) => { salvar({ ...m, notas: config.notas, fixos: config.fixos }); aplicar(); if ('tema' in m || 'temaWindows' in m || 'ligada' in m) aplicarTemaWindows(); },
  widget: ([n, on]) => { if (config.widgets[n]) { salvar({ widgets: { ...config.widgets, [n]: { ...config.widgets[n], on: !!on } } }); aplicar(); } },
  notas: (t) => salvar({ notas: t }),
  papelPronto: (n) => { if (estado.papeis.includes(n)) trocarPapel(path.join(TELAS, 'papeis', n + '.jpg')); },
  papelMeu: async () => { const r = await dialog.showOpenDialog(ajustes, { title: 'Escolha uma imagem', properties: ['openFile'], filters: [{ name: 'Imagens', extensions: ['jpg', 'jpeg', 'png', 'bmp'] }] }); if (!r.canceled) trocarPapel(r.filePaths[0]); },
  papelAnterior: () => { if (guardado.papel !== undefined) { sis.papel(guardado.papel); guardar({ papel: undefined }); } },
  login: (v) => { app.setLoginItemSettings({ openAtLogin: !!v }); difundir(); },
  sair: () => app.quit(),
};

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', abrirAjustes);
  app.on('window-all-closed', () => {});
  app.on('before-quit', (e) => { if (saindo) return; e.preventDefault(); saindo = true; globalShortcut.unregisterAll(); (sis ? sis.parar() : Promise.resolve()).then(() => app.exit(0)); });
  app.whenReady().then(async () => {
    pasta = app.getPath('userData');
    const primeira = !fs.existsSync(path.join(pasta, 'orla.json'));
    fs.mkdirSync(pasta, { recursive: true });
    arquivo = path.join(pasta, 'orla.json');
    arquivoGuardado = path.join(pasta, 'antes.json');
    try { guardado = JSON.parse(fs.readFileSync(arquivoGuardado, 'utf8')); } catch {}
    estado.papeis = fs.readdirSync(path.join(TELAS, 'papeis')).map((f) => path.basename(f, '.jpg'));
    try { config = L.limparConfig(JSON.parse(fs.readFileSync(arquivo, 'utf8'))); } catch { config = L.limparConfig(); }
    sis = win ? new (require('./windows').Windows)(pasta) : new (require('./simulado').Simulado)();
    dock = nova('dock', { focusable: false, alwaysOnTop: true });
    dock.setAlwaysOnTop(true, 'pop-up-menu'); dock.setIgnoreMouseEvents(true);
    dock.webContents.on('did-finish-load', () => { dock.webContents.send('orla', 'oculta', oculta); mouseDentro = false; dock.setIgnoreMouseEvents(true); });
    menu = nova('menu', { width: 680, height: 640, alwaysOnTop: true });
    menu.setAlwaysOnTop(true, 'pop-up-menu'); menu.on('blur', () => menu.hide());
    volume = nova('volume', { width: 300, height: 76, focusable: false, alwaysOnTop: true });
    volume.setAlwaysOnTop(true, 'screen-saver'); volume.setIgnoreMouseEvents(true);
    ipcMain.on('orla', (_e, t, d) => { if (Object.hasOwn(acoes, t)) acoes[t](d); });

    sis.on('janelas', (j) => { estado.janelas = j; montar(); });
    sis.on('foco', (f) => { foco = f; const antes = estado.ativa; estado.ativa = f.h; conferirDock(); if (antes !== f.h) montar(); });
    sis.on('volume', (v) => {
      const mudou = Math.abs(v.volume - estado.volume.volume) > 0.004 || v.mudo !== estado.volume.mudo, primeiro = !somVisto;
      somVisto = true; estado.volume = v;
      if (primeiro || !mudou) enviar(dock); else mostrarVolume();
    });
    sis.on('papel', (n) => { estado.papelNome = n; estado.papelMudou = guardado.papel !== undefined; lerPapel(n); setTimeout(() => lerPapel(n), 1500); });
    sis.on('falha', avisar);
    sis.iniciar();
    estado.apps = sis.appsGuardados();
    aplicar();
    screen.on('display-metrics-changed', () => aplicar()); screen.on('display-added', aplicar); screen.on('display-removed', aplicar);
    setInterval(conferirDock, 120); setInterval(conferirMouse, 40);
    powerMonitor.on('resume', aplicar); powerMonitor.on('unlock-screen', aplicar); setInterval(medirSistema, 2000);
    setInterval(() => lerPapel(estado.papelNome || ''), 10000); // troca por apresentação de slides
    aplicarTemaWindows();

    bandeja = new Tray(nativeImage.createFromPath(path.join(TELAS, 'icone.png')).resize({ width: 16, height: 16 }));
    bandeja.setToolTip('Orla'); bandeja.on('click', abrirAjustes);
    bandeja.setContextMenu(Menu.buildFromTemplate([{ label: 'Ajustes da Orla', click: abrirAjustes }, { label: 'Sair e voltar ao Windows normal', click: () => app.quit() }]));
    if (primeira) abrirAjustes();

    try { estado.apps = await sis.apps(); } catch (e) { if (!estado.apps.length) avisar('Não consegui listar os apps: ' + e.message); }
    estado.prontos = true;
    if (!config.fixos && estado.apps.length) salvar({ fixos: L.sugerirFixos(estado.apps) });
    montar();
  }).catch((e) => { dialog.showErrorBox('A Orla não conseguiu abrir', String(e.stack || e)); app.quit(); });
}
