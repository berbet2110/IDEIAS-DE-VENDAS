const { app, BrowserWindow, Tray, Menu, screen, ipcMain, globalShortcut, nativeImage, dialog, powerMonitor, shell } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const L = require('./logica');

// Um erro inesperado não pode congelar a dock: sem isto, o Electron abre uma janela de erro que para tudo.
let errosGuardados = 0;
const anotarErro = (e) => {
  const t = new Date().toISOString() + ' ' + (e?.stack || e); console.error('ERRO DA ORLA', t);
  if (errosGuardados++ < 50) try { fs.appendFileSync(path.join(app.getPath('userData'), 'erros.txt'), t + '\n'); } catch {}
};
process.on('uncaughtException', anotarErro); process.on('unhandledRejection', anotarErro);

// O vidro desenha o papel de parede atrás dele: aceleração de vídeo deixa isso leve.
const TELAS = path.join(__dirname, '..', 'telas');
const win = process.platform === 'win32';
// O vidro também funciona em PCs sem placa de vídeo. As telas são só locais, então é seguro.
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const estado = { apps: [], prontos: false, janelas: [], ativa: 0, volume: { volume: 0.5, mudo: false }, itens: [], tela: null, sistema: null, papeis: [], aparelho: { bateria: null, carregando: false, rede: 'wifi' }, appAtivo: 'Área de trabalho' };
const ALTO_TOPO = 30;
let topo, suspenso, aberto = null, itensAbertos = [], topoAte = 0, login = false, ultimoEstado = '', difusao = null;
let config, arquivo, sis, bandeja, dock, menu, volume, ajustes, foco, saindo = false, reveladaAte = 0, larguraDock = 600, larguraViva = 0, mouseDentro = false, arrastando = false, oculta = false, barraTemporaria = false, volumeAlvo = null, somVisto = false, tempoVolume;
const icones = new Map(), widgets = {};
const TAMANHOS = { relogio: [300, 150], calendario: [270, 290], sistema: [270, 170], notas: [290, 270] };
let pasta, arquivoGuardado, guardado = {}, assinaturaPapel = '';

const nova = (nome, op) => {
  const w = new BrowserWindow({ show: false, frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false, skipTaskbar: true, hasShadow: false, fullscreenable: false, title: 'Orla', icon: path.join(TELAS, 'icone.png'), ...op,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false } });
  w.loadFile(path.join(TELAS, nome + '.html'), op.query ? { query: op.query } : undefined);
  const pos = () => viva(w) && w.webContents.send('orla', 'lugar', w.getContentBounds());
  w.on('move', pos); w.on('resize', pos); w.on('show', pos); w.webContents.on('did-finish-load', pos);
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('render-process-gone', () => setTimeout(() => !saindo && !w.isDestroyed() && w.reload(), 1000));
  w.webContents.on('will-navigate', (e) => e.preventDefault());
  w.webContents.on('did-finish-load', () => { enviar(w); enviarPapel(w); });
  return w;
};
// Sem travar o app enquanto o aviso está aberto.
const avisar = (t) => dialog.showMessageBox({ type: 'warning', title: 'Orla', message: t });
let papel = null, silencioAte = 0; // sem aviso de volume enquanto a pessoa mexe no controle da barra
const enviarPapel = (w) => papel && viva(w) && w.webContents.send('orla', 'papel', papel);
const viva = (w) => w && !w.isDestroyed() && w.webContents && !w.webContents.isDestroyed();
const enviar = (w) => viva(w) && w.webContents.send('orla', 'estado', { ...estado, config, login });
const telas = () => [dock, topo, suspenso, menu, volume, ajustes, ...Object.values(widgets)];
// Junta mudanças seguidas e só avisa as telas quando algo mudou de verdade.
const difundir = () => { difusao ??= setTimeout(() => { difusao = null; const s = JSON.stringify([estado, config, login]); if (s !== ultimoEstado) { ultimoEstado = s; telas().forEach(enviar); } }, 15); };
const altoTopo = () => (config.ligada && config.topo ? ALTO_TOPO : 0);
const alturaDock = () => Math.round(config.tamanho + (config.forma === 'colada' ? 18 : 34));

