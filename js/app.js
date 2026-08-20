const App = {
  mes: '',
  entries: [],
  metas: {},
  fotoData: null,

  descricaoLancamento(e) {
    if (e.grupo === 'despesaFixa') {
      const cat = acharCategoria(e.categoriaId);
      const item = acharItem(e.categoriaId, e.itemId);
      return { rotulo: item ? item.nome : (cat ? cat.nome : 'Despesa'), icone: cat ? cat.icone : '🧾' };
    }
    if (e.grupo === 'despesaVariavel') {
      const v = acharVariavel(e.categoriaId);
      return { rotulo: v ? v.nome : 'Despesa variável', icone: '📌' };
    }
    if (e.grupo === 'aplicacao') {
      const a = acharAplicacao(e.categoriaId);
      return { rotulo: a ? a.nome : 'Aplicação', icone: '📈' };
    }
    const r = acharReceita(e.categoriaId);
    return { rotulo: r ? r.nome : 'Receita', icone: '💰' };
  },

  mudaMes(dir) {
    const [y, m] = App.mes.split('-').map(Number);
    const d = new Date(y, m - 1 + dir, 1);
    App.mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    App.render();
  },

  render() {
    el('monthLabel').textContent = ui.labelMes(App.mes);
    dashHero();
    dashCategorias();
    dashRecentes();
    renderNotas();
    renderMes();
    if (ui._screen === 'dashboard' || ui._screen === 'mes') renderCharts();
    if (ui._screen === 'ajustes') renderAjustes();
  },

  async init() {
    const hoje = new Date();
    App.mes = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
    App.entries = await Entries.listAll();
    App.metas = await Settings.get('metas', {});
    el('fData').value = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
    App.render();
  }
};

function lerArquivoComoDataURL(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(file);
  });
}

function carregarImagem(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('imagem inválida'));
    img.src = src;
  });
}

function redimensionarImagem(img) {
  const maxW = 1400;
  const escala = Math.min(1, maxW / img.width);
  const w = Math.round(img.width * escala);
  const h = Math.round(img.height * escala);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.82);
}

function resetRevisao() {
  el('revFoto').src = 'icons/icon-192.png';
  el('rLoja').value = '';
  el('rData').value = '';
  el('rValor').value = '';
  el('rPagamento').value = '';
  el('rDescricao').value = '';
  el('rItensLista').innerHTML = '';
  el('ocrStatus').textContent = '';
  App.fotoData = null;
}

function preencherRevisao(parsed) {
  el('rLoja').value = parsed.loja || '';
  el('rData').value = parsed.data || App.mes + '-01';
  if (parsed.total != null) el('rValor').value = parsed.total;
  el('rPagamento').value = parsed.pagamento || '';
  el('rDescricao').value = parsed.loja || 'Nota fiscal';

  const sug = sugerirCategoria(parsed.loja);
  const catSel = el('rCategoria');
  preencherSelectCategorias(catSel, 'despesaFixa', sug.cat);
  catSel.value = sug.cat;
  const itemSel = el('rItem');
  preencherSelectItens(itemSel, sug.cat, sug.item);
  itemSel.value = sug.item;
  toggleItemField(catSel, el('fieldRItem'), itemSel);

  const itens = parsed.itens || [];
  el('fieldRItens').style.display = itens.length ? '' : 'none';
  el('rItensLista').innerHTML = itens.map((i) => `
    <div class="itens-list__item"><span>${i.qtd}x ${i.nome}</span><b>${formatarValor(i.valor)}</b></div>`).join('');

  if (!parsed.total) {
    el('ocrStatus').textContent = 'Total não encontrado — confira o valor na nota.';
  }
}

async function processarArquivo(file) {
  if (!file) return;
  const watchdog = setTimeout(() => {
    console.error('[OCR] watchdog: estourou o tempo');
    ui.toast('A leitura da nota demorou demais. Preencha os dados manualmente.');
    window._ocrInterativo = false;
    ui.hideProgress();
  }, 150000);
  try {
    resetRevisao();
    ui.showProgress('Preparando imagem…');
    const dataUrl = await lerArquivoComoDataURL(file);
    const img = await carregarImagem(dataUrl);
    App.fotoData = redimensionarImagem(img);
    el('revFoto').src = App.fotoData;
    ui.openOverlay();
    window._ocrInterativo = true;
    ui.showProgress('Lendo a nota fiscal…');
    const texto = await reconhecerTexto(App.fotoData);
    const parsed = parseNotaFiscal(texto);
    preencherRevisao(parsed);
  } catch (err) {
    console.error(err);
    const msg = err && err.message ? err.message : 'erro desconhecido';
    ui.toast('Não foi possível ler a nota (' + msg + '). Preencha os dados manualmente.');
  } finally {
    clearTimeout(watchdog);
    window._ocrInterativo = false;
    ui.hideProgress();
  }
}

