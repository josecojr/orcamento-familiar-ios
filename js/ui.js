const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const ui = {
  labelMes(mes) {
    if (!mes) return '';
    const [y, m] = mes.split('-').map(Number);
    return `${MESES[m - 1]} de ${y}`;
  },
  labelMesCurto(mes) {
    if (!mes) return '';
    const [y, m] = mes.split('-').map(Number);
    return `${MESES[m - 1].slice(0, 3)} ${y}`;
  },
  toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(ui._toastTimer);
    ui._toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  },
  showProgress(msg) {
    const el = document.getElementById('ocrProgress');
    document.getElementById('ocrProgressText').textContent = msg || 'Processando…';
    el.classList.remove('hidden');
  },
  hideProgress() {
    document.getElementById('ocrProgress').classList.add('hidden');
  },
  setScreen(name) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
    const target = document.getElementById('screen-' + name);
    if (target) target.classList.add('active');
    document.querySelectorAll('.nav-item').forEach((b) => {
      b.classList.toggle('active', b.dataset.screen === name);
    });
    ui._screen = name;
  },
  openOverlay() {
    document.getElementById('overlay').classList.remove('hidden');
    document.getElementById('screen-revisao').classList.remove('hidden');
  },
  closeOverlay() {
    document.getElementById('overlay').classList.add('hidden');
    document.getElementById('screen-revisao').classList.add('hidden');
  }
};

function el(id) {
  return document.getElementById(id);
}

function fmtValor(v) {
  return formatarValor(v);
}

function preencherSelectCategorias(select, tipo, valorAtual) {
  select.innerHTML = '';
  let opcoes = [];
  if (tipo === 'despesaFixa') {
    opcoes = BUDGET.despesasFixas.map((c) => ({ value: c.id, label: c.icone + ' ' + c.nome, item: c.id }));
  } else if (tipo === 'despesaVariavel') {
    opcoes = BUDGET.despesasVariaveis.map((v) => ({ value: v.id, label: v.nome, item: null }));
  } else if (tipo === 'receitaFixa' || tipo === 'receitaVariavel') {
    opcoes = BUDGET.receitas.filter((r) => r.grupo === tipo).map((r) => ({ value: r.id, label: r.nome, item: null }));
  } else if (tipo === 'aplicacao') {
    opcoes = BUDGET.aplicacoes.map((a) => ({ value: a.id, label: a.nome, item: null }));
  }
  opcoes.forEach((o) => {
    const opt = document.createElement('option');
    opt.value = o.value;
    opt.textContent = o.label;
    if (o.value === valorAtual) opt.selected = true;
    select.appendChild(opt);
  });
  select.dataset.items = opcoes[0] ? String(opcoes[0].item !== null) : 'false';
  if (!valorAtual && opcoes.length) {
    select.value = opcoes[0].value;
  }
  return opcoes;
}

function preencherSelectItens(select, catId, valorAtual) {
  select.innerHTML = '';
  const cat = acharCategoria(catId);
  if (!cat) return;
  cat.itens.forEach((i) => {
    const opt = document.createElement('option');
    opt.value = i.id;
    opt.textContent = i.nome;
    if (i.id === valorAtual) opt.selected = true;
    select.appendChild(opt);
  });
}

function toggleItemField(selectCategoria, fieldItem, selectItem) {
  const hasItem = selectCategoria.dataset.items === 'true';
  fieldItem.style.display = hasItem ? '' : 'none';
  if (hasItem) {
    preencherSelectItens(selectItem, selectCategoria.value, selectItem.value);
  }
}

function renderCategoriasForm() {
  const tipo = el('fTipo').value;
  const catSel = el('fCategoria');
  const itemField = el('fieldItem');
  const itemSel = el('fItem');
  preencherSelectCategorias(catSel, tipo, catSel.value);
  toggleItemField(catSel, itemField, itemSel);
}

