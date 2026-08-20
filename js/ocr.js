// ============================================================
// ocr.js — leitura de notas fiscais (Tesseract.js, 100% local)
// ============================================================

const CORES = [
  { nome: 'simd', arquivo: 'tesseract-core-simd.wasm.js', requerSimd: true },
  { nome: 'compat', arquivo: 'tesseract-core.wasm.js', requerSimd: false }
];

function suportaSimd() {
  try {
    if (!window.WebAssembly || typeof WebAssembly.validate !== 'function') return false;
    const modulo = new Uint8Array([
      0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123,
      3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11
    ]);
    return WebAssembly.validate(modulo);
  } catch (e) {
    return false;
  }
}

function comTimeout(promise, ms, msg) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(msg)), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); }
    );
  });
}

let _worker = null;
let _carregando = null;

export function getWorker(onProgress) {
  if (_worker) return Promise.resolve(_worker);
  if (_carregando) return _carregando;
  const base = new URL('vendor/tesseract/', window.location.href).href;
  const erros = [];
  _carregando = (async () => {
    for (const core of CORES) {
      if (core.requerSimd && !suportaSimd()) continue;
      try {
        const w = await comTimeout(
          Tesseract.createWorker('por', 1, {
            workerPath: base + 'worker.min.js',
            corePath: base + core.arquivo,
            langPath: base,
            gzip: false,
            logger: (m) => {
              if (typeof onProgress === 'function') onProgress(m);
            }
          }),
          180000,
          'tempo esgotado ao carregar o OCR (' + core.nome + ')'
        );
        _worker = w;
        return w;
      } catch (err) {
        erros.push(core.nome + ': ' + err.message);
      }
    }
    throw new Error('Não foi possível iniciar o OCR. ' + erros.join(' | '));
  })();
  _carregando.catch(() => { _carregando = null; });
  return _carregando;
}

export async function reconhecerTexto(image, onProgress) {
  const worker = await getWorker(onProgress);
  const { data } = await comTimeout(
    worker.recognize(image),
    300000,
    'tempo esgotado ao ler a nota'
  );
  return data.text;
}

// ---------- Parsing do texto extraído ----------

function normalizarLinhas(texto) {
  return texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.replace(/\s+/g, ' '));
}

function parseValor(str) {
  if (!str) return null;
  const m = String(str).replace(/\s/g, '').match(/(\d[\d.,]*)/);
  if (!m) return null;
  let s = m[1];
  if (s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes('.')) {
    const parts = s.split('.');
    if (parts.length > 2 || parts[parts.length - 1].length === 2) {
      s = parts.slice(0, -1).join('') + '.' + parts[parts.length - 1];
    }
  }
  const v = parseFloat(s);
  return isFinite(v) ? v : null;
}

function parseData(linhas) {
  const re = /(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/;
  for (const l of linhas) {
    const m = l.match(re);
    if (!m) continue;
    let dd = parseInt(m[1], 10);
    let mm = parseInt(m[2], 10);
    let yyyy = parseInt(m[3], 10);
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) continue;
    if (yyyy < 100) yyyy += 2000;
    const dt = new Date(yyyy, mm - 1, dd);
    if (dt.getDate() === dd && dt.getMonth() === mm - 1 && dt.getFullYear() === yyyy) {
      return `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
  }
  return null;
}

function parseCnpj(linhas) {
  const re = /CNPJ[:\s]*([\d.\/-]{14,18})/i;
  for (const l of linhas) {
    const m = l.match(re);
    if (m) return m[1];
  }
  const re2 = /(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/;
  for (const l of linhas) {
    const m = l.match(re2);
    if (m) return m[1];
  }
  return null;
}

function parseLoja(linhas) {
  const idxCnpj = linhas.findIndex((l) => /CNPJ/i.test(l) || /\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/.test(l));
  const limite = idxCnpj === -1 ? Math.min(3, linhas.length) : idxCnpj;
  const candidatos = linhas.slice(0, limite).filter((l) => {
    return !/CNPJ|IE\b|IM\b|NOTA FISCAL|CUPOM|VENDA|TOTAL|EMITIDA|SISTEMA/i.test(l);
  });
  return candidatos.join(' ') || 'Nota fiscal';
}

function parseTotal(linhas) {
  const linhasNorm = linhas.map((l) => l.replace(/[®©™]/g, ''));
  for (let i = 0; i < linhasNorm.length; i++) {
    const l = linhasNorm[i];
    if (/TOTAL|VALOR TOTAL|TOTAL A PAGAR|TOTAL A RECEBER|TOTAL GERAL|TOTAL R\$/.test(l)) {
      const inline = parseValor(l);
      if (inline != null) return inline;
      const next = linhasNorm[i + 1];
      if (next) {
        const v = parseValor(next);
        if (v != null) return v;
      }
    }
  }
  const reTotal = /(?:TOTAL|SUBTOTAL)[:\s]*R?\$?\s*([\d.,]+)/i;
  for (const l of linhasNorm) {
    const m = l.match(reTotal);
    if (m) {
      const v = parseValor(m[1]);
      if (v != null) return v;
    }
  }
  const idx = linhasNorm.findIndex((l) => /TOTAL/.test(l));
  if (idx !== -1) {
    const v = parseValor(linhasNorm[idx]);
    if (v != null) return v;
    for (let i = idx + 1; i < Math.min(idx + 5, linhasNorm.length); i++) {
      const l = linhasNorm[i];
      if (/^R?\$?\s*[\d.,]+$/.test(l) || /R?\$/.test(l)) {
        const v2 = parseValor(l);
        if (v2 != null && v2 > 0) return v2;
      }
    }
  }
  return null;
}

function parsePagamento(linhas) {
  const re = /DINHEIRO|CR[ÉE]DITO|D[ÉE]BITO|PIX|CART[ÃA]O|CHEQUE|VALE/i;
  for (const l of linhas) {
    const m = l.match(re);
    if (m) return m[0];
  }
  return null;
}

function parseItens(linhas) {
  const itens = [];
  const reItem = /^(\d{1,4})\s+(.+?)\s+([\d.,]+)$/;
  for (const l of linhas) {
    if (/TOTAL|SUBTOTAL|TROCO|DESCONTO|CART[AÃ]O|DINHEIRO|PIX|CNPJ|NOTA FISCAL|CUPOM|VENDA|PAGAMENTO/.test(l)) continue;
    const m = l.match(reItem);
    if (m) {
      const valor = parseValor(m[3]);
      if (valor != null) {
        itens.push({ qtd: parseInt(m[1], 10), nome: m[2], valor });
      }
    }
  }
  return itens.slice(0, 20);
}

export function parseNotaFiscal(texto) {
  const linhas = normalizarLinhas(texto);
  return {
    loja: parseLoja(linhas),
    cnpj: parseCnpj(linhas),
    data: parseData(linhas),
    total: parseTotal(linhas),
    pagamento: parsePagamento(linhas),
    itens: parseItens(linhas),
    texto: texto
  };
}