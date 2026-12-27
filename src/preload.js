const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('SIAKAD_DESKTOP', {
  isDesktop: true,
  program: 'S2_MHKI',
  platform: process.platform,
  reloadPortal: () => ipcRenderer.send('siakad:reload-portal'),
  resetSession: () => ipcRenderer.send('siakad:reset-session'),
  openExternal: (url) => ipcRenderer.send('siakad:open-external', url)
});