function montar() {
  estado.itens = L.montarDock(config.fixos, estado.apps, estado.janelas, estado.ativa);
  estado.appAtivo = ajustes && !ajustes.isDestroyed() && ajustes.isFocused() ? 'Orla' : estado.itens.find((i) => i.ativa)?.nome || 'Área de trabalho';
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
    telas().forEach(enviarPapel);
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
  const a = screen.getPrimaryDisplay().bounds, alta = a.y + altoTopo() + 24, fim = screen.getPrimaryDisplay().bounds.y + screen.getPrimaryDisplay().bounds.height - alturaDock() - 12;
  let y = alta, direita = a.x + a.width - 28;
  for (const [n, [w, h]] of Object.entries(TAMANHOS)) {
    const c = config.widgets[n], quer = config.ligada && c.on;
    if (!quer) { if (widgets[n]) { widgets[n].destroy(); delete widgets[n]; } continue; }
    if (y + h > fim) { y = alta; direita -= 308; } // coluna cheia: começa outra ao lado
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
// Ao mudar a área útil, o Windows empurra as janelas para dentro dela, e a barra de cima sairia do lugar.
let larguraRecorte = 0;
function posicionar() {
  const t = screen.getPrimaryDisplay().bounds, alto = Math.round(config.tamanho * config.zoom + 90);
  for (const [w, r] of [[dock, { x: t.x, y: t.y + t.height - alto, width: t.width, height: alto }], [topo, { x: t.x, y: t.y, width: t.width, height: ALTO_TOPO }]]) {
    const b = w.getBounds();
    // O Windows não aceita janelas tão baixas quanto a barra de cima: a sobra é recortada, para não roubar cliques dos apps.
    const folga = w === topo ? 20 : 1;
    if (Object.keys(r).some((k) => Math.abs(b[k] - r[k]) > (k === 'height' ? folga : 1))) w.setBounds(r);
    if (w === topo && larguraRecorte !== t.width) { larguraRecorte = t.width; topo.setShape([{ x: 0, y: 0, width: t.width, height: ALTO_TOPO }]); }
  }
}
function aplicar() {
  const t = screen.getPrimaryDisplay();
  estado.tela = t.bounds;
  posicionar();
  const esconder = config.ligada && !barraTemporaria;
  sis.barra(!esconder, config.esconder ? 0 : alturaDock() * t.scaleFactor, config.topoEsconder ? 0 : altoTopo() * t.scaleFactor);
  globalShortcut.unregisterAll();
  if (config.ligada) {
    globalShortcut.register('Alt+Space', alternarMenu);
    if (config.volume) {
      // Quem muda o volume é a Orla, então o indicador original do Windows nem aparece.
      globalShortcut.register('VolumeUp', () => passoVolume(0.02));
      globalShortcut.register('VolumeDown', () => passoVolume(-0.02));
      globalShortcut.register('VolumeMute', () => { sis.mudo(); mostrarVolume(); });
    }
  } else { menu.hide(); fecharSuspenso(); }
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
  volume.setPosition(Math.round(a.x + (a.width - w) / 2), { topo: a.y + altoTopo() + 20, centro: Math.round(a.y + (a.height - h) / 2), baixo: a.y + a.height - alturaDock() - h - 8 }[config.volumeLugar]);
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
  posicionar();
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
  conferirTopo(f, motivo === 'total', tela);
  if (motivo === 'total' && aberto) fecharSuspenso();
  // Em tela cheia a janela sai de verdade, para não custar nada ao jogo.
  if (motivo === 'total' ? dock.isVisible() : !dock.isVisible()) motivo === 'total' ? dock.hide() : dock.showInactive();
  if (some !== oculta) { oculta = some; dock.webContents.send('orla', 'oculta', some); conferirMouse(); }
}
function conferirTopo(f, cheia, tela) {
  let mostra = config.ligada && config.topo && !cheia;
  if (mostra && config.topoEsconder && L.deveEsconder({ foco: f, tela, dock: { ...tela, height: ALTO_TOPO }, esconder: true })) {
    const c = screen.getCursorScreenPoint(), dentro = c.x >= tela.x && c.x < tela.x + tela.width && c.y >= tela.y;
    if (aberto || (dentro && c.y < tela.y + (topo.isVisible() ? ALTO_TOPO + 4 : 2))) topoAte = Date.now() + 400;
    mostra = Date.now() < topoAte;
  }
  if (mostra !== topo.isVisible()) mostra ? topo.showInactive() : topo.hide();
}
// A dock só recebe o mouse quando ele está em cima dela; no resto, o clique passa para o que está atrás.
// Medimos a posição aqui, sem o "forward" do Electron: ele depende de um gancho que o
// Windows pode desligar quando o PC está lento.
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
  if (d) dock.moveTop(); // outra janela "sempre no topo" não pode ficar entre o mouse e a dock
  if (!d) dock.webContents.send('orla', 'fora');
}
function alternarMenu() {
  if (menu.isVisible()) { menu.hide(); return; }
  fecharSuspenso();
  const t = screen.getPrimaryDisplay().bounds, w = config.menuColunas * 104 + 60, h = Math.min(640, t.height - alturaDock() - altoTopo() - 40);
  menu.setBounds({ x: Math.round(t.x + (t.width - w) / 2), y: Math.round(t.y + t.height - alturaDock() - h - 8), width: w, height: h });
  menu.show(); menu.focus(); menu.webContents.send('orla', 'abriu');
}
function abrirAjustes() {
  if (ajustes && !ajustes.isDestroyed()) { ajustes.show(); ajustes.focus(); return; }
  ajustes = nova('ajustes', { width: 1000, height: 720, minWidth: 860, minHeight: 600, resizable: true, frame: true, transparent: false, minimizable: true, skipTaskbar: false, hasShadow: true, backgroundColor: '#14191c', autoHideMenuBar: true, title: 'Ajustes da Orla' });
  ajustes.once('ready-to-show', () => ajustes.show());
  ajustes.on('focus', montar); ajustes.on('blur', () => setTimeout(() => aberto || montar(), 150)); ajustes.on('closed', () => { ajustes = null; montar(); });
}
let tempoBarra;
function mostrarBarraWindows() { barraTemporaria = true; aplicar(); clearTimeout(tempoBarra); tempoBarra = setTimeout(() => { barraTemporaria = false; if (!saindo) aplicar(); }, 15000); }

// ---- Menus da barra de cima ----
async function confirmarEnergia(q) {
  const r = await dialog.showMessageBox({ type: 'question', title: 'Orla', message: q === 'desligar' ? 'Desligar o computador agora?' : 'Reiniciar o computador agora?', detail: 'Salve o que estiver aberto antes.', buttons: [q === 'desligar' ? 'Desligar' : 'Reiniciar', 'Cancelar'], defaultId: 1, cancelId: 1, noLink: true });
  if (r.response === 0) sis.energia(q);
}
const SEP = { sep: true };
const MENUS = {
  orla: () => [{ nome: 'Orla ' + app.getVersion(), morto: true }, { nome: 'Ajustes da Orla', click: abrirAjustes }, { nome: 'Todos os apps', tecla: 'Alt+Espaço', click: alternarMenu }, { nome: 'Mostrar a barra do Windows (15 s)', click: mostrarBarraWindows }, SEP,
    { nome: 'Bloquear', click: () => sis.energia('bloquear') }, { nome: 'Suspender', click: () => sis.energia('suspender') }, { nome: 'Reiniciar…', click: () => confirmarEnergia('reiniciar') }, { nome: 'Desligar…', click: () => confirmarEnergia('desligar') }, SEP, { nome: 'Sair da Orla', click: () => app.quit() }],
  app: (i, h) => estado.appAtivo === 'Orla' && ajustes ? [{ nome: 'Fechar os ajustes', click: () => ajustes?.close() }] : !i ? [{ nome: 'Mostrar a área de trabalho', click: () => sis.verMesa() }, { nome: 'Trocar papel de parede', click: abrirAjustes }] : [
    { nome: 'Abrir outra janela', morto: !i.id, click: () => sis.abrir(i.id) }, { nome: i.fixo ? 'Tirar da dock' : 'Manter na dock', morto: !i.id, click: () => acoes.fixar(i.id) }, SEP,
    { nome: 'Minimizar', click: () => sis.minimizar(h) }, { nome: 'Minimizar os outros', click: () => estado.janelas.forEach((j) => j.h !== h && sis.minimizar(j.h)) }, SEP,
    { nome: 'Fechar janela', tecla: 'Alt+F4', click: () => sis.fechar(h) }, ...(i.janelas.length > 1 ? [{ nome: `Fechar as ${i.janelas.length} janelas`, click: () => i.janelas.forEach((j) => sis.fechar(j.h)) }] : [])],
  editar: (i, h) => [['Desfazer', 'Z'], ['Refazer', 'Y'], null, ['Recortar', 'X'], ['Copiar', 'C'], ['Colar', 'V'], ['Selecionar tudo', 'A'], null, ['Localizar', 'F']].map((x) => x ? { nome: x[0], tecla: 'Ctrl+' + x[1], morto: !i, click: () => sis.atalho(h, x[1]) } : SEP),
  ir: () => [...[['Área de trabalho', 'desktop'], ['Documentos', 'documents'], ['Downloads', 'downloads'], ['Imagens', 'pictures'], ['Músicas', 'music'], ['Vídeos', 'videos']].map(([nome, p]) => ({ nome, click: () => shell.openPath(app.getPath(p)) })), SEP, { nome: 'Este Computador', click: () => sis.lugar('MyComputerFolder') }, { nome: 'Lixeira', click: () => sis.lugar('RecycleBinFolder') }],
  janela: (i, h) => [{ nome: 'Maximizar ou restaurar', morto: !i, click: () => sis.maximizar(h) }, { nome: 'Metade esquerda', tecla: 'Win+←', morto: !i, click: () => sis.lado(h, 'esquerda') }, { nome: 'Metade direita', tecla: 'Win+→', morto: !i, click: () => sis.lado(h, 'direita') }, { nome: 'Mostrar a área de trabalho', tecla: 'Win+D', click: () => sis.verMesa() },
    ...(estado.janelas.length ? [SEP, ...estado.janelas.slice(0, 12).map((j) => ({ nome: j.titulo, click: () => sis.focar(j.h) }))] : [])],
  volume: () => [{ nome: estado.volume.mudo ? 'Ligar o som' : 'Silenciar', click: () => sis.mudo() }, { nome: 'Ajustes de som do Windows', click: () => shell.openExternal('ms-settings:sound') }],
  calendario: () => [{ nome: 'Abrir as notificações', click: () => sis.painel('avisos') }, { nome: 'Ajustar data e hora', click: () => shell.openExternal('ms-settings:dateandtime') }],
};
function fecharSuspenso() { if (aberto === null) return; aberto = null; suspenso.hide(); topo.webContents.send('orla', 'aberto', null); setTimeout(montar, 200); }
function abrirSuspenso({ nome, x, fim, passando } = {}) {
  if (!Object.hasOwn(MENUS, nome) || !Number.isFinite(x) || !Number.isFinite(fim)) return;
  if (aberto === nome) { if (!passando) fecharSuspenso(); return; }
  const i = estado.itens.find((k) => k.ativa), t = screen.getPrimaryDisplay().bounds;
  itensAbertos = MENUS[nome](i, estado.ativa);
  const w = nome === 'calendario' ? 296 : nome === 'janela' ? 320 : 286;
  const h = 28 + itensAbertos.reduce((s, k) => s + (k.sep ? 11 : 28), 0) + ({ volume: 80, calendario: 290 }[nome] || 0);
  const esq = ['volume', 'calendario'].includes(nome) ? t.x + fim - w + 8 : t.x + x - 8; // os da direita alinham pela direita
  aberto = nome; menu.hide();
  suspenso.setBounds({ x: Math.round(Math.max(t.x, Math.min(esq, t.x + t.width - w))), y: t.y + ALTO_TOPO, width: w, height: h });
  suspenso.webContents.send('orla', 'itens', { tipo: nome, itens: itensAbertos.map(({ click, ...k }) => k) });
  suspenso.show(); suspenso.focus(); topo.webContents.send('orla', 'aberto', nome);
}

// ---- Vigia: conserta sozinho o que parar de responder ----
const semResposta = new Map(); let tiqueVigia = 0;
function vigiarTelas() {
  const agora = Date.now(), dormiu = agora - tiqueVigia > 15000; tiqueVigia = agora;
  if (dormiu) { semResposta.clear(); return; }
  for (const w of telas()) {
    if (!viva(w) || w.webContents.isLoading()) continue;
    const n = semResposta.get(w.webContents.id) || 0;
    if (n >= 4) { semResposta.delete(w.webContents.id); w.webContents.forcefullyCrashRenderer(); continue; } // o aviso de queda recarrega a tela
    semResposta.set(w.webContents.id, n + 1); w.webContents.send('orla', 'ping');
  }
}
// Ao voltar da suspensão ou do bloqueio, o Windows recria a barra, troca a tela e perde os desenhos.
let temposVolta = [];
function voltar() {
  temposVolta.forEach(clearTimeout); semResposta.clear(); sis.conferir();
  temposVolta = [0, 1500, 5000, 12000].map((ms) => setTimeout(() => {
    if (saindo) return;
    fecharSuspenso(); mouseDentro = false; arrastando = false; dock.setIgnoreMouseEvents(true);
    dock.setAlwaysOnTop(true, 'pop-up-menu'); topo.setAlwaysOnTop(true, 'pop-up-menu');
    aplicar(); telas().forEach((w) => viva(w) && w.webContents.send('orla', 'refazer'));
  }, ms));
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
  itens.push({ label: 'Mostrar a barra do Windows por 15 segundos', click: mostrarBarraWindows }, { label: 'Esconder a dock quando houver um app embaixo', type: 'checkbox', checked: config.esconder, click: () => { salvar({ esconder: !config.esconder }); aplicar(); } }, { label: 'Ajustes da Orla', click: abrirAjustes });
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
  suspenso: abrirSuspenso, fecharSuspenso, item: (n) => { const i = itensAbertos[n]; fecharSuspenso(); if (i?.click && !i.morto) i.click(); },
  volume: (v) => { if (Number.isFinite(v)) { const x = Math.min(1, Math.max(0, v)); silencioAte = Date.now() + 1000; estado.volume = { volume: x, mudo: false }; sis.volume(x); difundir(); } },
  menu: alternarMenu, fecharMenu: () => menu.hide(), ajustes: () => { menu.hide(); abrirAjustes(); },
  painel: (q) => sis.painel(q), energia: (q) => { menu.hide(); sis.energia(q); },
  config: (m) => { salvar({ ...m, notas: config.notas, fixos: config.fixos }); aplicar(); if ('tema' in m || 'temaWindows' in m || 'ligada' in m) aplicarTemaWindows(); },
  widget: ([n, on]) => { if (config.widgets[n]) { salvar({ widgets: { ...config.widgets, [n]: { ...config.widgets[n], on: !!on } } }); aplicar(); } },
  notas: (t) => salvar({ notas: t }),
  papelPronto: (n) => { if (estado.papeis.includes(n)) trocarPapel(path.join(TELAS, 'papeis', n + '.jpg')); },
  papelMeu: async () => { const r = await dialog.showOpenDialog(ajustes, { title: 'Escolha uma imagem', properties: ['openFile'], filters: [{ name: 'Imagens', extensions: ['jpg', 'jpeg', 'png', 'bmp'] }] }); if (!r.canceled) trocarPapel(r.filePaths[0]); },
  papelAnterior: () => { if (guardado.papel !== undefined) { sis.papel(guardado.papel); guardar({ papel: undefined }); } },
  login: (v) => { app.setLoginItemSettings({ openAtLogin: !!v }); login = app.getLoginItemSettings().openAtLogin; difundir(); },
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
    login = app.getLoginItemSettings().openAtLogin;
    estado.papeis = fs.readdirSync(path.join(TELAS, 'papeis')).map((f) => path.basename(f, '.jpg'));
    try { config = L.limparConfig(JSON.parse(fs.readFileSync(arquivo, 'utf8'))); } catch { config = L.limparConfig(); }
    sis = win ? new (require('./windows').Windows)(pasta) : new (require('./simulado').Simulado)();
    dock = nova('dock', { focusable: false, alwaysOnTop: true });
    dock.setAlwaysOnTop(true, 'pop-up-menu'); dock.setIgnoreMouseEvents(true);
    dock.webContents.on('did-finish-load', () => { dock.webContents.send('orla', 'oculta', oculta); mouseDentro = false; dock.setIgnoreMouseEvents(true); });
    menu = nova('menu', { width: 680, height: 640, alwaysOnTop: true });
    menu.setAlwaysOnTop(true, 'pop-up-menu'); menu.on('blur', () => menu.hide());
    topo = nova('topo', { focusable: false, alwaysOnTop: true });
    topo.setAlwaysOnTop(true, 'pop-up-menu'); topo.webContents.on('did-finish-load', () => topo.webContents.send('orla', 'aberto', aberto));
    suspenso = nova('suspenso', { width: 286, height: 300, alwaysOnTop: true });
    suspenso.setAlwaysOnTop(true, 'pop-up-menu'); suspenso.on('blur', fecharSuspenso);
    volume = nova('volume', { width: 300, height: 76, focusable: false, alwaysOnTop: true });
    volume.setAlwaysOnTop(true, 'screen-saver'); volume.setIgnoreMouseEvents(true);
    ipcMain.on('orla', (ev, t, d) => { if (t === 'pong') return void semResposta.delete(ev.sender.id); if (Object.hasOwn(acoes, t)) acoes[t](d); });

    sis.on('janelas', (j) => { estado.janelas = j; montar(); });
    sis.on('foco', (f) => { foco = f; const antes = estado.ativa; estado.ativa = f.h; conferirDock(); if (antes !== f.h) montar(); });
    sis.on('volume', (v) => {
      const mudou = Math.abs(v.volume - estado.volume.volume) > 0.004 || v.mudo !== estado.volume.mudo, primeiro = !somVisto;
      somVisto = true; estado.volume = v;
      if (primeiro || !mudou || Date.now() < silencioAte) difundir(); else { mostrarVolume(); difundir(); }
    });
    sis.on('aparelho', (a) => { estado.aparelho = a; difundir(); });
    sis.on('papel', (n) => { estado.papelNome = n; estado.papelMudou = guardado.papel !== undefined; lerPapel(n); setTimeout(() => lerPapel(n), 1500); });
    sis.on('falha', avisar);
    sis.iniciar();
    estado.apps = sis.appsGuardados();
    aplicar();
    screen.on('display-metrics-changed', () => aplicar()); screen.on('display-added', aplicar); screen.on('display-removed', aplicar);
    setInterval(conferirDock, 120); setInterval(conferirMouse, 40);
    setInterval(vigiarTelas, 5000); app.on('child-process-gone', (_e, d) => { if (d.type === 'GPU') setTimeout(voltar, 500); });
    powerMonitor.on('resume', voltar); powerMonitor.on('unlock-screen', voltar); setInterval(medirSistema, 2000);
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
