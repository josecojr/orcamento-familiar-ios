// ============================================================
// voz.js — interpretação de comandos por voz (pt-BR)
// ============================================================

const NUM = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, três: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15,
  dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
  cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300,
  quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500,
  seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700,
  oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900,
  mil: 1000, meio: 0.5
};

function numeroPalavras(texto) {
  const tokens = String(texto || '').toLowerCase().split(/\s+/).filter(Boolean);
  let total = 0;
  let corrente = 0;
  for (const tok of tokens) {
    if (tok === 'e' || tok === 'com' || tok === 'virgula' || tok === 'vírgula') continue;
    const v = NUM[tok];
    if (v === undefined) return null;
    if (tok === 'mil') {
      total += (corrente || 1) * 1000;
      corrente = 0;
    } else if (tok === 'meio') {
      corrente += 0.5;
    } else {
      corrente += v;
    }
  }
  return total + corrente;
}

function paraNumero(str) {
  return parseFloat(String(str).replace(/\./g, '').replace(',', '.'));
}

function numeroPalavrasSuffix(texto) {
  const tokens = String(texto || '').trim().split(/\s+/).filter(Boolean);
  for (let i = 0; i < tokens.length; i++) {
    const n = numeroPalavras(tokens.slice(i).join(' '));
    if (n != null && n > 0) return { valor: n, indice: i };
  }
  return null;
}

function extrairValor(texto) {
  const t = ' ' + String(texto).toLowerCase() + ' ';
  let reais = null;
  let start = -1;
  let end = -1;

  const mR = t.match(/(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:reais|real)/);
  const mRS = t.match(/r\$\s*(\d{1,4}(?:[.,]\d{1,2})?)/);

  if (mR) {
    reais = paraNumero(mR[1]);
    start = mR.index;
    end = mR.index + mR[0].length;
  } else if (mRS) {
    reais = paraNumero(mRS[1]);
    start = mRS.index;
    end = mRS.index + mRS[0].length;
  } else {
    let idx = -1;
    let palavra = '';
    const reReais = /\s(?:reais|real)\b/g;
    let m;
    while ((m = reReais.exec(t))) {
      idx = m.index;
      palavra = m[0].trim();
    }
    if (idx >= 0) {
      const prefix = t.slice(0, idx);
      const suf = numeroPalavrasSuffix(prefix);
      if (suf) {
        const prefixTokens = prefix.trim().split(/\s+/);
        const amountStr = prefixTokens.slice(suf.indice).join(' ');
        reais = suf.valor;
        start = prefix.lastIndexOf(amountStr);
        end = idx + palavra.length + 1;
      }
    }
  }

  let centavos = 0;
  if (reais != null) {
    const resto = t.slice(end);
    let add = 0;
    const mC1 = resto.match(/^\s*(?:e\s+)?(\d{1,2})(?:\s+centavos)?/);
    const mC2 = resto.match(/^\s*e\s*((?:[a-zçãõáéíóúâêô]+\s*)+?)\s+centavos/);
    const mC3 = resto.match(/^\s*e\s*((?:[a-zçãõáéíóúâêô]+\s*){1,5})(?=$|[,.!?]|\s)/);
    if (mC1 && Number(mC1[1]) < 100) {
      centavos = Number(mC1[1]);
      add = mC1[0].length;
    } else if (mC2) {
      const c = numeroPalavras(mC2[1]);
      if (c != null && c < 100) { centavos = Math.round(c); add = mC2[0].length; }
    } else if (/^\s*e\s*meio\b/.test(resto)) {
      centavos = 50;
      add = /^\s*e\s*meio/.exec(resto)[0].length;
    } else if (mC3) {
      const c = numeroPalavras(mC3[1]);
      if (c != null && c < 100) { centavos = Math.round(c); add = mC3[0].length; }
    }
    end += add;
  }

  let valor = null;
  if (reais != null) {
    valor = reais + centavos / 100;
  } else {
    const mD = t.match(/(\d{1,4}(?:[.,]\d{1,2})?)/);
    if (mD) {
      valor = paraNumero(mD[1]);
      start = mD.index;
      end = mD.index + mD[0].length;
    } else {
      const palavras = String(texto).trim().split(/\s+/).filter(Boolean);
      const n = numeroPalavras(palavras.join(' '));
      if (palavras.length && palavras.length <= 4 && n != null && n > 0) {
        valor = n;
        start = 0;
        end = String(texto).length;
      }
    }
  }

  const trecho = start >= 0 ? t.slice(start, end).trim() : '';
  return { valor: valor != null ? Math.round(valor * 100) / 100 : null, trecho };
}

