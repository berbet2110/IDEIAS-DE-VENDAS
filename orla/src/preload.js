const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('orla', {
  mandar: (t, d) => ipcRenderer.send('orla', t, d),
  ouvir: (f) => ipcRenderer.on('orla', (_e, t, d) => f(t, d)),
});
