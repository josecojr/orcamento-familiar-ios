// ============================================================
// charts.js — gráficos leves em SVG (sem dependências)
// ============================================================

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs, parent) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
  if (parent) parent.appendChild(node);
  return node;
}

// Donut chart (rosca) — mostra distribuição de despesas por categoria
export function renderDonut(container, items, centerLabel, centerValue) {
  container.innerHTML = '';
  const visiveis = items.filter((i) => i.valor > 0);
  const total = visiveis.reduce((s, i) => s + i.valor, 0);
  if (!visiveis.length || total <= 0) {
    container.innerHTML = '<div class="empty"><span class="empty__icon">📊</span>Sem dados para este mês.</div>';
    return;
  }

  const wrap = document.createElement('div');
  wrap.className = 'donut-wrap';

  const donut = document.createElement('div');
  donut.className = 'donut';
  const svg = el('svg', { viewBox: '0 0 42 42', width: '128', height: '128' });
  const r = 15.9155; // circunferência = 100
  let offset = 25; // 100 / 4 => começa no topo (com rotate -90)

  for (const it of visiveis) {
    const pct = (it.valor / total) * 100;
    const circle = el('circle', {
      cx: '21', cy: '21', r: String(r),
      fill: 'none',
      stroke: it.cor,
      'stroke-width': '5.5',
      'stroke-dasharray': `${pct} ${100 - pct}`,
      'stroke-dashoffset': String(offset),
      'stroke-linecap': 'butt'
    });
    svg.appendChild(circle);
    offset -= pct;
  }
  donut.appendChild(svg);

  const center = document.createElement('div');
  center.className = 'donut__center';
  const b = document.createElement('b');
  b.textContent = centerValue;
  const s = document.createElement('span');
  s.textContent = centerLabel;
  center.appendChild(b);
  center.appendChild(s);
  donut.appendChild(center);
  wrap.appendChild(donut);

  const legend = document.createElement('div');
  legend.className = 'donut__legend';
  for (const it of visiveis) {
    const row = document.createElement('div');
    row.className = 'legend-item';
    row.innerHTML = `<span class="dot" style="background:${it.cor}"></span><span class="name">${it.nome}</span><span class="val">${it.texto}</span>`;
    legend.appendChild(row);
  }
  wrap.appendChild(legend);

  container.appendChild(wrap);
}

// Barras de tendência — compara receita x despesa nos últimos meses
export function renderTrend(container, dados) {
  container.innerHTML = '';
  const max = Math.max(1, ...dados.map((d) => Math.max(d.receita, d.despesa)));
  const cols = dados.map((d) => {
    const hR = Math.max(4, (d.receita / max) * 100);
    const hD = Math.max(4, (d.despesa / max) * 100);
    return `
      <div class="trend__col" title="${d.label}">
        <div class="trend__bar trend__bar--accent" style="height:${hR}%"></div>
        <div class="trend__bar trend__bar--neg" style="height:${hD}%"></div>
        <div class="trend__label">${d.label}</div>
      </div>`;
  }).join('');
  const legend = `
    <div style="display:flex;gap:14px;justify-content:center;font-size:11.5px;color:var(--text-2);font-weight:600;margin-top:10px">
      <span style="display:inline-flex;align-items:center;gap:6px"><span style="width:10px;height:10px;border-radius:3px;background:linear-gradient(180deg,#fbbf24,#f59e0b);display:inline-block"></span>Receita</span>
      <span style="display:inline-flex;align-items:center;gap:6px"><span style="width:10px;height:10px;border-radius:3px;background:linear-gradient(180deg,#fb7185,#e11d48);display:inline-block"></span>Despesas</span>
    </div>`;
  container.innerHTML = `<div class="trend">${cols}</div>${legend}`;
}