function detectarTipo(texto) {
  const cands = [];
  const mTipo = texto.match(/\b(apliqu\w*|invest\w*|aplica[a-zçãõáéíóúâêô]*|guard\w*)/);
  const mReceita = texto.match(/\b(receb\w*|receita|renda|sal[aá]ri\w*|ganh\w*|dep[oó]sit\w*|d[ée]cimo|f[eé]rias|b[oô]nus|nota fiscal|cr[eé]dito)\w*/);
  const mDespesa = texto.match(/\b(despesa|gast\w*|pagu\w*|compr\w*|boleto|conta de)\w*/);
  if (mTipo) cands.push({ i: mTipo.index, tipo: 'aplicacao' });
  if (mReceita) cands.push({ i: mReceita.index, tipo: 'receita' });
  if (mDespesa) cands.push({ i: mDespesa.index, tipo: 'despesa' });
  if (!cands.length) return 'despesa';
  cands.sort((a, b) => a.i - b.i);
  return cands[0].tipo;
}

function limparDescricao(texto, tipo) {
  const PREPS = new Set(['da', 'de', 'do', 'das', 'dos', 'em', 'no', 'na', 'nos', 'nas', 'com', 'para']);
  const strip = /\b(lan[cç][aã]r|lan[cç]amento|anotar|adicionar|registrar|fazer|vou|comprar|ditar|ditado)\b|\b(despesa|gast\w*|pag\w*|receb\w*|ganhei|ganhou|compra)\b/gi;
  let t = texto
    .replace(strip, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  let words = t.split(/\s+/).filter(Boolean);
  while (words.length && PREPS.has(words[0])) words.shift();
  while (words.length && PREPS.has(words[words.length - 1])) words.pop();
  t = words.join(' ');
  t = t.charAt(0).toUpperCase() + t.slice(1);
  if (!t) {
    if (tipo === 'receita') return 'Renda';
    if (tipo === 'aplicacao') return 'Aplicação';
    return 'Despesa';
  }
  return t;
}

function inferirReceita(texto) {
  if (/d[ée]cimo|13[º°]|terceiro/.test(texto)) return 'decimoTerceiro';
  if (/f[eé]ria/.test(texto)) return 'ferias';
  if (/b[oô]nus|extra/.test(texto)) return 'bonus';
  if (/alugue|loca[cç][ãa]o/.test(texto)) return 'alugueis';
  if (/nota fiscal|emitid/.test(texto)) return 'notasEmitidas';
  if (/free|extra|adicional|segundo/.test(texto)) return 'renda2';
  return 'renda1';
}

export function interpretarFala(texto, sugerirCategoria) {
  const t = ' ' + String(texto || '').toLowerCase().replace(/[,.!?;:]/g, ' ') + ' ';
  const tipo = detectarTipo(t);
  const v = extrairValor(t);
  let resto = v.trecho ? t.replace(v.trecho, ' ') : t;

  let categoriaId = null;
  let itemId = null;
  let descricao = '';
  let confianca = v.valor != null ? 'alta' : 'media';

  if (tipo === 'aplicacao') {
    categoriaId = 'apA';
    descricao = limparDescricao(resto, tipo);
  } else if (tipo === 'receita') {
    categoriaId = inferirReceita(resto);
    descricao = limparDescricao(resto, tipo);
  } else {
    const sugestao = sugerirCategoria(resto);
    categoriaId = sugestao.cat;
    itemId = sugestao.item;
    descricao = limparDescricao(resto, tipo);
  }

  return { tipo, valor: v.valor, descricao, categoriaId, itemId, confianca };
}

export function reconhecerVoz() {
  return new Promise((resolve, reject) => {
    const bridge = window.AndroidBridge;
    if (bridge && typeof bridge.iniciarVoz === 'function') {
      const id = '__sp' + Date.now() + Math.random().toString(36).slice(2, 6);
      window[id] = (r) => {
        delete window[id];
        if (r && r.erro) reject(new Error(r.erro));
        else resolve((r && r.texto) || '');
      };
      try {
        bridge.iniciarVoz(id);
      } catch (err) {
        delete window[id];
        reject(new Error('erro'));
      }
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      reject(new Error('no-speech'));
      return;
    }
    const rec = new SR();
    rec.lang = 'pt-BR';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    let final = '';
    rec.onresult = (e) => {
      final = '';
      for (let i = 0; i < e.results.length; i++) {
        final += e.results[i][0].transcript;
      }
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') reject(new Error('permissao'));
      else reject(new Error(e.error || 'erro'));
    };
    rec.onend = () => resolve(final.trim());
    try {
      rec.start();
    } catch (err) {
      reject(new Error('erro'));
    }
  });
}