function montarLancamento(fields) {
  const valor = Math.round((parseFloat(String(fields.valor).replace(',', '.')) || 0) * 100) / 100;
  const data = fields.data || App.mes + '-01';
  return {
    tipo: fields.tipo,
    grupo: fields.grupo,
    categoriaId: fields.categoriaId,
    itemId: fields.itemId || null,
    descricao: (fields.descricao || '').trim(),
    valor,
    data,
    mes: data.slice(0, 7),
    origem: fields.origem || 'manual',
    foto: !!fields.foto,
    loja: fields.loja || '',
    pagamento: fields.pagamento || '',
    cnpj: fields.cnpj || '',
    itens: fields.itens || [],
    criadoEm: new Date().toISOString()
  };
}

async function salvarLancamentoManual() {
  const tipo = el('fTipo').value;
  const grupo = tipo;
  const cat = el('fCategoria').value;
  const item = el('fItem').value;
  const valor = el('fValor').value;
  const data = el('fData').value;
  if (!valor || parseFloat(valor) <= 0) {
    ui.toast('Informe um valor maior que zero.');
    return;
  }
  const entry = montarLancamento({
    tipo, grupo, categoriaId: cat, itemId: (grupo === 'despesaFixa' ? item : null),
    descricao: el('fDescricao').value, valor, data
  });
  await Entries.save(entry);
  el('fValor').value = '';
  el('fDescricao').value = '';
  el('fData').value = new Date().toISOString().slice(0, 10);
  App.entries = await Entries.listAll();
  App.render();
  ui.toast('Lançamento salvo.');
}

async function salvarRevisao() {
  const valor = el('rValor').value;
  if (!valor || parseFloat(valor) <= 0) {
    ui.toast('Informe um valor maior que zero.');
    return;
  }
  const cat = el('rCategoria').value;
  const item = el('rItem').value;
  const entry = montarLancamento({
    tipo: 'despesaFixa',
    grupo: 'despesaFixa',
    categoriaId: cat,
    itemId: item,
    descricao: el('rDescricao').value || el('rLoja').value,
    valor,
    data: el('rData').value,
    origem: 'ocr',
    foto: true,
    loja: el('rLoja').value,
    pagamento: el('rPagamento').value
  });
  await Entries.save(entry);
  if (App.fotoData) {
    await Photos.save(entry.id, App.fotoData);
  }
  App.entries = await Entries.listAll();
  App.render();
  ui.closeOverlay();
  resetRevisao();
  ui.toast('Despesa salva com a nota fiscal.');
}

