export interface DesktopAppInfo {
  version: string;
  platform: string;
  arch: string;
  electron: string;
}

export interface DesktopAPI {
  isElectron: boolean;
  toggleFullscreen: () => Promise<boolean>;
  setFullscreen: (value: boolean) => Promise<boolean>;
  isFullscreen: () => Promise<boolean>;
  minimizeWindow: () => Promise<void>;
  quitApp: () => Promise<void>;
  getInfo: () => Promise<DesktopAppInfo>;
  openExternal: (url: string) => Promise<void>;
  onFullscreenChange: (callback: (isFullscreen: boolean) => void) => () => void;
}

declare global {
  interface Window {
    desktopAPI?: DesktopAPI;
  }
}

export {};
