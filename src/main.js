const { app, BrowserWindow, Tray, Menu, shell, dialog, nativeImage } = require('electron');
const path = require('path');
const { Config } = require('./config');
const { criarServidor } = require('./servidor');

let janela, bandeja, servidor, saindo = false;
const icone = () => nativeImage.createFromPath(path.join(__dirname, '..', 'public', 'icone.png'));

function abrirJanela() {
  if (janela) { janela.show(); janela.focus(); return; }
  janela = new BrowserWindow({
    width: 1240, height: 820, minWidth: 1040, minHeight: 680, backgroundColor: '#12181b', icon: icone(), title: 'Palma', autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  janela.loadURL(servidor.urlPc);
  janela.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  janela.webContents.on('will-navigate', (e) => e.preventDefault());
  // Fechar só esconde: o celular continua funcionando pela bandeja.
  janela.on('close', (e) => { if (!saindo) { e.preventDefault(); janela.hide(); } });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => servidor && abrirJanela());
  app.on('before-quit', () => { saindo = true; servidor?.fechar(); });
  app.on('window-all-closed', () => {});
  app.whenReady().then(async () => {
    const pasta = app.getPath('userData');
    const Plataforma = process.platform === 'win32' ? require('./windows').Windows : require('./simulado').Simulado;
    servidor = await criarServidor({ config: new Config(pasta), plataforma: new Plataforma(pasta) });
    bandeja = new Tray(icone().resize({ width: 16, height: 16 }));
    bandeja.setToolTip('Palma');
    bandeja.on('click', abrirJanela);
    const menu = () => bandeja.setContextMenu(Menu.buildFromTemplate([
      { label: 'Abrir o Palma', click: abrirJanela },
      { label: 'Iniciar com o Windows', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: (i) => { app.setLoginItemSettings({ openAtLogin: i.checked }); menu(); } },
      { type: 'separator' },
      { label: 'Sair', click: () => app.quit() },
    ]));
    menu();
    abrirJanela();
  }).catch((e) => { dialog.showErrorBox('O Palma não conseguiu abrir', String(e.stack || e)); app.exit(1); });
}
