// ============================================================
// store.js — persistência local (IndexedDB) e estado reativo
// ============================================================

const DB_NAME = 'orcamento-familiar-v2';
const DB_VERSION = 1;

let _db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('entries')) db.createObjectStore('entries', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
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
  getAll: (store) => withStore(store, 'readonly', (s) => requestToPromise(s.getAll())),
  get: (store, key) => withStore(store, 'readonly', (s) => requestToPromise(s.get(key))),
  put: (store, value) => withStore(store, 'readwrite', (s) => requestToPromise(s.put(value))),
  delete: (store, key) => withStore(store, 'readwrite', (s) => requestToPromise(s.delete(key))),
  clear: (store) => withStore(store, 'readwrite', (s) => requestToPromise(s.clear()))
};

export const Entries = {
  async listAll() {
    const all = await DB.getAll('entries');
    return all.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
  },
  async save(entry) {
    if (!entry.id) entry.id = uidLocal();
    entry.mes = entry.data ? entry.data.slice(0, 7) : '';
    await DB.put('entries', entry);
    return entry;
  },
  async remove(id) {
    await DB.delete('entries', id);
    await DB.delete('photos', id);
  }
};

export const Photos = {
  save: (id, dataUrl) => DB.put('photos', { id, dataUrl }),
  get: (id) => DB.get('photos', id),
  async all() {
    return DB.getAll('photos');
  }
};

export const Settings = {
  async get(key, fallback) {
    const s = await DB.get('settings', key);
    return s ? s.value : fallback;
  },
  set: (key, value) => DB.put('settings', { key, value })
};

function uidLocal() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ---------- Estado reativo da aplicação ----------

export const state = {
  mes: '',
  entries: [],
  metas: {},
  _subs: []
};

export function subscribe(fn) {
  state._subs.push(fn);
  return () => {
    state._subs = state._subs.filter((f) => f !== fn);
  };
}

function notify() {
  for (const fn of state._subs) {
    try { fn(); } catch (e) { console.error(e); }
  }
}

export async function carregarState() {
  let entries = await Entries.listAll();
  const metas = await Settings.get('metas', {});
  if (!entries.length) await migrarDadosAntigos();
  entries = await Entries.listAll();
  state.entries = entries;
  state.metas = metas || {};
  if (!state.mes) state.mes = mesAtual();
  return state;
}

// Importa, uma única vez, os dados do app anterior (banco "orcamento-familiar").
// Preserva o histórico de quem já usava o aplicativo na versão antiga.
async function migrarDadosAntigos() {
  try {
    if (await Settings.get('migrado', false)) return;
    const legado = await abrirBancoLegado();
    if (legado && legado.entries && legado.entries.length) {
      for (const e of legado.entries) {
        if (e && e.id) await Entries.save(e);
      }
      for (const p of legado.photos || []) {
        if (p && p.id && p.dataUrl) await Photos.save(p.id, p.dataUrl);
      }
      const metasSetting = (legado.settings || []).find((s) => s && s.key === 'metas');
      if (metasSetting && metasSetting.value) await Settings.set('metas', metasSetting.value);
      console.log('[migração] dados do aplicativo anterior importados');
    }
    await Settings.set('migrado', true);
  } catch (e) {
    console.warn('[migração] falhou', e);
    await Settings.set('migrado', true);
  }
}

function abrirBancoLegado() {
  return new Promise((resolve) => {
    let req;
    try {
      req = indexedDB.open('orcamento-familiar', 1);
    } catch (e) {
      resolve(null);
      return;
    }
    req.onerror = () => resolve(null);
    req.onsuccess = () => {
      const db = req.result;
      try {
        const tx = db.transaction(['entries', 'photos', 'settings'], 'readonly');
        const eReq = tx.objectStore('entries').getAll();
        const pReq = tx.objectStore('photos').getAll();
        const sReq = tx.objectStore('settings').getAll();
        tx.oncomplete = () => resolve({ entries: eReq.result, photos: pReq.result, settings: sReq.result });
        tx.onerror = () => resolve(null);
      } catch (err) {
        resolve(null);
      }
    };
  });
}

export async function salvarMetas(metas) {
  state.metas = metas;
  await Settings.set('metas', metas);
  notify();
}

export async function recarregarEntries() {
  state.entries = await Entries.listAll();
  notify();
}

function mesAtual() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export async function limparTudo() {
  await DB.clear('entries');
  await DB.clear('photos');
  await DB.clear('settings');
  state.entries = [];
  state.metas = {};
  await Settings.set('metas', {});
  notify();
}