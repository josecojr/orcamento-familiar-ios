// ============================================================
// app.js — orquestração, telas e eventos
// ============================================================

import {
  BUDGET, MESES, formatarValor, formatarValorCurto, formatarDataISO, labelMes, labelMesCurto,
  calcularMes, calcularSaldoAcumulado, ultimosMeses, mudarMes, mesAtual, hojeISO,
  acharReceita, acharCategoria, acharItem, acharVariavel, acharAplicacao,
  sugerirCategoria, descricaoLancamento, uid, CORES
} from './data.js';
import { state, carregarState, Entries, Photos, Settings, recarregarEntries, salvarMetas, limparTudo } from './store.js';
import { byId, $, $$, toast, showProgress, hideProgress, setScreen, openOverlay, closeOverlay, preencherCategorias, preencherItens, toggleItemField } from './ui.js';
import { reconhecerTexto, parseNotaFiscal, getWorker } from './ocr.js';
import { interpretarFala, reconhecerVoz } from './voz.js';
import { renderDonut, renderTrend } from './charts.js';

const VERSAO = '2.10.0';

// Mostra pelo menos 30 lançamentos recentes no dashboard (antes: 8).
// Mantém compatibilidade total com o banco existente — nenhum dado é apagado.
const LIMITE_RECENTES = 30;
let _recentesExpandido = false;
let _recentesMes = '';

// ---------- Helpers ----------

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function valorParaNumero(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const s = String(v || '').trim();
  if (!s) return null;
  let n;
  if (s.includes(',')) {
    n = parseFloat(s.replace(/\./g, '').replace(',', '.'));
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    n = parseFloat(s.replace(/\./g, ''));
  } else {
    n = parseFloat(s);
  }
  return isFinite(n) ? n : null;
}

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

