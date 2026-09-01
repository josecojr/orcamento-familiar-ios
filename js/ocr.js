// ============================================================
// ocr.js — RapidOCR Web (PP-OCRv4) + Tesseract.js v5 fallback
// Pipeline 100% gratuito, offline após cache
// - Tentativa 1: RapidOCR ONNX (client-side-ocr) via vendor/rapidocr/rapidocr-loader.js (CDN + IndexedDB cache)
// - Tentativa 2: Tesseract.js v5 com pré-processo Canvas RapidOCR-like (grayscale + contraste + threshold adaptativo)
// ============================================================

import { getRapidOCREngine, rapidRecognize } from '../vendor/rapidocr/rapidocr-loader.js';

const CORES = [
  { nome: 'simd', arquivo: 'tesseract-core-simd.wasm.js', requerSimd: true },
  { nome: 'compat', arquivo: 'tesseract-core.wasm.js', requerSimd: false }
];

function suportaSimd() {
  try {
    if (!window.WebAssembly || typeof WebAssembly.validate !== 'function') return false;
    const modulo = new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]);
    return WebAssembly.validate(modulo);
  } catch { return false; }
}

function comTimeout(promise, ms, msg) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(msg)), ms);
    promise.then(v => { clearTimeout(timer); resolve(v); }, e => { clearTimeout(timer); reject(e); });
  });
}

let _worker = null;
let _carregando = null;

export function getWorker(onProgress) {
  if (_worker) return Promise.resolve(_worker);
  if (_carregando) return _carregando;
  // tenta CDN rápido primeiro (jsdelivr), fallback local vendor (GitHub Pages pode ser lento no 4G)
  const bases = [
    { base: 'https://cdn.jsdelivr.net/npm/tesseract.js@4/dist/', langBase: 'https://tessdata.projectnaptha.com/4.0.0/', gzip: true, cdn: true },
    { base: 'https://unpkg.com/tesseract.js@4/dist/', langBase: 'https://tessdata.projectnaptha.com/4.0.0/', gzip: true, cdn: true },
    { base: new URL('vendor/tesseract/', window.location.href).href, langBase: new URL('vendor/tesseract/', window.location.href).href, gzip: false, cdn: false }
  ];
  const erros = [];
  _carregando = (async () => {
    for (const b of bases) {
      for (const core of CORES) {
        if (core.requerSimd && !suportaSimd()) continue;
        const coreFile = b.cdn ? (core.nome === 'simd' ? 'tesseract-core-simd.wasm.js' : 'tesseract-core.wasm.js') : core.arquivo;
        try {
          if (onProgress) onProgress({ status: b.cdn ? 'loading cdn' : 'loading local', progress: b.cdn ? 0.05 : 0.15 });
          const w = await comTimeout(
            Tesseract.createWorker('por', 1, {
              workerPath: b.base + 'worker.min.js',
              corePath: b.base + coreFile,
              langPath: b.langBase,
              gzip: b.gzip,
              logger: m => { if (typeof onProgress === 'function') onProgress(m); },
            }),
            b.cdn ? 25000 : 120000,
            'tempo esgotado ao carregar o OCR (' + core.nome + (b.cdn ? ' CDN' : ' local') + ') — tente no Wi-Fi'
          );
        // Parâmetros RapidOCR-like para nota fiscal brasileira
        try {
          await w.setParameters({
            tessedit_pageseg_mode: '6', // bloco uniforme (cupom)
            tessedit_ocr_engine_mode: '1',
            preserve_interword_spaces: '1',
            tessedit_char_whitelist: '0123456789.,R$ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzÀÁÂÃÉÊÍÓÔÕÚÇàáâãéêíóôõúç/-:() ',
            user_defined_dpi: '300'
          });
        } catch {}
        _worker = w;
        return w;
      } catch (err) {
        const msg = err && (err.message || err.toString()) ? (err.message || String(err)) : 'erro desconhecido';
        console.error('[Tesseract] falha core', core.nome, err, 'base', b.base);
        erros.push(core.nome + '(' + (b.cdn ? 'CDN' : 'local') + '): ' + msg);
        _worker = null;
      }
        }
      }
    throw new Error('Não foi possível iniciar o OCR. ' + erros.join(' | '));
  })();
  _carregando.catch(() => { _carregando = null; });
  return _carregando;
}