function baixarArquivo(nome, conteudo, tipo) {
  const blob = new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function exportarJSON() {
  const photos = await DB.getAll('photos');
  const dados = {
    app: 'orcamento-familiar',
    versao: 1,
    exportadoEm: new Date().toISOString(),
    metas: App.metas,
    entries: App.entries,
    photos
  };
  baixarArquivo(`orcamento-familiar-backup-${App.mes}.json`, JSON.stringify(dados, null, 2), 'application/json');
  ui.toast('Backup JSON gerado.');
}

function csvEscape(v) {
  const s = String(v == null ? '' : v);
  return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function exportarCSV() {
  const cabecalho = ['Data', 'Tipo', 'Categoria', 'Descrição', 'Valor', 'Loja', 'Pagamento', 'Origem'];
  const linhas = App.entries.map((e) => {
    const info = App.descricaoLancamento(e);
    return [
      e.data,
      e.grupo,
      info.rotulo,
      e.descricao,
      (Number(e.valor) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      e.loja || '',
      e.pagamento || '',
      e.origem
    ];
  });
  const csv = [cabecalho, ...linhas].map((r) => r.map(csvEscape).join(';')).join('\r\n');
  baixarArquivo(`orcamento-familiar-lancamentos-${App.mes}.csv`, '\ufeff' + csv, 'text/csv;charset=utf-8');
  ui.toast('CSV exportado.');
}

async function importarJSON(file) {
  const text = await file.text();
  const dados = JSON.parse(text);
  if (!dados || !Array.isArray(dados.entries)) throw new Error('backup inválido');
  const photos = Array.isArray(dados.photos) ? dados.photos : [];
  for (const p of photos) {
    if (p && p.id && p.dataUrl) await DB.put('photos', p);
  }
  for (const e of dados.entries) {
    if (e && e.id) {
      e.mes = e.data ? e.data.slice(0, 7) : '';
      await DB.put('entries', e);
    }
  }
  if (dados.metas && typeof dados.metas === 'object') {
    App.metas = Object.assign({}, App.metas, dados.metas);
    await Settings.set('metas', App.metas);
  }
  App.entries = await Entries.listAll();
  App.render();
}

function aplicarVoz(r) {
  if (r.tipo === 'despesa') {
    el('fTipo').value = 'despesaFixa';
  } else if (r.tipo === 'aplicacao') {
    el('fTipo').value = 'aplicacao';
  } else {
    const rec = acharReceita(r.categoriaId);
    el('fTipo').value = rec && rec.grupo === 'receitaVariavel' ? 'receitaVariavel' : 'receitaFixa';
  }
  renderCategoriasForm();
  if (r.tipo === 'despesa') {
    el('fCategoria').value = r.categoriaId;
    preencherSelectItens(el('fItem'), r.categoriaId, r.itemId);
    el('fItem').value = r.itemId;
    toggleItemField(el('fCategoria'), el('fieldItem'), el('fItem'));
  } else if (r.tipo === 'aplicacao') {
    el('fCategoria').value = r.categoriaId || 'apA';
  } else {
    el('fCategoria').value = r.categoriaId;
  }
  el('fDescricao').value = r.descricao;
  if (r.valor != null) el('fValor').value = r.valor;
}

async function iniciarVoz() {
  const status = el('vozStatus');
  status.style.display = '';
  status.textContent = '🎤 Ouvindo… fale agora.';
  const btn = el('btnVoz');
  btn.disabled = true;
  try {
    const frase = await reconhecerVoz();
    if (!frase) {
      status.textContent = 'Não entendi nada. Tente novamente.';
      return;
    }
    const r = interpretarFala(frase);
    aplicarVoz(r);
    const categoria = r.tipo === 'aplicacao' ? 'Aplicação'
      : r.tipo === 'receita' ? (acharReceita(r.categoriaId) || {}).nome
      : ((acharCategoria(r.categoriaId) || {}).nome);
    status.textContent = `"${frase}" → ${r.descricao} · ${categoria} · ${formatarValor(r.valor)}`;
    ui.toast('Confira os dados e toque em "Salvar lançamento".');
  } catch (err) {
    if (err.message === 'permissao') {
      status.textContent = 'Sem permissão ao microfone. Libere o acesso nas configurações.';
    } else if (err.message === 'no-speech') {
      status.textContent = 'Reconhecimento de voz não suportado aqui. Use o microfone do teclado, se disponível.';
    } else {
      status.textContent = 'Erro ao ouvir: ' + err.message;
    }
  } finally {
    btn.disabled = false;
  }
}

function wireEvents() {
  document.querySelectorAll('.nav-item').forEach((b) => {
    b.addEventListener('click', () => {
      ui.setScreen(b.dataset.screen);
      App.render();
    });
  });

  el('btnPrevMonth').addEventListener('click', () => App.mudaMes(-1));
  el('btnNextMonth').addEventListener('click', () => App.mudaMes(1));

  el('fTipo').addEventListener('change', renderCategoriasForm);
  el('fCategoria').addEventListener('change', () => toggleItemField(el('fCategoria'), el('fieldItem'), el('fItem')));
  el('rCategoria').addEventListener('change', () => toggleItemField(el('rCategoria'), el('fieldRItem'), el('rItem')));

  el('formLancamento').addEventListener('submit', (e) => {
    e.preventDefault();
    salvarLancamentoManual();
  });
  el('formRevisao').addEventListener('submit', (e) => {
    e.preventDefault();
    salvarRevisao();
  });

  el('btnCamera').addEventListener('click', () => {
    const input = el('fileInput');
    input.setAttribute('capture', 'environment');
    input.click();
  });
  el('btnGaleria').addEventListener('click', () => {
    const input = el('fileInput');
    input.removeAttribute('capture');
    input.click();
  });
  el('fileInput').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (file) processarArquivo(file);
  });

  el('btnFecharRevisao').addEventListener('click', () => {
    ui.closeOverlay();
    resetRevisao();
  });

  el('btnVoz').addEventListener('click', iniciarVoz);

  el('formMetas').addEventListener('submit', (e) => {
    e.preventDefault();
    const metas = {};
    el('formMetas').querySelectorAll('[data-meta-id]').forEach((input) => {
      const v = parseFloat(String(input.value).replace(',', '.'));
      if (v > 0) metas[input.dataset.metaId] = Math.round(v * 100) / 100;
    });
    App.metas = metas;
    Settings.set('metas', metas);
    ui.toast('Metas salvas.');
    if (ui._screen === 'dashboard') App.render();
  });

  el('btnExportarJSON').addEventListener('click', exportarJSON);
  el('btnExportarCSV').addEventListener('click', exportarCSV);
  el('btnImportar').addEventListener('click', () => el('importInput').click());
  el('importInput').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      ui.showProgress('Importando backup…');
      await importarJSON(file);
      ui.toast('Backup importado.');
    } catch (err) {
      console.error(err);
      ui.toast('Falha ao importar: arquivo inválido.');
    } finally {
      ui.hideProgress();
    }
  });
}