function montarLancamento(fields) {
  const valor = Math.round((valorParaNumero(fields.valor) || 0) * 100) / 100;
  const data = fields.data || state.mes + '-01';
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

function csvEscape(v) {
  const s = String(v == null ? '' : v);
  return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

// ---------- Estado do formulário ----------

let tipoAtual = 'despesa';

function grupoDoTipo() {
  if (tipoAtual === 'aplicacao') return 'aplicacao';
  if (tipoAtual === 'receita') return 'receita';
  return 'despesa';
}

function renderCategoriasForm(manter) {
  const catSel = byId('fCat');
  const itemField = byId('fieldItem');
  const itemSel = byId('fItem');
  const valorAtual = manter ? catSel.value : null;

  catSel.innerHTML = '';
  let opcoes = [];
  if (tipoAtual === 'aplicacao') {
    opcoes = BUDGET.aplicacoes.map((a) => ({ value: a.id, label: a.nome, temItem: false }));
  } else if (tipoAtual === 'receita') {
    opcoes = BUDGET.receitas.map((r) => ({ value: r.id, label: r.nome + (r.grupo === 'receitaVariavel' ? ' (variável)' : ''), temItem: false }));
  } else {
    opcoes = [
      ...BUDGET.despesasFixas.map((c) => ({ value: c.id, label: c.icone + ' ' + c.nome, temItem: true })),
      ...BUDGET.despesasVariaveis.map((v) => ({ value: v.id, label: '📌 ' + v.nome + ' (variável)', temItem: false }))
    ];
  }
  for (const o of opcoes) {
    const opt = document.createElement('option');
    opt.value = o.value;
    opt.textContent = o.label;
    if (o.value === valorAtual) opt.selected = true;
    catSel.appendChild(opt);
  }
  if (!valorAtual && opcoes.length) catSel.value = opcoes[0].value;
  catSel.dataset.temItem = String(opcoes.length ? opcoes[0].temItem : false);
  toggleItemField(catSel, itemField, itemSel);

  const chip = byId('chipTipo');
  chip.textContent = tipoAtual === 'aplicacao' ? 'Aplicação' : tipoAtual === 'receita' ? 'Receita' : 'Despesa';
}

function grupoDaCategoria(catId) {
  if (tipoAtual === 'aplicacao') return 'aplicacao';
  if (tipoAtual === 'receita') {
    const r = acharReceita(catId);
    return r ? r.grupo : 'receitaFixa';
  }
  return acharCategoria(catId) ? 'despesaFixa' : 'despesaVariavel';
}

function itemDaCategoria(catId) {
  if (tipoAtual !== 'despesa') return null;
  const c = acharCategoria(catId);
  return c ? byId('fItem').value : null;
}

// ---------- Renderização ----------

function render() {
  byId('lblMes').textContent = labelMes(state.mes);
  const atual = $('.screen.is-active');
  if (!atual) return;
  const name = atual.id.replace('screen-', '');
  if (name === 'dashboard') renderDashboard();
  else if (name === 'notas') renderNotas();
  else if (name === 'mes') renderMes();
  else if (name === 'ajustes') renderAjustes();
}

function renderDashboard() {
  const scr = byId('screen-dashboard');
  const c = calcularMes(state.entries, state.mes);
  const acum = calcularSaldoAcumulado(state.entries, state.mes);
  const metas = state.metas || {};
  const qtd = state.entries.filter((e) => e.mes === state.mes).length;

  scr.innerHTML = `
    <div class="hero">
      <div class="hero__top">
        <div>
          <div class="hero__label">Despesas de ${labelMesCurto(state.mes)}</div>
          <div class="hero__value">${formatarValor(c.totalDespesas)}</div>
          <div class="hero__sub">${labelMes(state.mes)}</div>
        </div>
        <span class="hero__badge">${qtd} ${qtd === 1 ? 'lançamento' : 'lançamentos'}</span>
      </div>
      <div class="hero__grid">
        <div class="hero__stat"><div class="hero__label">Renda familiar</div><div class="hero__value">${formatarValor(c.rendaFamiliar)}</div></div>
        <div class="hero__stat"><div class="hero__label">Saldo do mês</div><div class="hero__value ${c.saldoDisponivel >= 0 ? 'pos' : 'neg'}">${formatarValor(c.saldoDisponivel)}</div></div>
        <div class="hero__stat"><div class="hero__label">Sobra anterior</div><div class="hero__value">${formatarValor(acum.sobraAnterior)}</div></div>
        <div class="hero__stat"><div class="hero__label">Fluxo livre</div><div class="hero__value ${acum.fluxoLivre >= 0 ? 'pos' : 'neg'}">${formatarValor(acum.fluxoLivre)}</div></div>
      </div>
    </div>

    <div class="section-title">Despesas por categoria</div>
    <div class="card"><div id="dashCategorias"></div></div>

    <div class="section-title">Distribuição</div>
    <div class="card"><div id="dashDistribuicao"></div></div>

    <div class="section-title">Últimos lançamentos</div>
    <div class="card"><div id="dashRecentes"></div></div>
  `;

  renderDashCategorias();
  renderDashDistribuicao();
  renderDashRecentes();
}

function renderDashCategorias() {
  const container = byId('dashCategorias');
  const c = calcularMes(state.entries, state.mes);
  const metas = state.metas || {};
  const cats = c.despesasFixas
    .map((x) => ({ id: x.id, nome: x.nome, icone: x.icone, total: x.itens.reduce((s, i) => s + i.total, 0) }))
    .filter((x) => x.total > 0 || metas[x.id] != null)
    .sort((a, b) => b.total - a.total);

  if (!cats.length) {
    container.innerHTML = `<div class="empty"><span class="empty__icon">📊</span><b>Sem despesas neste mês</b>Toque em "Lançar" para começar.</div>`;
    return;
  }

  const comMeta = cats.filter((x) => metas[x.id] != null);
  const max = comMeta.length ? Math.max(...comMeta.map((x) => metas[x.id])) : Math.max(...cats.map((x) => x.total));

  const html = cats.map((x, i) => {
    const meta = metas[x.id];
    const pct = meta ? (x.total / meta) * 100 : (x.total / max) * 100;
    const width = Math.max(4, Math.min(100, pct));
    const over = meta != null && x.total > meta;
    const fillCls = over ? 'bar__fill bar__fill--over' : pct >= 85 ? 'bar__fill bar__fill--warn' : 'bar__fill';
    const cor = CORES[i % CORES.length];
    const pctText = meta ? `<span class="bar__pct ${over ? 'over' : ''}">${pct.toFixed(0)}%</span>` : '';
    const metaText = meta
      ? `<div class="bar__meta ${over ? 'over' : ''}">meta ${formatarValor(meta)} · gasto ${formatarValor(x.total)}</div>`
      : `<div class="bar__meta">sem meta definida</div>`;
    return `
      <div class="bar">
        <div class="bar__top">
          <span class="bar__name"><span class="dot" style="background:${cor}"></span>${x.icone} ${esc(x.nome)}</span>
          <span class="bar__value">${formatarValor(x.total)}${pctText}</span>
        </div>
        <div class="bar__track"><div class="${fillCls}" style="width:${width}%"></div></div>
        ${metaText}
      </div>`;
  }).join('');

  container.innerHTML = `<div class="bars">${html}</div>
    <button class="btn btn--sm btn--ghost" style="margin-top:14px" data-ir-ajustes>⚙️ Ajustar metas</button>`;
  const btn = $('[data-ir-ajustes]', container);
  if (btn) btn.addEventListener('click', () => setScreen('ajustes'));
}

function renderDashDistribuicao() {
  const container = byId('dashDistribuicao');
  const c = calcularMes(state.entries, state.mes);
  const cats = c.despesasFixas
    .map((x) => ({ nome: x.nome, valor: x.itens.reduce((s, i) => s + i.total, 0) }))
    .filter((x) => x.valor > 0)
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 7);
  const itens = cats.map((x, i) => ({ ...x, cor: CORES[i % CORES.length], texto: formatarValorCurto(x.valor) }));
  renderDonut(container, itens, 'despesas', formatarValorCurto(c.totalDespesas));
}

function renderDashRecentes() {
  const container = byId('dashRecentes');
  if (_recentesMes !== state.mes) {
    _recentesExpandido = false;
    _recentesMes = state.mes;
  }
  const todos = state.entries
    .filter((e) => e.mes === state.mes && e.tipo !== 'aplicacao')
    .sort((a, b) => {
      if (a.data !== b.data) return a.data < b.data ? 1 : -1;
      return (a.criadoEm || '') < (b.criadoEm || '') ? 1 : -1;
    });
  if (!todos.length) {
    container.innerHTML = '<div class="empty"><span class="empty__icon">🗒️</span><b>Nenhum lançamento neste mês</b>Toque em "Lançar" para começar.</div>';
    return;
  }
  const visiveis = _recentesExpandido ? todos : todos.slice(0, LIMITE_RECENTES);
  container.innerHTML = '<div class="list">' + visiveis.map((e) => {
    const info = descricaoLancamento(e);
    const receita = e.grupo.startsWith('receita');
    const valorClass = receita ? 'pos' : 'neg';
    const sinal = receita ? '+' : '−';
    return `
      <div class="list-item">
        <div class="list-item__avatar cat-${Math.abs(hashCode(e.id)) % 7}">${info.icone}</div>
        <div class="list-item__body">
          <div class="list-item__title">${esc(e.descricao || info.rotulo)}</div>
          <div class="list-item__sub">${formatarDataISO(e.data)} · ${esc(info.rotulo)}</div>
        </div>
        <div class="list-item__value ${valorClass}">${sinal} ${formatarValor(e.valor)}</div>
        <div class="list-item__actions">
          <button class="list-item__btn" data-edit-id="${e.id}" aria-label="Editar"><svg class="ic ic--sm"><use href="#i-edit"/></svg></button>
          <button class="list-item__btn list-item__btn--danger" data-del-id="${e.id}" aria-label="Excluir"><svg class="ic ic--sm"><use href="#i-trash"/></svg></button>
        </div>
      </div>`;
  }).join('') + '</div>'
    + `<div class="recentes-foot"><span class="recentes-count">Mostrando ${visiveis.length} de ${todos.length}</span>`
    + (todos.length > LIMITE_RECENTES
      ? (_recentesExpandido
        ? `<button class="btn btn--sm btn--ghost" id="btnRecentesMenos" type="button">Mostrar menos</button>`
        : `<button class="btn btn--sm btn--ghost" id="btnRecentesMais" type="button">Mostrar todos (${todos.length})</button>`)
      : '')
    + '</div>';
  const btnMais = byId('btnRecentesMais');
  if (btnMais) btnMais.addEventListener('click', () => { _recentesExpandido = true; renderDashRecentes(); });
  const btnMenos = byId('btnRecentesMenos');
  if (btnMenos) btnMenos.addEventListener('click', () => { _recentesExpandido = false; renderDashRecentes(); });
}

function hashCode(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; }
  return Math.abs(h);
}

