const { app, BrowserWindow, ipcMain, Menu, shell, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

// High-performance flags tailored for a low-latency 2D boss-rush game on Windows
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const SINGLE_INSTANCE_LOCK = app.requestSingleInstanceLock();
if (!SINGLE_INSTANCE_LOCK) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;

function getWindowStatePath() {
  return path.join(app.getPath('userData'), 'window-state.json');
}

function loadWindowState() {
  try {
    const raw = fs.readFileSync(getWindowStatePath(), 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      width: typeof parsed.width === 'number' && parsed.width >= 640 ? parsed.width : 1280,
      height: typeof parsed.height === 'number' && parsed.height >= 360 ? parsed.height : 720,
      fullscreen: typeof parsed.fullscreen === 'boolean' ? parsed.fullscreen : false,
      maximized: typeof parsed.maximized === 'boolean' ? parsed.maximized : true,
    };
  } catch {
    return { width: 1280, height: 720, fullscreen: false, maximized: true };
  }
}

function saveWindowState(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const bounds = win.getNormalBounds();
    const state = {
      width: bounds.width,
      height: bounds.height,
      fullscreen: win.isFullScreen(),
      maximized: win.isMaximized(),
    };
    fs.writeFileSync(getWindowStatePath(), JSON.stringify(state, null, 2), 'utf-8');
  } catch {
    // Ignore write failures
  }
}

function createWindow() {
  const saved = loadWindowState();
  const unpackedIconPath = path.join(
    process.resourcesPath || '',
    'app.asar.unpacked',
    'build',
    'icon.png'
  );
  const localIconPath = path.join(__dirname, '..', 'build', 'icon.png');
  const iconPath = fs.existsSync(unpackedIconPath) ? unpackedIconPath : localIconPath;

  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: saved.width,
    height: saved.height,
    minWidth: 640,
    minHeight: 360,
    title: 'Vazio e Luz',
    backgroundColor: '#020617',
    autoHideMenuBar: true,
    show: false,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      devTools: process.argv.includes('--devtools') || process.env.NODE_ENV === 'development',
    },
  });

  // Never allow web page popups or accidental navigation away from the local game
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) {
      event.preventDefault();
      if (url.startsWith('https://') || url.startsWith('http://')) {
        shell.openExternal(url).catch(() => {});
      }
    }
  });

  // Native desktop keyboard shortcuts (F11 / Alt+Enter fullscreen, block accidental reload/zoom)
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;

    const isFullscreenKey =
      input.key === 'F11' || (input.alt && input.key === 'Enter');
    if (isFullscreenKey) {
      event.preventDefault();
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
      return;
    }

    // Smart zoom shortcuts (Ctrl + / - / 0) handled cleanly via setZoomFactor
    if (input.control || input.meta) {
      const k = input.key;
      if (k === '+' || k === '=') {
        event.preventDefault();
        const next = Math.min(1.25, Math.round((mainWindow.webContents.getZoomFactor() + 0.05) * 100) / 100);
        mainWindow.webContents.setZoomFactor(next);
        mainWindow.webContents.send('desktop:zoom-changed', next);
        return;
      }
      if (k === '-') {
        event.preventDefault();
        const next = Math.max(0.6, Math.round((mainWindow.webContents.getZoomFactor() - 0.05) * 100) / 100);
        mainWindow.webContents.setZoomFactor(next);
        mainWindow.webContents.send('desktop:zoom-changed', next);
        return;
      }
      if (k === '0') {
        event.preventDefault();
        mainWindow.webContents.send('desktop:zoom-reset-auto');
        return;
      }
    }

    // Disable accidental F5/Ctrl+R reload in release builds
    const isDev = process.argv.includes('--devtools') || process.env.NODE_ENV === 'development';
    if (!isDev && (input.key === 'F5' || ((input.control || input.meta) && input.key.toLowerCase() === 'r'))) {
      event.preventDefault();
    }
  });

  mainWindow.on('enter-full-screen', () => {
    mainWindow.webContents.send('desktop:fullscreen-changed', true);
  });

  mainWindow.on('leave-full-screen', () => {
    mainWindow.webContents.send('desktop:fullscreen-changed', false);
  });

  mainWindow.on('close', () => {
    saveWindowState(mainWindow);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.once('ready-to-show', () => {
    if (saved.fullscreen) {
      mainWindow.setFullScreen(true);
    } else if (saved.maximized) {
      mainWindow.maximize();
    }
    mainWindow.show();
    mainWindow.focus();
  });

  const indexHtmlPath = path.join(__dirname, '..', 'dist', 'index.html');
  mainWindow.loadFile(indexHtmlPath);
}

// IPC handlers
ipcMain.handle('desktop:toggle-fullscreen', () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  return next;
});

ipcMain.handle('desktop:set-fullscreen', (_event, value) => {
  if (!mainWindow) return false;
  mainWindow.setFullScreen(Boolean(value));
  return mainWindow.isFullScreen();
});

ipcMain.handle('desktop:is-fullscreen', () => {
  return mainWindow ? mainWindow.isFullScreen() : false;
});

ipcMain.handle('desktop:minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.handle('desktop:quit', () => {
  saveWindowState(mainWindow);
  app.quit();
});

ipcMain.handle('desktop:get-info', () => ({
  version: app.getVersion(),
  platform: process.platform,
  arch: process.arch,
  electron: process.versions.electron,
}));

ipcMain.handle('desktop:open-external', (_event, url) => {
  if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
    return shell.openExternal(url);
  }
  return undefined;
});

ipcMain.handle('desktop:set-zoom', (_event, factor) => {
  if (!mainWindow || typeof factor !== 'number' || Number.isNaN(factor)) return 1;
  const clamped = Math.max(0.6, Math.min(1.25, Math.round(factor * 100) / 100));
  mainWindow.webContents.setZoomFactor(clamped);
  return clamped;
});

ipcMain.handle('desktop:get-zoom', () => {
  if (!mainWindow) return 1;
  return Math.round(mainWindow.webContents.getZoomFactor() * 100) / 100;
});

ipcMain.handle('desktop:get-hardware-info', () => {
  const cpus = os.cpus() || [];
  const totalRamBytes = os.totalmem() || 0;
  const freeRamBytes = os.freemem() || 0;

  let display = null;
  try {
    display = mainWindow
      ? screen.getDisplayMatching(mainWindow.getBounds())
      : screen.getPrimaryDisplay();
  } catch {
    display = null;
  }

  return {
    cpuCores: cpus.length || 2,
    cpuModel: cpus[0]?.model || 'CPU',
    cpuSpeedMhz: cpus[0]?.speed || 0,
    totalRamGb: Math.round((totalRamBytes / (1024 ** 3)) * 10) / 10,
    freeRamGb: Math.round((freeRamBytes / (1024 ** 3)) * 10) / 10,
    display: display
      ? {
          width: display.size.width,
          height: display.size.height,
          workAreaWidth: display.workAreaSize.width,
          workAreaHeight: display.workAreaSize.height,
          scaleFactor: display.scaleFactor || 1,
          refreshRate: display.displayFrequency || 60,
        }
      : null,
  };
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
