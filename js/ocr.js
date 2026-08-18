let _worker = null;
let _workerBusy = false;

async function getWorker() {
  if (_worker) return _worker;
  _worker = await Tesseract.createWorker('por', 1, {
    workerPath: 'vendor/tesseract/worker.min.js',
    corePath: 'vendor/tesseract/tesseract-core-simd.wasm.js',
    langPath: 'vendor/tesseract',
    logger: (m) => {
      if (typeof window.onOcrProgress === 'function') window.onOcrProgress(m);
    }
  });
  return _worker;
}

async function reconhecerTexto(image) {
  const worker = await getWorker();
  _workerBusy = true;
  try {
    const { data } = await worker.recognize(image);
    return data.text;
  } finally {
    _workerBusy = false;
  }
}

function normalizarLinhas(texto) {
  return texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.replace(/\s+/g, ' '));
}

function parseValor(str) {
  if (!str) return null;
  const m = str.replace(/\s/g, '').match(/(\d[\d.,]*)/);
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

function parseNotaFiscal(texto) {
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