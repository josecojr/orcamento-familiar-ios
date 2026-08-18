const DB_NAME = 'orcamento-familiar';
const DB_VERSION = 1;

let _db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('entries')) {
        db.createObjectStore('entries', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('photos')) {
        db.createObjectStore('photos', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function requestToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getDB() {
  if (!_db) _db = await openDB();
  return _db;
}

async function withStore(storeName, mode, fn) {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const t = db.transaction(storeName, mode);
    const store = t.objectStore(storeName);
    let result;
    Promise.resolve().then(() => fn(store)).then((r) => { result = r; }).catch(reject);
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

const DB = {
  getAll(store) {
    return withStore(store, 'readonly', (s) => requestToPromise(s.getAll()));
  },
  get(store, key) {
    return withStore(store, 'readonly', (s) => requestToPromise(s.get(key)));
  },
  put(store, value) {
    return withStore(store, 'readwrite', (s) => requestToPromise(s.put(value)));
  },
  add(store, value) {
    return withStore(store, 'readwrite', (s) => requestToPromise(s.add(value)));
  },
  delete(store, key) {
    return withStore(store, 'readwrite', (s) => requestToPromise(s.delete(key)));
  }
};

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

const Entries = {
  async listAll() {
    const all = await DB.getAll('entries');
    return all.sort((a, b) => (a.data < b.data ? 1 : -1));
  },
  async save(entry) {
    if (!entry.id) entry.id = uid();
    entry.mes = entry.data ? entry.data.slice(0, 7) : '';
    await DB.put('entries', entry);
    return entry;
  },
  async remove(id) {
    await DB.delete('entries', id);
    await DB.delete('photos', id);
  }
};

const Photos = {
  async save(id, dataUrl) {
    await DB.put('photos', { id, dataUrl });
  },
  async get(id) {
    return DB.get('photos', id);
  }
};

const Settings = {
  async get(key, fallback) {
    const s = await DB.get('settings', key);
    return s ? s.value : fallback;
  },
  async set(key, value) {
    await DB.put('settings', { key, value });
  }
};