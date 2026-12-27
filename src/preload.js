'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('tower', {
  info: () => ipcRenderer.invoke('info'),
  start: (key, remember) => ipcRenderer.invoke('start', key, remember),
  stop: () => ipcRenderer.invoke('stop'),
  forget: () => ipcRenderer.invoke('forget'),
  report: (text) => ipcRenderer.invoke('report', text),
  cameraSettings: () => ipcRenderer.invoke('camera-settings'),
  onSense: (fn) => ipcRenderer.on('sense', (_e, m) => fn(m)),
});
