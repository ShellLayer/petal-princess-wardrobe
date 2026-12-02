/* Keep the existing album format. All open tabs share the same twelve places. */
(() => {
  'use strict';
  const limit = 12;

  // Web Locks requires a secure context. Local HTTP games can serialize the
  // same short read/modify/write operation using a readwrite IDB transaction.
  function transactionLock(key, change) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open(key + '-lock', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('album');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('album', 'readwrite');
        let result;
        tx.objectStore('album').get(key).onsuccess = () => { result = change(true); };
        tx.oncomplete = () => { db.close(); resolve(result); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    });
  }

  function create(key, normalize) {
    let sessionAlbum = null, lastRead = [], lastRaw, canRead = false;

    function list() {
      if (sessionAlbum) return sessionAlbum;
      try {
        const raw = localStorage.getItem(key);
        canRead = true;
        if (raw === lastRaw) return lastRead;
        const items = JSON.parse(raw);
        const unique = new Map();
        for (const item of Array.isArray(items) ? items : []) {
          const entry = normalize(item);
          if (entry && !unique.has(entry.id)) unique.set(entry.id, entry);
        }
        lastRead = [...unique.values()];
        lastRaw = raw;
      } catch { canRead = false; }
      return lastRead;
    }

    async function save(entry, replaceId) {
      function change(canPersist) {
        const current = list();
        if (current.some(item => item.id === entry.id)) return {status: 'saved', persisted: !sessionAlbum};
        if (replaceId && !current.some(item => item.id === replaceId)) return {status: 'changed'};
        if (!replaceId && current.length >= limit) return {status: 'full'};
        const next = [entry, ...current.filter(item => item.id !== replaceId)];
        if (canPersist && canRead && !sessionAlbum) {
          try {
            const raw = JSON.stringify(next);
            localStorage.setItem(key, raw);
            lastRaw = raw;
            lastRead = next;
            return {status: 'saved', persisted: true};
          } catch { /* Keep this photo for the session if the browser is full. */ }
        }
        sessionAlbum = next;
        return {status: 'saved', persisted: false};
      }
      if (sessionAlbum) return change(false);
      if (navigator.locks?.request) {
        try { return await navigator.locks.request(key, () => change(true)); }
        catch { /* File viewers can expose the API while denying access. */ }
      }
      try { return await transactionLock(key, change); }
      catch { return change(false); }
    }
    return {list, save};
  }
  window.PrincessAlbum = Object.freeze({create});
})();