function renderMes() {
  const scr = byId('screen-mes');
  const c = calcularMes(state.entries, state.mes);
  const acum = calcularSaldoAcumulado(state.entries, state.mes);
  const dias = new Date(Number(state.mes.slice(0, 4)), Number(state.mes.slice(5, 7)), 0).getDate();

  scr.innerHTML = `
    <div class="card">
      <h2 class="card__title">Resumo — ${labelMes(state.mes)}</h2>
      <div class="kpi-grid">
        <div class="kpi"><div class="kpi__label">Renda familiar</div><div class="kpi__value pos">${formatarValor(c.rendaFamiliar)}</div></div>
        <div class="kpi"><div class="kpi__label">Despesas totais</div><div class="kpi__value">${formatarValor(c.totalDespesas)}</div></div>
        <div class="kpi"><div class="kpi__label">Saldo do mês</div><div class="kpi__value ${c.saldoDisponivel >= 0 ? 'pos' : 'neg'}">${formatarValor(c.saldoDisponivel)}</div></div>
        <div class="kpi"><div class="kpi__label">Fluxo caixa livre</div><div class="kpi__value ${acum.fluxoLivre >= 0 ? 'pos' : 'neg'}">${formatarValor(acum.fluxoLivre)}</div></div>
        <div class="kpi"><div class="kpi__label">Despesa média/dia</div><div class="kpi__value">${formatarValor(c.totalDespesas / dias)}</div></div>
        <div class="kpi"><div class="kpi__label">Aplicado no mês</div><div class="kpi__value">${formatarValor(c.aplicacaoTotal)}</div></div>
      </div>
    </div>

    <div class="section-title">Evolução dos últimos 6 meses</div>
    <div class="card"><div id="mesTendencia"></div></div>

    <div class="section-title">Receitas</div>
    <div class="card" id="mesReceitas"></div>

    <div class="section-title">Despesas fixas</div>
    <div class="card" id="mesDespesasFixas"></div>

    <div class="section-title">Despesas variáveis</div>
    <div class="card" id="mesVariaveis"></div>

    <div class="section-title">Síntese</div>
    <div class="card" id="mesSintese"></div>

    <div class="section-title">Investimentos</div>
    <div class="card" id="mesInvestimentos"></div>
  `;

  const meses = ultimosMeses(state.mes, 6);
  renderTrend(byId('mesTendencia'), meses.map((m) => {
    const cc = calcularMes(state.entries, m);
    return { label: labelMesCurto(m).split(' ')[0], receita: cc.rendaFamiliar, despesa: cc.totalDespesas };
  }));

  byId('mesReceitas').innerHTML = reportTable([
    { tipo: 'grupo', nome: 'Receitas Fixas', cols: [c.totalReceitasFixas] },
    ...c.receitasFixas.map((r) => ({ tipo: 'item', nome: r.nome, cols: [r.total] })),
    { tipo: 'total', nome: 'Total Receitas Fixas', cols: [c.totalReceitasFixas] },
    { tipo: 'grupo', nome: 'Receitas Variáveis', cols: [c.totalReceitasVariaveis] },
    ...c.receitasVariaveis.map((r) => ({ tipo: 'item', nome: r.nome, cols: [r.total] })),
    { tipo: 'total', nome: 'Total Receitas Variáveis', cols: [c.totalReceitasVariaveis] },
    { tipo: 'grand', nome: 'Renda Familiar Total', cols: [c.rendaFamiliar] }
  ]);

  const dfRows = [];
  c.despesasFixas.forEach((cat) => {
    const total = cat.itens.reduce((s, i) => s + i.total, 0);
    if (total === 0) return;
    dfRows.push({ tipo: 'grupo', nome: cat.icone + ' ' + cat.nome, cols: [total] });
    cat.itens.filter((i) => i.total > 0).forEach((i) => dfRows.push({ tipo: 'item', nome: i.nome, cols: [i.total] }));
  });
  dfRows.push({ tipo: 'grand', nome: 'Total Despesas Fixas', cols: [c.totalDespesasFixas] });
  byId('mesDespesasFixas').innerHTML = dfRows.length > 1 ? reportTable(dfRows) : '<div class="empty">Nenhuma despesa fixa neste mês.</div>';

  const varRows = c.despesasVariaveis.filter((v) => v.total > 0).map((v) => ({ tipo: 'item', nome: v.nome, cols: [v.total] }));
  varRows.push({ tipo: 'grand', nome: 'Total Despesas Variáveis', cols: [c.totalDespesasVariaveis] });
  byId('mesVariaveis').innerHTML = varRows.length > 1 ? reportTable(varRows) : '<div class="empty">Nenhuma despesa variável neste mês.</div>';

  byId('mesSintese').innerHTML = reportTable([
    { tipo: 'item', nome: 'Total Receitas', cols: [c.rendaFamiliar] },
    { tipo: 'item', nome: 'Total Despesas', cols: [c.totalDespesas] },
    { tipo: 'grand', nome: 'Saldo Disponível', cols: [c.saldoDisponivel] },
    { tipo: 'item', nome: 'Sobra do mês anterior', cols: [acum.sobraAnterior] },
    { tipo: 'grand', nome: 'Fluxo de Caixa Livre', cols: [acum.fluxoLivre] }
  ]);

  const invRows = c.aplicacoes.map((a) => ({ tipo: 'item', nome: a.nome, cols: [a.total] }));
  invRows.push({ tipo: 'grand', nome: 'Aplicação Total', cols: [c.aplicacaoTotal] });
  invRows.push({ tipo: 'item', nome: 'Saldo acumulado aplicado', cols: [acum.saldoAplicacoes] });
  byId('mesInvestimentos').innerHTML = reportTable(invRows);
}