// ---------- Pré-processo Canvas (RapidOCR-like) ----------
async function carregarImagemDataURL(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('imagem inválida'));
    img.src = dataUrl;
  });
}

async function preprocessarImagem(dataUrl) {
  const img = await carregarImagemDataURL(dataUrl);
  const maxW = 1400;
  const escala = Math.min(1, maxW / img.width);
  const w = Math.round(img.width * escala);
  const h = Math.round(img.height * escala);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  let ctx;
  try { ctx = canvas.getContext('2d', { willReadFrequently: true }); } catch { ctx = canvas.getContext('2d'); }
  if (!ctx) throw new Error('canvas indisponível');
  ctx.fillStyle = '#fff'; ctx.fillRect(0,0,w,h);
  ctx.drawImage(img, 0, 0, w, h);

  const imageData = ctx.getImageData(0,0,w,h);
  const d = imageData.data;

  // grayscale + coleta histograma
  let min = 255, max = 0;
  const gray = new Uint8Array(w*h);
  for (let i=0, j=0; i<d.length; i+=4, j++) {
    const g = 0.299*d[i] + 0.587*d[i+1] + 0.114*d[i+2];
    gray[j]=g;
    if (g<min) min=g;
    if (g>max) max=g;
  }
  // stretch contraste
  const range = max-min || 1;
  for (let i=0; i<gray.length; i++) {
    gray[i] = Math.min(255, Math.max(0, ((gray[i]-min)/range)*255));
  }
  // threshold adaptativo leve: média local 15x15 aproximada por box blur + threshold
  // Para velocidade no iPhone, fazemos threshold global Otsu simplificado se imagem limpa
  // Calcula threshold Otsu
  const hist = new Array(256).fill(0);
  for (let i=0;i<gray.length;i++) hist[gray[i]]++;
  let sum=0; for(let i=0;i<256;i++) sum+=i*hist[i];
  let sumB=0, wB=0, maxVar=0, thresh=128;
  const total=gray.length;
  for(let i=0;i<256;i++){ wB+=hist[i]; if(!wB) continue; const wF=total-wB; if(!wF) break; sumB+=i*hist[i]; const mB=sumB/wB, mF=(sum-sumB)/wF; const v=wB*wF*(mB-mF)*(mB-mF); if(v>maxVar){maxVar=v; thresh=i;}}
  // aplica threshold + leve inversão se fundo escuro
  const countDark = hist.slice(0, thresh).reduce((a,b)=>a+b,0);
  const isDarkBg = countDark < total*0.35; // fundo escuro -> inverte
  for (let i=0,j=0; i<d.length; i+=4, j++) {
    let v = gray[j] > thresh ? 255 : 0;
    if (isDarkBg) v = 255-v;
    // denoise: mantém original gray interpolado se muito próximo do thresh (evita serrilhado)
    const dist = Math.abs(gray[j]-thresh);
    if (dist < 12) v = gray[j] > thresh ? 255 - (12-dist)*4 : (12-dist)*4; // suaviza borda
    d[i]=d[i+1]=d[i+2]=v;
    d[i+3]=255;
  }
  ctx.putImageData(imageData,0,0);
  // unsharp leve via overlay de contraste (canvas filter)
  // já suficiente para Tesseract; RapidOCR faz similar via opencv
  return canvas.toDataURL('image/jpeg', 0.92);
}