function dashRecentes() {
  const container = el('dashRecentes');
  const mes = App.mes;
  const doMes = App.entries.filter((e) => e.mes === mes && e.tipo !== 'aplicacao').slice(0, 8);
  if (!doMes.length) {
    container.innerHTML = '<div class="empty"><span class="empty__icon">🗒️</span>Nenhum lançamento neste mês.<br>Toque em "Lançar" para começar.</div>';
    return;
  }
  const html = doMes.map((e) => {
    const info = App.descricaoLancamento(e);
    const valorClass = e.grupo.startsWith('receita') ? 'pos' : 'neg';
    const sinal = e.grupo.startsWith('receita') ? '+' : '−';
    const avatar = e.foto
      ? `<img class="list-item__avatar list-item__avatar--img" src="icons/icon-192.png" alt="" data-foto-id="${e.id}">`
      : `<div class="list-item__avatar">${info.icone}</div>`;
    return `<div class="list-item">
      ${avatar}
      <div class="list-item__body">
        <div class="list-item__title">${e.descricao || info.rotulo}</div>
        <div class="list-item__sub">${formatarDataISO(e.data)} · ${info.rotulo}</div>
      </div>
      <div class="list-item__value ${valorClass}">${sinal} ${fmtValor(e.valor)}</div>
    </div>`;
  }).join('');
  container.innerHTML = html;
  container.querySelectorAll('[data-foto-id]').forEach((img) => {
    Photos.get(img.dataset.fotoId).then((p) => {
      if (p && p.dataUrl) img.src = p.dataUrl;
    });
  });
}

function dashCategorias() {
  const container = el('dashCategorias');
  const c = calcularMes(App.entries, App.mes);
  const metas = App.metas || {};
  const cats = c.despesasFixas
    .map((x) => ({ id: x.id, nome: x.nome, icone: x.icone, total: x.itens.reduce((s, i) => s + i.total, 0) }))
    .filter((x) => x.total > 0 || metas[x.id] != null)
    .sort((a, b) => b.total - a.total);
  if (!cats.length) {
    container.innerHTML = `<div class="empty"><span class="empty__icon">📊</span>Sem despesas neste mês ainda.
      <button class="btn btn--sm btn--ghost" style="margin-top:10px" data-ir-ajustes>Definir metas</button></div>`;
    const btn = container.querySelector('[data-ir-ajustes]');
    if (btn) btn.addEventListener('click', () => ui.setScreen('ajustes'));
    return;
  }
  const comMeta = cats.filter((x) => metas[x.id] != null);
  const max = comMeta.length ? Math.max(...comMeta.map((x) => metas[x.id])) : Math.max(...cats.map((x) => x.total));
  const html = cats.map((x) => {
    const meta = metas[x.id];
    const pct = meta ? (x.total / meta) * 100 : (x.total / max) * 100;
    const width = Math.max(4, Math.min(100, pct));
    const over = meta != null && x.total > meta;
    const fillCls = over ? 'bar__fill bar__fill--over' : 'bar__fill';
    const pctText = meta ? `<span class="bar__pct ${over ? 'over' : ''}">${pct.toFixed(0)}%</span>` : '';
    const metaText = meta
      ? `<div class="bar__meta ${over ? 'over' : ''}">meta ${fmtValor(meta)} · gasto ${fmtValor(x.total)}</div>`
      : `<div class="bar__meta">sem meta definida</div>`;
    return `
    <div class="bar">
      <div class="bar__top">
        <span class="bar__name">${x.icone} ${x.nome}</span>
        <span class="bar__value">${fmtValor(x.total)}${pctText}</span>
      </div>
      <div class="bar__track"><div class="${fillCls}" style="width:${width}%"></div></div>
      ${metaText}
    </div>`;
  }).join('');
  container.innerHTML = `<div class="bars">${html}</div>
    <button class="btn btn--sm btn--ghost" style="margin-top:12px" data-ir-ajustes>⚙️ Ajustar metas</button>`;
  const btn = container.querySelector('[data-ir-ajustes]');
  if (btn) btn.addEventListener('click', () => ui.setScreen('ajustes'));
}