function reportTable(linhas) {
  const rows = linhas.map((l) => {
    let cls = '';
    if (l.tipo === 'grupo') cls = 'row-group';
    if (l.tipo === 'total') cls = 'row-total';
    if (l.tipo === 'grand') cls = 'row-grand';
    if (l.tipo === 'item') cls = 'row-label';
    const cols = l.cols.map((v) => {
      const text = formatarValorCurto(v);
      const color = v < 0 ? 'neg' : v > 0 ? 'pos' : '';
      return `<td class="row-num ${color}">${text}</td>`;
    }).join('');
    return `<tr class="${cls}"><td>${esc(l.nome)}</td>${cols}</tr>`;
  }).join('');
  return `<table class="report-table"><tbody>${rows}</tbody></table>`;
}

function renderNotas() {
  const container = byId('listaNotas');
  const notas = state.entries.filter((e) => e.foto && e.origem === 'ocr');
  if (!notas.length) {
    container.innerHTML = '<div class="empty"><span class="empty__icon">🧾</span><b>Nenhuma nota lida ainda</b>Use a câmera na aba "Lançar".</div>';
    return;
  }
  container.innerHTML = '<div class="card"><div class="list">' + notas.map((e) => `
    <div class="list-item">
      <img class="list-item__avatar list-item__avatar--img" src="assets/icon-192.png" alt="" data-foto-id="${e.id}">
      <div class="list-item__body">
        <div class="list-item__title">${esc(e.descricao || e.loja || 'Nota fiscal')}</div>
        <div class="list-item__sub">${formatarDataISO(e.data)} · ${esc((e.loja || '').slice(0, 40))}</div>
      </div>
      <div class="list-item__value neg">${formatarValor(e.valor)}</div>
      <div class="list-item__actions">
        <button class="list-item__btn" data-edit-id="${e.id}" aria-label="Editar"><svg class="ic ic--sm"><use href="#i-edit"/></svg></button>
        <button class="list-item__btn list-item__btn--danger" data-del-id="${e.id}" aria-label="Excluir"><svg class="ic ic--sm"><use href="#i-trash"/></svg></button>
      </div>
    </div>`).join('') + '</div></div>';

  $$('[data-foto-id]', container).forEach((img) => {
    Photos.get(img.dataset.fotoId).then((p) => { if (p && p.dataUrl) img.src = p.dataUrl; });
  });
}

