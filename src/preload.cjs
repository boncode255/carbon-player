const { contextBridge, ipcRenderer, webUtils } = require('electron');
const { pathToFileURL } = require('url');

contextBridge.exposeInMainWorld('carbon', {
  openMedia: () => ipcRenderer.invoke('dialog:openMedia'),
  onMediaOpen: (callback) => ipcRenderer.on('media:open', (_event, paths) => callback(paths)),
  onMediaCommand: (callback) => ipcRenderer.on('media:command', (_event, command) => callback(command)),
  onMediaSeek: (callback) => ipcRenderer.on('media:seek', (_event, seconds) => callback(seconds)),
  fileToUrl: (file) => pathToFileURL(webUtils.getPathForFile(file)).href,
  pathToUrl: (filePath) => pathToFileURL(filePath).href
});