function dashHero() {
  const el_ = el('dashHero');
  const c = calcularMes(App.entries, App.mes);
  const acum = calcularSaldoAcumulado(App.entries, App.mes);
  const saldoClass = c.saldoDisponivel >= 0 ? '' : 'hero__stat--alert';
  el_.innerHTML = `
    <div class="hero__label">Despesas de ${ui.labelMesCurto(App.mes)}</div>
    <div class="hero__value">${fmtValor(c.totalDespesas)}</div>
    <div class="hero__sub">${ui.labelMes(App.mes)}</div>
    <div class="hero__grid">
      <div class="hero__stat"><div class="hero__label">Renda familiar</div><div class="hero__value">${fmtValor(c.rendaFamiliar)}</div></div>
      <div class="hero__stat ${saldoClass}"><div class="hero__label">Saldo do mês</div><div class="hero__value">${fmtValor(c.saldoDisponivel)}</div></div>
      <div class="hero__stat"><div class="hero__label">Sobra anterior</div><div class="hero__value">${fmtValor(acum.sobraAnterior)}</div></div>
      <div class="hero__stat"><div class="hero__label">Fluxo livre</div><div class="hero__value">${fmtValor(acum.fluxoLivre)}</div></div>
    </div>`;
}

function renderNotas() {
  const container = el('notasLista');
  const notas = App.entries.filter((e) => e.foto && e.origem === 'ocr');
  if (!notas.length) {
    container.innerHTML = '<div class="empty"><span class="empty__icon">🧾</span>Nenhuma nota escaneada ainda.<br>Use a câmera na aba "Lançar".</div>';
    return;
  }
  const html = notas.map((e) => `
    <div class="list-item">
      <img class="list-item__avatar list-item__avatar--img" src="icons/icon-192.png" alt="" data-foto-id="${e.id}">
      <div class="list-item__body">
        <div class="list-item__title">${e.descricao || e.loja || 'Nota fiscal'}</div>
        <div class="list-item__sub">${formatarDataISO(e.data)} · ${e.loja ? e.loja.slice(0, 40) : ''}</div>
      </div>
      <div class="list-item__value neg">${fmtValor(e.valor)}</div>
      <button class="list-item__remove" data-remover-nota="${e.id}" aria-label="Excluir">✕</button>
    </div>`).join('');
  container.innerHTML = html;
  container.querySelectorAll('[data-foto-id]').forEach((img) => {
    Photos.get(img.dataset.fotoId).then((p) => {
      if (p && p.dataUrl) img.src = p.dataUrl;
    });
  });
  container.querySelectorAll('[data-remover-nota]').forEach((b) => {
    b.addEventListener('click', async () => {
      await Entries.remove(b.dataset.removerNota);
      App.entries = await Entries.listAll();
      App.render();
    });
  });
}

function reportTable(linhas) {
  const rows = linhas.map((l) => {
    let cls = '';
    if (l.tipo === 'grupo') cls = 'row-group';
    if (l.tipo === 'total') cls = 'row-total';
    if (l.tipo === 'grand') cls = 'row-grand';
    if (l.tipo === 'item') cls = 'row-label';
    const cols = l.cols.map((v, i) => {
      let text = v;
      let color = '';
      if (i > 0 && typeof v === 'number') {
        text = v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        color = v < 0 ? 'neg' : 'pos';
      }
      return `<td class="row-num ${color}">${text}</td>`;
    }).join('');
    return `<tr class="${cls}"><td>${l.nome}</td>${cols}</tr>`;
  }).join('');
  return `<table class="report-table"><tbody>${rows}</tbody></table>`;
}