function renderAjustes() {
  const container = byId('listaMetas');
  const c = calcularMes(state.entries, state.mes);
  const metas = state.metas || {};
  const rows = BUDGET.despesasFixas.map((cat) => {
    const gasto = c.despesasFixas.find((x) => x.id === cat.id).itens.reduce((s, i) => s + i.total, 0);
    const meta = metas[cat.id];
    let status = '';
    if (meta != null) {
      const over = gasto > meta;
      status = `<span class="meta-row__status ${over ? 'over' : 'ok'}">${formatarValor(gasto)}</span>`;
    } else if (gasto > 0) {
      status = `<span class="meta-row__status">${formatarValor(gasto)}</span>`;
    }
    return `
      <div class="meta-row">
        <span class="meta-row__name">${cat.icone} ${cat.nome}</span>
        ${status}
        <input class="meta-row__input" type="number" step="0.01" min="0" placeholder="0,00"
               data-meta-id="${cat.id}" value="${meta != null ? meta : ''}">
      </div>`;
  }).join('');
  container.innerHTML = rows + `<button class="btn btn--primary btn--block" id="btnSalvarMetas" type="button">Salvar metas</button>`;

  byId('btnSalvarMetas').addEventListener('click', () => {
    const novas = {};
    $$('[data-meta-id]', container).forEach((input) => {
      const v = valorParaNumero(input.value);
      if (v > 0) novas[input.dataset.metaId] = Math.round(v * 100) / 100;
    });
    salvarMetas(novas).then(() => {
      toast('Metas salvas.');
      render();
    });
  });
}

// ---------- Lançamentos ----------

async function salvarLancamentoManual() {
  const valor = byId('fValor').value;
  if (!valor || valorParaNumero(valor) <= 0) {
    toast('Informe um valor maior que zero.');
    return;
  }
  const cat = byId('fCat').value;
  const editId = byId('fEditId').value;
  const base = {
    tipo: grupoDoTipo(),
    grupo: grupoDaCategoria(cat),
    categoriaId: cat,
    itemId: itemDaCategoria(cat),
    descricao: byId('fDesc').value,
    valor,
    data: byId('fData').value,
    pagamento: byId('fMetodo').value
  };
  let entry = montarLancamento(base);
  if (editId) {
    const antigo = state.entries.find((e) => e.id === editId);
    if (antigo) entry = { ...antigo, ...entry, id: editId, foto: antigo.foto, loja: antigo.loja, cnpj: antigo.cnpj, itens: antigo.itens };
  }
  await Entries.save(entry);
  limparFormulario();
  await recarregarEntries();
  toast(editId ? 'Lançamento atualizado.' : 'Lançamento salvo.');
}

function limparFormulario() {
  byId('fValor').value = '';
  byId('fDesc').value = '';
  byId('fMetodo').value = '';
  byId('fData').value = hojeISO();
  byId('fEditId').value = '';
  byId('fFotoId').value = '';
  byId('fNotaText').value = '';
  byId('btnCancelarEdit').hidden = true;
  byId('btnSalvar').innerHTML = '<svg class="ic"><use href="#i-check"/></svg> Salvar lançamento';
}

function startEdit(id) {
  const e = state.entries.find((x) => x.id === id);
  if (!e) return;
  tipoAtual = e.grupo === 'aplicacao' ? 'aplicacao' : e.grupo.startsWith('receita') ? 'receita' : 'despesa';
  $$('.seg__btn').forEach((b) => b.classList.toggle('is-active', b.dataset.tipo === tipoAtual));
  renderCategoriasForm();
  byId('fCat').value = e.categoriaId;
  if (tipoAtual === 'despesa' && acharCategoria(e.categoriaId)) {
    preencherItens(byId('fItem'), e.categoriaId, e.itemId);
    byId('fItem').value = e.itemId || byId('fItem').value;
  }
  byId('fValor').value = formatarValorCurto(e.valor);
  byId('fDesc').value = e.descricao || '';
  byId('fData').value = e.data || state.mes + '-01';
  byId('fMetodo').value = e.pagamento || '';
  byId('fFotoId').value = e.foto ? id : '';
  byId('fNotaText').value = e.loja || '';
  byId('fEditId').value = id;
  byId('btnCancelarEdit').hidden = false;
  byId('btnSalvar').innerHTML = '<svg class="ic"><use href="#i-check"/></svg> Atualizar lançamento';
  setScreen('lancar');
  byId('fValor').focus();
}

function cancelarEdit() {
  limparFormulario();
  toast('Edição cancelada.');
}

async function excluirLancamento(id) {
  await Entries.remove(id);
  await recarregarEntries();
  render();
  toast('Lançamento excluído.');
}

// ---------- Scanner / OCR ----------

let _fotoData = null;

function resetRevisao() {
  _fotoData = null;
  byId('previewWrap').hidden = true;
  byId('previewImg').src = '';
  byId('rLoja').value = '';
  byId('rData').value = '';
  byId('rValor').value = '';
  byId('rPagamento').value = '';
  byId('rDescricao').value = '';
  byId('itensLista').innerHTML = '';
  byId('ocrStatus').hidden = false;
  byId('ocrStatusTxt').textContent = 'Processando…';
  byId('ocrStatusTxt').style.color = '';
}