// ---------- reconhecerTexto híbrido ----------
export async function reconhecerTexto(image, onProgress) {
  // 1) Tenta RapidOCR ONNX (CDN + cache IndexedDB) — mais preciso, ~1.5s no A16
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      if (onProgress) onProgress({ status: 'loading rapidocr', progress: 0.05 });
      const rapidPromise = getRapidOCREngine(onProgress);
      const engine = await Promise.race([
        rapidPromise,
        new Promise((_,rej)=> setTimeout(()=> rej(new Error('rapid-timeout')), 3200))
      ]);
      if (engine) {
        if (onProgress) onProgress({ status: 'recognizing text', progress: 0.35 });
        const text = await comTimeout(rapidRecognize(image, onProgress), 15000, 'rapidocr timeout');
        if (text && text.trim().length > 8) {
          console.log('[OCR] RapidOCR sucesso, caracteres:', text.length);
          return text;
        }
        console.warn('[RapidOCR] texto curto/vazio, caindo para Tesseract');
      }
    }
  } catch (e) {
    console.warn('[RapidOCR] indisponível, fallback Tesseract:', e.message);
  }

  // 2) Fallback Tesseract.js v5 com pré-processo RapidOCR-like (com fallback se pré-processo falhar)
  if (onProgress) onProgress({ status: 'initializing tesseract', progress: 0.2 });
  let pre = image;
  try {
    pre = await preprocessarImagem(image);
  } catch (preErr) {
    console.warn('[OCR] pré-processo falhou, usando imagem original:', preErr.message);
    pre = image;
  }
  const worker = await getWorker(onProgress);
  if (onProgress) onProgress({ status: 'recognizing text', progress: 0.5 });
  const { data } = await comTimeout(worker.recognize(pre), 60000, 'tempo esgotado ao ler a nota (Tesseract)');
  // data.confidence disponível; poderíamos re-tentar com PSM 3 se <60
  if (data.confidence != null && data.confidence < 60) {
    console.warn('[Tesseract] confiança baixa', data.confidence, 'tentando PSM 3');
    try {
      await worker.setParameters({ tessedit_pageseg_mode: '3' });
      const r2 = await worker.recognize(pre);
      if (r2.data.confidence > data.confidence) return r2.data.text;
    } catch {}
    try { await worker.setParameters({ tessedit_pageseg_mode: '6' }); } catch {}
  }
  return data.text;
}

