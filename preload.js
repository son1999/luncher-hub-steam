const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hub', {
  accounts: {
    list: () => ipcRenderer.invoke('accounts:list'),
    remove: (id) => ipcRenderer.invoke('accounts:remove', id),
    update: (id, patch) => ipcRenderer.invoke('accounts:update', { id, patch }),
  },
  auth: {
    beginQr: () => ipcRenderer.invoke('auth:qr:begin'),
    cancelQr: (sessionId) => ipcRenderer.invoke('auth:qr:cancel', sessionId),
    credentials: (payload) => ipcRenderer.invoke('auth:credentials', payload),
    submitGuard: (sessionId, code) => ipcRenderer.invoke('auth:guard:submit', { sessionId, code }),
    finish: (payload) => ipcRenderer.invoke('auth:finish', payload),
    reauth: (payload) => ipcRenderer.invoke('auth:reauth', payload),
  },
  library: {
    refresh: () => ipcRenderer.invoke('library:refresh'),
    cached: () => ipcRenderer.invoke('library:cached'),
  },
  prefs: {
    get: () => ipcRenderer.invoke('prefs:get'),
    set: (patch) => ipcRenderer.invoke('prefs:set', patch),
  },
  switcher: {
    start: (payload) => ipcRenderer.invoke('switch:start', payload),
    confirm: (payload) => ipcRenderer.invoke('switch:confirm', payload),
  },
  // Chi cho phep dang ky lang nghe, khong lo ipcRenderer ra ngoai.
  onSwitchProgress: (cb) => {
    const handler = (_e, p) => cb(p);
    ipcRenderer.on('switch:progress', handler);
    return () => ipcRenderer.removeListener('switch:progress', handler);
  },
});
