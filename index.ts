import path from 'node:path';
import { app, BrowserWindow, session } from 'electron';
import { registerIpcHandlers } from '../ipc/handlers';
import { MpvController } from './mpvController';

const isDev = !app.isPackaged;
let mainWindow: BrowserWindow | null = null;
let mpvController: MpvController | null = null;

function resolveBundledBinary(name: string): string {
  if (app.isPackaged) {
    const exeName = process.platform === 'win32' ? `${name}.exe` : name;
    return path.join(process.resourcesPath || process.cwd(), 'binaries', exeName);
  }
  return process.platform === 'win32' ? `${name}.exe` : name;
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: '#101010',
    title: 'CARBON PLAYER',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => {
      callback(false);
    });

    mpvController = new MpvController(resolveBundledBinary('mpv'));
    createWindow();
    if (mainWindow && mpvController) {
      registerIpcHandlers(mainWindow, mpvController);
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    mpvController?.dispose();
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
