const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopAPI', {
  isElectron: true,
  toggleFullscreen: () => ipcRenderer.invoke('desktop:toggle-fullscreen'),
  setFullscreen: (value) => ipcRenderer.invoke('desktop:set-fullscreen', Boolean(value)),
  isFullscreen: () => ipcRenderer.invoke('desktop:is-fullscreen'),
  minimizeWindow: () => ipcRenderer.invoke('desktop:minimize'),
  quitApp: () => ipcRenderer.invoke('desktop:quit'),
  getInfo: () => ipcRenderer.invoke('desktop:get-info'),
  openExternal: (url) => ipcRenderer.invoke('desktop:open-external', url),
  onFullscreenChange: (callback) => {
    const listener = (_event, isFullscreen) => callback(Boolean(isFullscreen));
    ipcRenderer.on('desktop:fullscreen-changed', listener);
    return () => ipcRenderer.removeListener('desktop:fullscreen-changed', listener);
  },
});