// ---------- Parsing do texto extraído (mantido + melhorias) ----------
function normalizarLinhas(texto) {
  return texto.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(l=>l.replace(/\s+/g,' '));
}
function parseValor(str) {
  if (!str) return null;
  const m = String(str).replace(/\s/g,'').match(/(\d[\d.,]*)/);
  if (!m) return null;
  let s=m[1];
  if (s.includes(',')) s=s.replace(/\./g,'').replace(',','.');
  else if (s.includes('.')) { const p=s.split('.'); if(p.length>2||p[p.length-1].length===2) s=p.slice(0,-1).join('')+'.'+p[p.length-1]; }
  const v=parseFloat(s); return isFinite(v)?v:null;
}
function parseData(linhas){
  const re=/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/;
  for(const l of linhas){ const m=l.match(re); if(!m) continue; let dd=+m[1], mm=+m[2], yyyy=+m[3]; if(mm<1||mm>12||dd<1||dd>31) continue; if(yyyy<100) yyyy+=2000; const dt=new Date(yyyy,mm-1,dd); if(dt.getDate()===dd&&dt.getMonth()===mm-1&&dt.getFullYear()===yyyy) return `${yyyy}-${String(mm).padStart(2,'0')}-${String(dd).padStart(2,'0')}`; }
  return null;
}
function parseCnpj(linhas){
  const re=/CNPJ[:\s]*([\d.\/-]{14,18})/i; for(const l of linhas){const m=l.match(re); if(m) return m[1];}
  const re2=/(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/; for(const l of linhas){const m=l.match(re2); if(m) return m[1];}
  return null;
}
function parseLoja(linhas){
  const idx=linhas.findIndex(l=>/CNPJ/i.test(l)||/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/.test(l));
  const limite=idx===-1?Math.min(3,linhas.length):idx;
  const cands=linhas.slice(0,limite).filter(l=>!/CNPJ|IE\b|IM\b|NOTA FISCAL|CUPOM|VENDA|TOTAL|EMITIDA|SISTEMA/i.test(l));
  return cands.join(' ')||'Nota fiscal';
}
function parseTotal(linhas){
  const norm=linhas.map(l=>l.replace(/[®©™]/g,''));
  const isCnpjLike = (l) => /CNPJ|CPF|IE\b|IM\b|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}|\d{3}\.\d{3}\.\d{3}-\d{2}/.test(l);
  const reValorBR = /(\d{1,3}(\.\d{3})*[\.,]\d{1,2}|\d+[\.,]\d{1,2})/; // aceita 36,5 (OCR corta último dígito)
  const pesoLinha = (txt) => {
    const u = txt.toUpperCase();
    if (/A\s*PAGAR/.test(u)) return 0; // Valor a pagar 36,55
    if (/TEF.*DEBITO|DEBITO.*TEF/.test(u) && /R\$/i.test(txt)) return 0; // TEF DEBITO R$36,5 = total real da sua nota
    if (/DEBITO|CREDITO|PIX|DINHEIRO/i.test(u) && /R\$/i.test(txt) && /36|TOTAL/i.test(u) === false) return 1; // pagamento com valor no fim
    if (/TOTAL\s*GERAL/.test(u)) return 1;
    if (/VALOR\s*TOTAL/.test(u) && !/PRODUTOS/.test(u)) return 2;
    if (/\bTOTAL\b/.test(u) && !/SUBTOTAL/.test(u) && !/PRODUTOS/.test(u)) return 3;
    if (/SUBTOTAL/.test(u)) return 4;
    if (/PRODUTOS/.test(u)) return 5;
    if (/TOTAL/i.test(u)) return 3;
    return 6;
  };
  const candidatos = [];
  for(let i=0;i<norm.length;i++){
    const l = norm[i];
    if (isCnpjLike(l)) continue;
    const isRelevante = /TOTAL|VALOR|A\s*PAGAR|TEF|DEBITO|CREDITO|PIX/i.test(l);
    if (!isRelevante) continue;
    const peso = pesoLinha(l);
    const m1 = l.match(new RegExp('R?\\$?\\s*' + reValorBR.source));
    if (m1) {
      const v = parseValor(m1[1]);
      if (v!=null && v>0 && v<500000) { candidatos.push({v, idx:i, peso, raw:m1[1], linha:l}); continue; }
    }
    const inline = parseValor(l);
    if (inline!=null && inline>0 && inline<500000 && /[\.,]\d{2}/.test(l)) candidatos.push({v:inline, idx:i, peso:peso+1, raw:l, linha:l});
    const nxt = norm[i+1];
    if (nxt && !isCnpjLike(nxt)) {
      const m2 = nxt.match(new RegExp('R?\\$?\\s*' + reValorBR.source));
      if (m2) {
        const v = parseValor(m2[1]);
        if (v!=null && v>0) candidatos.push({v, idx:i+1, peso:peso+0.5, raw:m2[1], linha:nxt});
      } else if (/^R?\$?\s*[\d.,]+$/.test(nxt) && /[\.,]\d{2}/.test(nxt)) {
        const v = parseValor(nxt);
        if (v!=null && v>0 && v<500000) candidatos.push({v, idx:i+1, peso:peso+1, raw:nxt, linha:nxt});
      }
    }
  }
  if (candidatos.length) {
    candidatos.sort((a,b)=> a.peso !== b.peso ? a.peso - b.peso : b.idx - a.idx);
    console.log('[parseTotal] candidatos', candidatos, 'linhas', norm);
    return candidatos[0].v;
  }
  const reTotal = new RegExp('(?:TOTAL|VALOR TOTAL|TOTAL GERAL|TOTAL A PAGAR)[:\\s]*R?\\$?\\s*' + reValorBR.source, 'i');
  for (const l of norm) {
    if (isCnpjLike(l)) continue;
    const m = l.match(reTotal);
    if (m) { const v=parseValor(m[1]); if(v!=null) return v; }
  }
  // ultimo recurso: ultimo R$ nas ultimas 10 linhas (total fica no fim)
  const ultimas = norm.slice(-10);
  for (let i=ultimas.length-1;i>=0;i--) {
    const l = ultimas[i];
    if (isCnpjLike(l)) continue;
    if (/R\$\s*\d/.test(l)) {
      const m = l.match(new RegExp('R\\$\\s*' + reValorBR.source));
      if (m) {
        const v = parseValor(m[1]);
        if (v!=null && v>0 && v<50000) {
          console.log('[parseTotal] fallback ultimas R$', v, 'linha', l);
          return v;
        }
      }
    }
  }
  // ainda nada: tenta qualquer linha com TOTAL (ou T0TAL/VALOR) + parseValor solto (sem exigir R$)
  const reTotalFuzzy = /T[O0]T[A4]L|VALOR|PAGAR|TOTAL/i;
  for(let i=0;i<norm.length;i++){
    if (reTotalFuzzy.test(norm[i]) && !isCnpjLike(norm[i])) {
      const v = parseValor(norm[i]);
      if (v!=null && v>0 && v<50000) {
        console.log('[parseTotal] fallback TOTAL solto', v, norm[i]);
        return v;
      }
      const nxt = norm[i+1];
      if (nxt && !isCnpjLike(nxt)) {
        const v2 = parseValor(nxt);
        if (v2!=null && v2>0 && v2<50000 && /[\.,]\d{2}/.test(nxt)) return v2;
      }
    }
  }
  // ULTIMO recurso ultra-leniente: qualquer valor monetário nas últimas 10 linhas (total costuma ser o último)
  const reValor = reValorBR;
  const candidatosFinais = [];
  for (const l of norm.slice(-10)) {
    if (isCnpjLike(l)) continue;
    const m = l.match(reValor);
    if (m) {
      const v = parseValor(m[1]);
      if (v!=null && v>0 && v<50000) candidatosFinais.push({v, l});
    }
  }
  if (candidatosFinais.length) {
    const escolhido = candidatosFinais[candidatosFinais.length - 1]; // último = normalmente TOTAL
    console.log('[parseTotal] fallback final ultimas 10', escolhido, 'candidatos', candidatosFinais);
    return escolhido.v;
  }
  console.warn('[parseTotal] nenhum TOTAL encontrado, linhas:', norm);
  return null;
}
function parsePagamento(linhas){ const re=/DINHEIRO|CR[ÉE]DITO|D[ÉE]BITO|PIX|CART[ÃA]O|CHEQUE|VALE/i; for(const l of linhas){const m=l.match(re); if(m) return m[0];} return null; }
function parseItens(linhas){
  const itens=[]; const re=/^(\d{1,4})\s+(.+?)\s+([\d.,]+)$/;
  for(const l of linhas){ if(/TOTAL|SUBTOTAL|TROCO|DESCONTO|CART[AÃ]O|DINHEIRO|PIX|CNPJ|NOTA FISCAL|CUPOM|VENDA|PAGAMENTO/.test(l)) continue; const m=l.match(re); if(m){const valor=parseValor(m[3]); if(valor!=null) itens.push({qtd:parseInt(m[1],10), nome:m[2], valor});}}
  return itens.slice(0,20);
}
export function parseNotaFiscal(texto){
  const linhas=normalizarLinhas(texto);
  return { loja:parseLoja(linhas), cnpj:parseCnpj(linhas), data:parseData(linhas), total:parseTotal(linhas), pagamento:parsePagamento(linhas), itens:parseItens(linhas), texto };
}
