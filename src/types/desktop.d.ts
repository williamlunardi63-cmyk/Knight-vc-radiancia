export interface DesktopAppInfo {
  version: string;
  platform: string;
  arch: string;
  electron: string;
}

export interface DesktopDisplayInfo {
  width: number;
  height: number;
  workAreaWidth: number;
  workAreaHeight: number;
  scaleFactor: number;
  refreshRate: number;
}

export interface DesktopHardwareInfo {
  cpuCores: number;
  cpuModel: string;
  cpuSpeedMhz: number;
  totalRamGb: number;
  freeRamGb: number;
  display: DesktopDisplayInfo | null;
}

export interface DesktopAPI {
  isElectron: boolean;
  toggleFullscreen: () => Promise<boolean>;
  setFullscreen: (value: boolean) => Promise<boolean>;
  isFullscreen: () => Promise<boolean>;
  minimizeWindow: () => Promise<void>;
  quitApp: () => Promise<void>;
  getInfo: () => Promise<DesktopAppInfo>;
  getHardwareInfo?: () => Promise<DesktopHardwareInfo>;
  setZoomFactor?: (factor: number) => Promise<number>;
  getZoomFactor?: () => Promise<number>;
  openExternal: (url: string) => Promise<void>;
  onFullscreenChange: (callback: (isFullscreen: boolean) => void) => () => void;
  onZoomChange?: (callback: (factor: number) => void) => () => void;
  onZoomResetAuto?: (callback: () => void) => () => void;
}

declare global {
  interface Window {
    desktopAPI?: DesktopAPI;
  }
}

export {};
