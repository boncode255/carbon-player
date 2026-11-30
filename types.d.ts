declare namespace NodeJS {
  interface Process {
    resourcesPath?: string;
  }
}

declare module 'electron' {
  export const app: {
    isPackaged: boolean;
    requestSingleInstanceLock: () => boolean;
    quit: () => void;
    whenReady: () => Promise<void>;
    on: (event: string, listener: (...args: any[]) => void) => void;
  };
  export class BrowserWindow {
    static getAllWindows: () => BrowserWindow[];
    webContents: {
      send: (channel: string, ...args: unknown[]) => void;
    };
    constructor(options: Record<string, unknown>);
    loadURL: (url: string) => Promise<void>;
    loadFile: (path: string) => Promise<void>;
    isMinimized: () => boolean;
    restore: () => void;
    focus: () => void;
    isDestroyed: () => boolean;
    isFullScreen: () => boolean;
    setFullScreen: (flag: boolean) => void;
    on: (event: string, listener: (...args: any[]) => void) => void;
  }
  export const session: {
    defaultSession: {
      setPermissionRequestHandler: (
        handler: (wc: unknown, permission: string, callback: (allow: boolean) => void) => void,
      ) => void;
    };
  };
  export const contextBridge: {
    exposeInMainWorld: (key: string, api: Record<string, unknown>) => void;
  };
  export const ipcRenderer: {
    invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;
    on: (channel: string, listener: (event: unknown, ...args: any[]) => void) => void;
    removeListener: (channel: string, listener: (event: unknown, ...args: any[]) => void) => void;
  };
  export const ipcMain: {
    handle: (channel: string, listener: (event: unknown, ...args: any[]) => unknown) => void;
  };
  export const dialog: {
    showOpenDialog: (
      win: BrowserWindow,
      options: Record<string, unknown>,
    ) => Promise<{ canceled: boolean; filePaths: string[] }>;
  };
}
