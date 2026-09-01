// rapidocr-loader.js — loader dinâmico RapidOCR Web (client-side-ocr) com cache IndexedDB
// Tenta carregar via CDN (esm.sh) na primeira execução online. Após cache, funciona offline.
// Fallback automático para Tesseract se offline sem cache ou CDN bloqueado.

let _rapidEngine = null;
let _rapidPromise = null;

const CDN_CANDIDATES = [
  'https://esm.sh/client-side-ocr@2.1.0?bundle&target=es2022',
  'https://cdn.jsdelivr.net/npm/client-side-ocr@2.1.0/+esm'
];

async function tryImport(url) {
  try {
    // dynamic import com cache-bust controlado via importmap shim se necessário
    const mod = await import(/* @vite-ignore */ url);
    return mod;
  } catch (e) {
    console.warn('[RapidOCR] import falhou', url, e.message);
    return null;
  }
}

export async function getRapidOCREngine(onProgress) {
  if (_rapidEngine) return _rapidEngine;
  if (_rapidPromise) return _rapidPromise;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('offline-sem-cache-rapidocr');
  }

  _rapidPromise = (async () => {
    let mod = null;
    for (const url of CDN_CANDIDATES) {
      if (onProgress) onProgress({ status: 'loading rapidocr', progress: 0.1 });
      mod = await tryImport(url);
      if (mod) break;
    }
    if (!mod) throw new Error('cdn-indisponivel');

    // API varia entre versões: createRapidOCREngine / createOCREngine / RapidOCREngine
    const factory = mod.createRapidOCREngine || mod.createOCREngine || mod.default?.createRapidOCREngine;
    if (!factory) throw new Error('factory-nao-encontrada');

    const engine = factory({
      language: 'pt', // latin cobre pt-BR + en
      modelVersion: 'PP-OCRv4',
      modelType: 'mobile',
      cacheModels: true,
      // modelos serão cacheados em IndexedDB após primeiro download (~15MB)
    });

    if (onProgress) onProgress({ status: 'loading rapidocr', progress: 0.3 });
    await engine.initialize((p) => {
      if (onProgress) onProgress({ status: 'recognizing text', progress: 0.3 + (p.progress || 0) * 0.6 });
    });

    _rapidEngine = engine;
    console.log('[RapidOCR] engine inicializado (cache IndexedDB ativo)');
    return engine;
  })();

  _rapidPromise.catch(() => { _rapidPromise = null; });
  return _rapidPromise;
}

export async function rapidRecognize(image, onProgress) {
  const engine = await getRapidOCREngine(onProgress);
  // client-side-ocr aceita File, Blob, dataURL, ImageData, HTMLImageElement
  const result = await engine.processImage(image);
  // result: { text, blocks, confidence }
  return result?.text || result?.data?.text || '';
}

export function isRapidAvailable() {
  return !!_rapidEngine;
}