function preencherRevisao(parsed) {
  byId('rLoja').value = parsed.loja || '';
  byId('rData').value = parsed.data || state.mes + '-01';
  if (parsed.total != null) byId('rValor').value = formatarValorCurto(parsed.total);
  byId('rPagamento').value = parsed.pagamento || '';
  byId('rDescricao').value = parsed.loja || 'Nota fiscal';

  const sug = sugerirCategoria(parsed.loja);
  const catSel = byId('rCategoria');
  preencherCategorias(catSel, 'despesaFixa', sug.cat);
  catSel.value = sug.cat;
  const itemSel = byId('rItem');
  preencherItens(itemSel, sug.cat, sug.item);
  itemSel.value = sug.item;
  toggleItemField(catSel, byId('fieldRItem'), itemSel);

  const itens = parsed.itens || [];
  byId('itensLista').innerHTML = itens.length
    ? itens.map((i) => `<div class="itens-list__item"><span>${esc(i.qtd)}x ${esc(i.nome)}</span><b>${formatarValor(i.valor)}</b></div>`).join('')
    : '';

  if (parsed.total) {
    byId('ocrStatusTxt').textContent = 'Nota lida. Confira os dados abaixo e salve.';
    byId('ocrStatusTxt').style.color = '';
  } else {
    byId('ocrStatusTxt').innerHTML = 'Total não encontrado — confira o valor na nota. <details style="margin-top:8px; font-size:12px; opacity:0.8"><summary>Ver texto lido (debug)</summary><pre style="white-space:pre-wrap; word-break:break-word; background:#f3f4f6; padding:8px; border-radius:6px; margin-top:6px; max-height:120px; overflow:auto;">' + esc(parsed.texto || '') + '</pre><small>Copie este texto e me envie para ajuste fino</small></details>';
    byId('ocrStatusTxt').style.color = '#b45309';
    console.warn('[OCR] total nulo, texto completo:', parsed.texto);
  }
}

async function processarArquivo(file) {
  if (!file) return;
  let watchdog = null;
  const abortAfter = 65000;
  watchdog = setTimeout(() => {
    hideProgress();
    const s = byId('ocrStatus');
    const t = byId('ocrStatusTxt');
    if (s) s.hidden = false;
    if (t) { t.textContent = 'Tempo esgotado (65s). Foto muito escura/embaçada? Preencha manualmente abaixo.'; t.style.color = '#b91c1c'; }
    toast('Tempo esgotado ao ler a nota. Tente foto com mais luz ou preencha manualmente.', 7000);
  }, abortAfter);
  try {
    resetRevisao();
    byId('ocrStatus').hidden = false;
    byId('ocrStatusTxt').textContent = 'Preparando imagem…';
    byId('ocrStatusTxt').style.color = '';
    showProgress('Preparando imagem…');
    const dataUrl = await lerArquivoComoDataURL(file);
    const img = await carregarImagem(dataUrl);
    _fotoData = redimensionarImagem(img);
    byId('previewImg').src = _fotoData;
    byId('previewWrap').hidden = false;
    openOverlay();
    byId('ocrStatus').hidden = false;
    byId('ocrStatusTxt').innerHTML = 'Lendo nota fiscal…<br><button class="btn btn--sm btn--ghost" style="margin-top:6px" id="btnPularOcr">Pular OCR e preencher manualmente</button>';
    byId('ocrStatusTxt').style.color = '';
    // permite pular OCR demorado (10MB no 4G)
    const pularBtn = byId('btnPularOcr');
    let pulou = false;
    if (pularBtn) pularBtn.onclick = () => { pulou = true; hideProgress(); const t=document.getElementById('ocrStatusTxt'); if(t){t.textContent='Preencha manualmente abaixo.'; t.style.color='#6b7280';} toast('OCR pulado — preencha manualmente', 4000); };
    showProgress('Lendo a nota fiscal… (1ª vez baixa 10MB, pode demorar)');
    const texto = await reconhecerTexto(_fotoData, onOcrProgress);
    if (pulou) throw new Error('pulou-ocr');
    if (!texto || texto.trim().length < 5) throw new Error('texto vazio - foto sem texto legível');
    const parsed = parseNotaFiscal(texto);
    preencherRevisao(parsed);
  } catch (err) {
    console.error('[processarArquivo]', err);
    let msg = err && err.message ? err.message : 'erro desconhecido';
    // mensagem amigável para timeout de rede no iPhone 4G
    if (/tempo esgotado|network|load failed/i.test(msg)) {
      msg = 'OCR 10MB demorou (rede lenta). Conecte no Wi-Fi e toque em "Ler novamente" ou preencha manualmente';
    }
    byId('previewWrap').hidden = false;
    openOverlay();
    const s = byId('ocrStatus');
    const t = byId('ocrStatusTxt');
    if (s) s.hidden = false;
    if (t) {
      t.innerHTML = 'Falha ao ler: ' + esc(msg) + '. <br><small style="opacity:0.8">Dica: use Wi-Fi na primeira vez (baixa 10MB e guarda offline). Depois funciona offline.</small><br><button class="btn btn--sm" style="margin-top:8px" onclick="document.getElementById(\'fileFoto\').click()">Tentar outra foto</button>';
      t.style.color = '#b91c1c';
    }
    try {
      const catSel = byId('rCategoria');
      if (catSel && !catSel.value) {
        const sug = sugerirCategoria('');
        preencherCategorias(catSel, 'despesaFixa', sug.cat);
        catSel.value = sug.cat;
        const itemSel = byId('rItem');
        preencherItens(itemSel, sug.cat, sug.item);
        toggleItemField(catSel, byId('fieldRItem'), itemSel);
      }
      if (!byId('rData').value) byId('rData').value = state.mes + '-01';
    } catch {}
    toast('Não foi possível ler a nota (' + msg + '). Preencha os dados manualmente.', 7000);
  } finally {
    if (watchdog) clearTimeout(watchdog);
    hideProgress();
  }
}