function renderMes() {
  const c = calcularMes(App.entries, App.mes);
  const acum = calcularSaldoAcumulado(App.entries, App.mes);
  const dias = new Date(Number(App.mes.slice(0, 4)), Number(App.mes.slice(5, 7)), 0).getDate();
  const mesAtual = Number(App.mes.slice(5, 7));

  el('mesResumo').innerHTML = `
    <h2 class="card__title">Resumo — ${ui.labelMes(App.mes)}</h2>
    <div class="kpi-grid">
      <div class="kpi"><div class="kpi__label">Renda familiar</div><div class="kpi__value pos">${fmtValor(c.rendaFamiliar)}</div></div>
      <div class="kpi"><div class="kpi__label">Despesas totais</div><div class="kpi__value">${fmtValor(c.totalDespesas)}</div></div>
      <div class="kpi"><div class="kpi__label">Saldo do mês</div><div class="kpi__value ${c.saldoDisponivel >= 0 ? 'pos' : 'neg'}">${fmtValor(c.saldoDisponivel)}</div></div>
      <div class="kpi"><div class="kpi__label">Fluxo caixa livre</div><div class="kpi__value ${acum.fluxoLivre >= 0 ? 'pos' : 'neg'}">${fmtValor(acum.fluxoLivre)}</div></div>
      <div class="kpi"><div class="kpi__label">Despesa média diária</div><div class="kpi__value">${fmtValor(c.totalDespesas / dias)}</div></div>
      <div class="kpi"><div class="kpi__label">Aplicado no mês</div><div class="kpi__value">${fmtValor(c.aplicacaoTotal)}</div></div>
    </div>`;

  const receitasRows = [];
  receitasRows.push({ tipo: 'grupo', nome: 'Receitas Fixas', cols: [c.totalReceitasFixas] });
  c.receitasFixas.forEach((r) => receitasRows.push({ tipo: 'item', nome: r.nome, cols: [r.total] }));
  receitasRows.push({ tipo: 'total', nome: 'Total Receitas Fixas', cols: [c.totalReceitasFixas] });
  receitasRows.push({ tipo: 'grupo', nome: 'Receitas Variáveis', cols: [c.totalReceitasVariaveis] });
  c.receitasVariaveis.forEach((r) => receitasRows.push({ tipo: 'item', nome: r.nome, cols: [r.total] }));
  receitasRows.push({ tipo: 'total', nome: 'Total Receitas Variáveis', cols: [c.totalReceitasVariaveis] });
  receitasRows.push({ tipo: 'grand', nome: 'Renda Familiar Total', cols: [c.rendaFamiliar] });
  el('mesReceitas').innerHTML = `<h2 class="card__title">Receitas</h2>` + reportTable(receitasRows);

  const despesasFixasRows = [];
  c.despesasFixas.forEach((cat) => {
    const total = cat.itens.reduce((s, i) => s + i.total, 0);
    if (total === 0) return;
    despesasFixasRows.push({ tipo: 'grupo', nome: cat.icone + ' ' + cat.nome, cols: [total] });
    cat.itens.filter((i) => i.total > 0).forEach((i) => despesasFixasRows.push({ tipo: 'item', nome: i.nome, cols: [i.total] }));
  });
  despesasFixasRows.push({ tipo: 'grand', nome: 'Total Despesas Fixas', cols: [c.totalDespesasFixas] });
  el('mesDespesasFixas').innerHTML = `<h2 class="card__title">Despesas Fixas</h2>` +
    (despesasFixasRows.length > 1 ? reportTable(despesasFixasRows) : '<div class="empty">Nenhuma despesa fixa.</div>');

  const varRows = [];
  c.despesasVariaveis.filter((v) => v.total > 0).forEach((v) => varRows.push({ tipo: 'item', nome: v.nome, cols: [v.total] }));
  varRows.push({ tipo: 'grand', nome: 'Total Despesas Variáveis', cols: [c.totalDespesasVariaveis] });
  el('mesDespesasVariaveis').innerHTML = `<h2 class="card__title">Despesas Variáveis / Temporárias</h2>` +
    (varRows.length > 1 ? reportTable(varRows) : '<div class="empty">Nenhuma despesa variável.</div>');

  el('mesTotais').innerHTML = `
    <h2 class="card__title">Síntese do mês</h2>
    ${reportTable([
      { tipo: 'item', nome: 'Total Receitas', cols: [c.rendaFamiliar] },
      { tipo: 'item', nome: 'Total Despesas', cols: [c.totalDespesas] },
      { tipo: 'grand', nome: 'Saldo Disponível', cols: [c.saldoDisponivel] },
      { tipo: 'item', nome: 'Sobra do mês anterior', cols: [acum.sobraAnterior] },
      { tipo: 'grand', nome: 'Fluxo de Caixa Livre', cols: [acum.fluxoLivre] }
    ])}`;

  const invRows = [];
  c.aplicacoes.forEach((a) => invRows.push({ tipo: 'item', nome: a.nome, cols: [a.total] }));
  invRows.push({ tipo: 'grand', nome: 'Aplicação Total', cols: [c.aplicacaoTotal] });
  invRows.push({ tipo: 'item', nome: 'Saldo acumulado aplicado', cols: [acum.saldoAplicacoes] });
  el('mesInvestimentos').innerHTML = `<h2 class="card__title">Investimentos e fluxo de caixa</h2>` +
    reportTable(invRows);

  el('mesTotais').innerHTML += `<div class="ocr-status" style="margin-top:10px">Mês ${mesAtual}/${App.mes.slice(0, 4)} · despesa média diária ${fmtValor(c.totalDespesas / dias)}</div>`;
}

