const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hub', {
  accounts: {
    list: () => ipcRenderer.invoke('accounts:list'),
    add: (account) => ipcRenderer.invoke('accounts:add', account),
    remove: (id) => ipcRenderer.invoke('accounts:remove', id),
  },
  library: {
    refresh: () => ipcRenderer.invoke('library:refresh'),
    cached: () => ipcRenderer.invoke('library:cached'),
  },
  switcher: {
    start: (payload) => ipcRenderer.invoke('switch:start', payload),
    confirm: (payload) => ipcRenderer.invoke('switch:confirm', payload),
  },
});