function onOcrProgress(m) {
  const s = m.status || '';
  if (s === 'loading rapidocr') {
    showProgress('Preparando RapidOCR… (1ª vez baixa 15MB)');
  } else if (s === 'loading cdn') {
    showProgress('Baixando OCR via CDN rápido…');
  } else if (s === 'loading local' || s === 'loading language traineddata') {
    showProgress('Baixando OCR 10MB… use Wi-Fi na 1ª vez');
  } else if (s === 'initializing tesseract' || s === 'initializing api') {
    showProgress('Inicializando OCR…');
  } else if (s === 'recognizing text' && m.progress != null) {
    const pct = Math.round(m.progress * 100);
    showProgress(`Lendo nota fiscal… ${pct}%`);
  }
}

async function salvarRevisao() {
  const valor = byId('rValor').value;
  if (!valor || valorParaNumero(valor) <= 0) {
    toast('Informe um valor maior que zero.');
    return;
  }
  const cat = byId('rCategoria').value;
  const entry = montarLancamento({
    tipo: 'despesaFixa',
    grupo: 'despesaFixa',
    categoriaId: cat,
    itemId: byId('rItem').value,
    descricao: byId('rDescricao').value || byId('rLoja').value,
    valor,
    data: byId('rData').value,
    origem: 'ocr',
    foto: true,
    loja: byId('rLoja').value,
    pagamento: byId('rPagamento').value
  });
  await Entries.save(entry);
  if (_fotoData) await Photos.save(entry.id, _fotoData);
  await recarregarEntries();
  closeOverlay();
  resetRevisao();
  toast('Despesa salva com a nota fiscal.');
}

// ---------- Voz ----------

async function iniciarVoz() {
  const btn = byId('btnVoz');
  btn.disabled = true;
  showProgress('🎤 Ouvindo… fale agora.');
  try {
    const frase = await reconhecerVoz();
    hideProgress();
    if (!frase) {
      toast('Não entendi nada. Tente novamente.');
      return;
    }
    const r = interpretarFala(frase, sugerirCategoria);
    tipoAtual = r.tipo === 'aplicacao' ? 'aplicacao' : r.tipo === 'receita' ? 'receita' : 'despesa';
    $$('.seg__btn').forEach((b) => b.classList.toggle('is-active', b.dataset.tipo === tipoAtual));
    renderCategoriasForm();
    if (r.categoriaId) byId('fCat').value = r.categoriaId;
    if (tipoAtual === 'despesa' && acharCategoria(r.categoriaId)) {
      preencherItens(byId('fItem'), r.categoriaId, r.itemId);
      byId('fItem').value = r.itemId || byId('fItem').value;
    }
    byId('fDesc').value = r.descricao || '';
    if (r.valor != null) byId('fValor').value = formatarValorCurto(r.valor);
    toast(`"${frase}" — confira os dados e salve.`);
  } catch (err) {
    hideProgress();
    const msg = err && err.message;
    if (msg === 'permissao') toast('Sem permissão ao microfone. Libere o acesso.');
    else if (msg === 'no-match') toast('Não entendi nada. Tente novamente.');
    else if (msg === 'no-speech') toast('Reconhecimento de voz não suportado aqui.');
    else toast('Erro ao ouvir: ' + (msg || 'desconhecido'));
  } finally {
    btn.disabled = false;
  }
}

// ---------- Backup ----------

async function exportarJSON() {
  const photos = await Photos.all();
  const dados = {
    app: 'orcamento-familiar-v2',
    versao: 2,
    exportadoEm: new Date().toISOString(),
    metas: state.metas,
    entries: state.entries,
    photos
  };
  baixarArquivo(`orcamento-familiar-backup-${state.mes}.json`, JSON.stringify(dados, null, 2), 'application/json');
  toast('Backup JSON gerado.');
}

function exportarCSV() {
  const cabecalho = ['Data', 'Tipo', 'Categoria', 'Descrição', 'Valor', 'Loja', 'Pagamento', 'Origem'];
  const linhas = state.entries.map((e) => {
    const info = descricaoLancamento(e);
    return [
      e.data,
      e.grupo,
      info.rotulo,
      e.descricao,
      formatarValorCurto(e.valor),
      e.loja || '',
      e.pagamento || '',
      e.origem
    ];
  });
  const csv = [cabecalho, ...linhas].map((r) => r.map(csvEscape).join(';')).join('\r\n');
  baixarArquivo(`orcamento-familiar-lancamentos-${state.mes}.csv`, '\ufeff' + csv, 'text/csv;charset=utf-8');
  toast('CSV exportado.');
}

async function importarJSON(file) {
  const text = await file.text();
  const dados = JSON.parse(text);
  if (!dados || !Array.isArray(dados.entries)) throw new Error('backup inválido');
  const photos = Array.isArray(dados.photos) ? dados.photos : [];
  for (const p of photos) {
    if (p && p.id && p.dataUrl) await Photos.save(p.id, p.dataUrl);
  }
  for (const e of dados.entries) {
    if (e && e.id) {
      e.mes = e.data ? e.data.slice(0, 7) : '';
      await Entries.save(e);
    }
  }
  if (dados.metas && typeof dados.metas === 'object') {
    await salvarMetas({ ...(state.metas || {}), ...dados.metas });
  }
  await recarregarEntries();
}

