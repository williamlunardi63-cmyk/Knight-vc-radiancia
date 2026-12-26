const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopAPI', {
  isElectron: true,
  toggleFullscreen: () => ipcRenderer.invoke('desktop:toggle-fullscreen'),
  setFullscreen: (value) => ipcRenderer.invoke('desktop:set-fullscreen', Boolean(value)),
  isFullscreen: () => ipcRenderer.invoke('desktop:is-fullscreen'),
  minimizeWindow: () => ipcRenderer.invoke('desktop:minimize'),
  quitApp: () => ipcRenderer.invoke('desktop:quit'),
  getInfo: () => ipcRenderer.invoke('desktop:get-info'),
  getHardwareInfo: () => ipcRenderer.invoke('desktop:get-hardware-info'),
  setZoomFactor: (factor) => ipcRenderer.invoke('desktop:set-zoom', Number(factor)),
  getZoomFactor: () => ipcRenderer.invoke('desktop:get-zoom'),
  openExternal: (url) => ipcRenderer.invoke('desktop:open-external', url),
  onFullscreenChange: (callback) => {
    const listener = (_event, isFullscreen) => callback(Boolean(isFullscreen));
    ipcRenderer.on('desktop:fullscreen-changed', listener);
    return () => ipcRenderer.removeListener('desktop:fullscreen-changed', listener);
  },
  onZoomChange: (callback) => {
    const listener = (_event, factor) => callback(Number(factor));
    ipcRenderer.on('desktop:zoom-changed', listener);
    return () => ipcRenderer.removeListener('desktop:zoom-changed', listener);
  },
  onZoomResetAuto: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('desktop:zoom-reset-auto', listener);
    return () => ipcRenderer.removeListener('desktop:zoom-reset-auto', listener);
  },
});