window._ocrInterativo = false;
window.onOcrProgress = function (m) {
  if (!window._ocrInterativo) return;
  const s = m.status || '';
  if (s === 'loading language traineddata') {
    ui.showProgress('Preparando OCR (baixando idioma)…');
  } else if (s === 'initializing tesseract' || s === 'initializing api') {
    ui.showProgress('Preparando OCR…');
  } else if (s === 'recognizing text' && m.progress != null) {
    const pct = Math.round(m.progress * 100);
    ui.showProgress(`Lendo nota fiscal… ${pct}%`);
  } else if (s) {
    ui.showProgress(s + '…');
  }
};

function limparServiceWorker() {
  const tasks = [];
  if ('serviceWorker' in navigator) {
    tasks.push(
      navigator.serviceWorker.getRegistrations().then((rs) => Promise.all(rs.map((r) => r.unregister())))
    );
  }
  if ('caches' in window) {
    tasks.push(caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))));
  }
  return Promise.all(tasks);
}

window.addEventListener('error', (e) => {
  console.error('[erro global]', e.message, e.filename, e.lineno);
  if (window.ui && ui.toast) ui.toast('Erro: ' + (e.message || 'desconhecido'));
});
window.addEventListener('unhandledrejection', (e) => {
  const r = e.reason;
  console.error('[promise rejeitada]', r);
  if (window.ui && ui.toast) ui.toast('Erro: ' + ((r && r.message) || r || 'desconhecido'));
});

(function start() {
  const VERSAO = '4.2';
  console.log('[OrcamentoFamiliar] app v' + VERSAO);
  const selfHealSePrecisar = async () => {
    let sujo = false;
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) sujo = true;
      if (window.caches) {
        const keys = await caches.keys();
        if (keys.length) sujo = true;
      }
    } catch (_) {}
    if (sujo && !sessionStorage.getItem('ofSelfHeal')) {
      sessionStorage.setItem('ofSelfHeal', '1');
      await limparServiceWorker();
      const url = new URL(location.href);
      url.searchParams.set('nocache', Date.now());
      location.replace(url.toString());
      return true;
    }
    return false;
  };
  if (!sessionStorage.getItem('ofSelfHeal')) {
    selfHealSePrecisar().then((fez) => {
      if (fez) return;
      iniciarApp();
    });
  } else {
    iniciarApp();
  }
  function iniciarApp() {
  App.init();
  wireEvents();
  ui.setScreen('dashboard');
  const v = el('appVersion');
  if (v) v.textContent = 'Orçamento Familiar v' + VERSAO + ' · OCR local · dados no aparelho';
  const btnAtualizar = el('btnAtualizar');
  if (btnAtualizar) {
    btnAtualizar.addEventListener('click', () => {
      sessionStorage.removeItem('ofSelfHeal');
      limparServiceWorker().then(() => location.reload());
    });
  }
  if (typeof getWorker === 'function') {
    getWorker()
      .then(() => console.log('[OCR] pré-carregado'))
      .catch((e) => console.warn('[OCR] pré-carga falhou', e));
  }
  }
})();