const _charts = {};

function destroyChart(name) {
  if (_charts[name]) {
    _charts[name].destroy();
    delete _charts[name];
  }
}

function renderCharts() {
  if (ui._screen === 'dashboard') renderChartDistribuicao();
  else if (ui._screen === 'mes') renderChartTendencia();
}

function renderChartDistribuicao() {
  destroyChart('distribuicao');
  const c = calcularMes(App.entries, App.mes);
  const cats = c.despesasFixas
    .map((x) => ({ nome: x.nome, total: x.itens.reduce((s, i) => s + i.total, 0) }))
    .filter((x) => x.total > 0);
  const canvas = el('chartDistribuicao');
  if (!cats.length) {
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    return;
  }
  const ctx = canvas.getContext('2d');
  _charts.distribuicao = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: cats.map((x) => x.nome),
      datasets: [{
        data: cats.map((x) => x.total),
        backgroundColor: ['#2b7a5e', '#0f766e', '#d97706', '#7c3aed', '#db2777', '#2563eb', '#ca8a04'],
        borderWidth: 0,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '64%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 10, boxHeight: 10, padding: 10, color: '#5c6675', font: { size: 11, weight: 500 } }
        },
        tooltip: {
          callbacks: {
            label: (t) => ` ${t.label}: ${fmtValor(t.parsed)}`
          }
        }
      }
    }
  });
}

function ultimosMeses(n) {
  const [y, m] = App.mes.split('-').map(Number);
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(y, m - 1 - i, 1);
    out.unshift(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

function renderChartTendencia() {
  destroyChart('tendencia');
  const meses = ultimosMeses(6);
  const renda = meses.map((m) => calcularMes(App.entries, m).rendaFamiliar);
  const despesas = meses.map((m) => calcularMes(App.entries, m).totalDespesas);
  const canvas = el('chartTendencia');
  const ctx = canvas.getContext('2d');
  _charts.tendencia = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: meses.map((m) => ui.labelMesCurto(m)),
      datasets: [
        {
          label: 'Despesas',
          data: despesas,
          backgroundColor: '#2b7a5e',
          borderRadius: 6,
          maxBarThickness: 26
        },
        {
          label: 'Renda',
          data: renda,
          backgroundColor: '#c3ccd8',
          borderRadius: 6,
          maxBarThickness: 26
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { boxWidth: 10, boxHeight: 10, padding: 10, color: '#5c6675', font: { size: 11, weight: 500 } } },
        tooltip: { callbacks: { label: (t) => ` ${t.dataset.label}: ${fmtValor(t.parsed.y)}` } }
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#9aa4b5', font: { size: 10 } } },
        y: { beginAtZero: true, grid: { color: 'rgba(20,28,40,0.06)' }, ticks: { color: '#9aa4b5', font: { size: 10 }, callback: (v) => 'R$ ' + v } }
      }
    }
  });
}

function renderAjustes() {
  const form = el('formMetas');
  if (!App.metas) App.metas = {};
  const metas = App.metas;
  const c = calcularMes(App.entries, App.mes);
  const rows = BUDGET.despesasFixas.map((cat) => {
    const gasto = c.despesasFixas.find((x) => x.id === cat.id).itens.reduce((s, i) => s + i.total, 0);
    const meta = metas[cat.id];
    let status = '';
    if (meta != null) {
      const over = gasto > meta;
      status = `<span class="meta-row__status ${over ? 'over' : 'ok'}">${fmtValor(gasto)}</span>`;
    } else if (gasto > 0) {
      status = `<span class="meta-row__status">${fmtValor(gasto)}</span>`;
    }
    return `
    <div class="meta-row">
      <span class="meta-row__name">${cat.icone} ${cat.nome}</span>
      ${status}
      <input class="meta-row__input" type="number" step="0.01" min="0" placeholder="0,00"
             data-meta-id="${cat.id}" value="${meta != null ? meta : ''}">
    </div>`;
  }).join('');
  form.innerHTML = rows + `<button class="btn btn--primary btn--block" type="submit">Salvar metas</button>`;
}