// ---------- Inicialização e eventos ----------

function wireEvents() {
  $$('.nav-item').forEach((b) => {
    b.addEventListener('click', () => {
      setScreen(b.dataset.screen);
      render();
    });
  });

  byId('btnMesAnt').addEventListener('click', () => { state.mes = mudarMes(state.mes, -1); render(); });
  byId('btnMesProx').addEventListener('click', () => { state.mes = mudarMes(state.mes, 1); render(); });
  byId('btnMesHoje').addEventListener('click', () => { state.mes = mesAtual(); render(); });

  $$('.seg__btn').forEach((b) => {
    b.addEventListener('click', () => {
      tipoAtual = b.dataset.tipo;
      $$('.seg__btn').forEach((x) => x.classList.toggle('is-active', x === b));
      renderCategoriasForm();
    });
  });

  byId('fCat').addEventListener('change', () => toggleItemField(byId('fCat'), byId('fieldItem'), byId('fItem')));
  byId('rCategoria').addEventListener('change', () => toggleItemField(byId('rCategoria'), byId('fieldRItem'), byId('rItem')));

  byId('formLancamento').addEventListener('submit', (e) => {
    e.preventDefault();
    salvarLancamentoManual();
  });
  byId('formRevisao').addEventListener('submit', (e) => {
    e.preventDefault();
    salvarRevisao();
  });

  byId('btnCancelarEdit').addEventListener('click', cancelarEdit);

  // editar/excluir (delegação nas telas renderizadas)
  document.addEventListener('click', (e) => {
    const editBtn = e.target.closest('[data-edit-id]');
    if (editBtn) { startEdit(editBtn.dataset.editId); return; }
    const delBtn = e.target.closest('[data-del-id]');
    if (delBtn) {
        if (confirm('Tem certeza que deseja excluir este lançamento?')) {
            excluirLancamento(delBtn.dataset.delId);
        }
    } else {
        return;
    }
  });

  // scanner
  byId('btnScanner').addEventListener('click', () => {
    resetRevisao();
    openOverlay();
  });
  byId('btnFecharScanner').addEventListener('click', () => {
    closeOverlay();
    resetRevisao();
  });
  byId('btnCam').addEventListener('click', () => byId('fileFoto').click());
  byId('btnGal').addEventListener('click', () => byId('fileGaleria').click());
  byId('fileFoto').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (file) processarArquivo(file);
  });
  byId('fileGaleria').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (file) processarArquivo(file);
  });

  // voz
  byId('btnVoz').addEventListener('click', iniciarVoz);

  // ajustes
  byId('btnLimparMetas').addEventListener('click', () => {
    salvarMetas({}).then(() => { toast('Metas limpas.'); render(); });
  });
  byId('btnExportar').addEventListener('click', () => {
    exportarJSON();
    setTimeout(() => exportarCSV(), 800);
  });
  byId('btnImportar').addEventListener('click', () => byId('fileImportar').click());
  byId('fileImportar').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      showProgress('Importando backup…');
      await importarJSON(file);
      toast('Backup importado.');
    } catch (err) {
      console.error(err);
      toast('Falha ao importar: arquivo inválido.');
    } finally {
      hideProgress();
    }
  });
  byId('btnLimparDados').addEventListener('click', async () => {
    await limparTudo();
    state.mes = mesAtual();
    await carregarState();
    render();
    toast('Todos os dados foram apagados.');
  });
}

async function init() {
  try {
    await carregarState();
  } catch (e) {
    console.error('Falha ao carregar dados', e);
    toast('Falha ao acessar o banco local.');
    return;
  }
  byId('appVersion').textContent = `Orçamento Familiar v${VERSAO} · OCR local · dados neste aparelho`;
  byId('lblMes').textContent = labelMes(state.mes);
  byId('fData').value = hojeISO();
  renderCategoriasForm();
  wireEvents();
  setScreen('dashboard');
  render();

  // PWA offline (Safari/desktop). No Android o app já é local via WebView.
  if (!window.AndroidBridge && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then((reg) => console.log('[SW] registrado', reg.scope))
      .catch((e) => console.warn('[SW] falha ao registrar', e));
  }

  // Pré-carrega o OCR híbrido (RapidOCR ONNX + Tesseract fallback) em segundo plano
  getWorker(() => {})
    .then(() => console.log('[OCR] Tesseract pré-carregado'))
    .catch((e) => console.warn('[OCR] Tesseract pré-carga falhou', e));
  // RapidOCR Web — tenta CDN + cache IndexedDB (não bloqueia UI)
  import('../vendor/rapidocr/rapidocr-loader.js')
    .then(m => m.getRapidOCREngine(()=>{}).then(()=> console.log('[RapidOCR] pré-carregado (cache IndexedDB)')).catch(e=> console.warn('[RapidOCR] pré-carga adiada', e.message)))
    .catch(()=> console.warn('[RapidOCR] loader indisponível offline'));

  hideProgress();
}

window.addEventListener('error', (e) => {
  console.error('[erro global]', e.message, e.filename, e.lineno);
});
window.addEventListener('unhandledrejection', (e) => {
  console.error('[promise rejeitada]', e && e.reason);
});

init();