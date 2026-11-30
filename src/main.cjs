const { app, BrowserWindow, dialog, ipcMain, Menu, shell } = require('electron');
const path = require('path');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 860,
    minHeight: 580,
    backgroundColor: '#090b10',
    title: 'CARBON PLAYER',
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) mainWindow.loadURL(devUrl);
  else mainWindow.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'));

  mainWindow.on('closed', () => { mainWindow = null; });
}

function openFiles() {
  if (!mainWindow) return;
  dialog.showOpenDialog(mainWindow, {
    title: 'Open media',
    properties: ['openFile', 'multiSelections'],
    filters: [{
      name: 'Media',
      extensions: ['mp3','wav','flac','aac','ogg','m4a','opus','mp4','m4v','mov','webm','mkv','avi']
    }]
  }).then(({ canceled, filePaths }) => {
    if (!canceled) mainWindow.webContents.send('media:open', filePaths);
  });
}

function buildMenu() {
  const template = [
    {
      label: 'File', submenu: [
        { label: 'Open media…', accelerator: 'CmdOrCtrl+O', click: openFiles },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    { label: 'Playback', submenu: [
      { label: 'Play / Pause', accelerator: 'Space', click: () => mainWindow?.webContents.send('media:command', 'toggle') },
      { label: 'Seek forward 10 seconds', accelerator: 'Right', click: () => mainWindow?.webContents.send('media:seek', 10) },
      { label: 'Seek backward 10 seconds', accelerator: 'Left', click: () => mainWindow?.webContents.send('media:seek', -10) },
      { label: 'Next in playlist', accelerator: 'CmdOrCtrl+Right', click: () => mainWindow?.webContents.send('media:command', 'next') }
    ]},
    { label: 'View', submenu: [
      { role: 'togglefullscreen' },
      { role: 'resetZoom' },
      { role: 'zoomIn' },
      { role: 'zoomOut' }
    ]},
    { role: 'help', submenu: [{ label: 'GitHub repository', click: () => shell.openExternal('https://github.com/boncode255/carbon-player') }] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  createWindow();
  buildMenu();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
ipcMain.handle('dialog:openMedia', openFiles);
