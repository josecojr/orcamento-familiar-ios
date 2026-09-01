// ============================================================
// ui.js — utilitários de interface
// ============================================================

import { BUDGET, acharCategoria } from './data.js';

export const $ = (sel, root) => (root || document).querySelector(sel);
export const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
export const byId = (id) => document.getElementById(id);

export function toast(msg, duration) {
  const t = byId('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._timer);
  const ms = typeof duration === 'number' ? duration : (msg && msg.length > 80 ? 6000 : 2600);
  toast._timer = setTimeout(() => { t.hidden = true; }, ms);
}

export function showProgress(msg) {
  const p = byId('progress');
  byId('progressTxt').textContent = msg || 'Processando…';
  p.hidden = false;
}

export function hideProgress() {
  byId('progress').hidden = true;
}

export function setScreen(name) {
  $$('.screen').forEach((s) => s.classList.remove('is-active'));
  const target = byId('screen-' + name);
  if (target) target.classList.add('is-active');
  $$('.nav-item').forEach((b) => b.classList.toggle('is-active', b.dataset.screen === name));
}

export function openOverlay() {
  byId('overlay-scanner').hidden = false;
}

export function closeOverlay() {
  byId('overlay-scanner').hidden = true;
}

export function preencherCategorias(select, tipo, valorAtual) {
  select.innerHTML = '';
  let opcoes = [];
  if (tipo === 'despesaFixa') {
    opcoes = BUDGET.despesasFixas.map((c) => ({ value: c.id, label: c.icone + ' ' + c.nome, temItem: true }));
  } else if (tipo === 'despesaVariavel') {
    opcoes = BUDGET.despesasVariaveis.map((v) => ({ value: v.id, label: v.nome, temItem: false }));
  } else if (tipo === 'receitaFixa' || tipo === 'receitaVariavel') {
    opcoes = BUDGET.receitas.filter((r) => r.grupo === tipo).map((r) => ({ value: r.id, label: r.nome, temItem: false }));
  } else if (tipo === 'aplicacao') {
    opcoes = BUDGET.aplicacoes.map((a) => ({ value: a.id, label: a.nome, temItem: false }));
  }
  for (const o of opcoes) {
    const opt = document.createElement('option');
    opt.value = o.value;
    opt.textContent = o.label;
    if (o.value === valorAtual) opt.selected = true;
    select.appendChild(opt);
  }
  select.dataset.temItem = String(opcoes.length ? opcoes[0].temItem : false);
  if (!valorAtual && opcoes.length) select.value = opcoes[0].value;
  return opcoes;
}

export function preencherItens(select, catId, valorAtual) {
  select.innerHTML = '';
  const cat = acharCategoria(catId);
  if (!cat) return;
  for (const i of cat.itens) {
    const opt = document.createElement('option');
    opt.value = i.id;
    opt.textContent = i.nome;
    if (i.id === valorAtual) opt.selected = true;
    select.appendChild(opt);
  }
}

export function toggleItemField(selectCat, fieldItem, selectItem) {
  const temItem = selectCat.dataset.temItem === 'true';
  fieldItem.style.display = temItem ? '' : 'none';
  if (temItem) preencherItens(selectItem, selectCat.value, selectItem.value);
}