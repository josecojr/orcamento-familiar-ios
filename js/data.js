// ============================================================
// data.js — modelo de dados, categorias e cálculos
// ============================================================

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export const BUDGET = {
  receitas: [
    { grupo: 'receitaFixa', id: 'renda1', nome: 'Fonte de Renda 1 (Líquido)' },
    { grupo: 'receitaFixa', id: 'renda2', nome: 'Fonte de Renda 2 (Líquido)' },
    { grupo: 'receitaFixa', id: 'alugueis', nome: 'Aluguéis' },
    { grupo: 'receitaVariavel', id: 'notasEmitidas', nome: 'Notas Fiscais emitidas' },
    { grupo: 'receitaVariavel', id: 'decimoTerceiro', nome: '13º Salário Líquido' },
    { grupo: 'receitaVariavel', id: 'ferias', nome: 'Férias' },
    { grupo: 'receitaVariavel', id: 'bonus', nome: 'Bônus e extras' }
  ],
  despesasFixas: [
    {
      id: 'habitacao', nome: 'Habitação', icone: '🏠',
      itens: [
        { id: 'aluguel', nome: 'Aluguel / Prestação' },
        { id: 'condominio', nome: 'Condomínio' },
        { id: 'iptu', nome: 'IPTU + Taxas Municipais' },
        { id: 'energia', nome: 'Conta de energia' },
        { id: 'agua', nome: 'Conta de água' },
        { id: 'gas', nome: 'Conta de gás' },
        { id: 'telefoneFixo', nome: 'Telefone fixo' },
        { id: 'celulares', nome: 'Telefones celulares' },
        { id: 'internet', nome: 'Internet' },
        { id: 'tv', nome: 'TV por assinatura' },
        { id: 'supermercado', nome: 'Supermercado' },
        { id: 'feira', nome: 'Feira' },
        { id: 'padaria', nome: 'Padaria' },
        { id: 'empregados', nome: 'Empregados' },
        { id: 'lavanderia', nome: 'Lavanderia' },
        { id: 'outros', nome: 'Outros' }
      ]
    },
    {
      id: 'saude', nome: 'Saúde', icone: '❤️',
      itens: [
        { id: 'plano', nome: 'Plano de Saúde' },
        { id: 'medicos', nome: 'Médicos e terapeutas' },
        { id: 'dentista', nome: 'Dentista' },
        { id: 'medicamentos', nome: 'Medicamentos' },
        { id: 'outros', nome: 'Outros' }
      ]
    },
    {
      id: 'transporte', nome: 'Transporte', icone: '🚗',
      itens: [
        { id: 'prestacao', nome: 'Prestação' },
        { id: 'ipva', nome: 'IPVA + Seguro Obrigatório' },
        { id: 'seguro', nome: 'Seguro' },
        { id: 'combustivel', nome: 'Combustível' },
        { id: 'estacionamentos', nome: 'Estacionamentos' },
        { id: 'lavagens', nome: 'Lavagens' },
        { id: 'mecanico', nome: 'Mecânico' },
        { id: 'multas', nome: 'Multas' },
        { id: 'onibus', nome: 'Ônibus' },
        { id: 'metro', nome: 'Metrô' },
        { id: 'trem', nome: 'Trem' },
        { id: 'taxi', nome: 'Táxi' },
        { id: 'outros', nome: 'Outros' }
      ]
    },
    {
      id: 'pessoais', nome: 'Despesas Pessoais', icone: '🧴',
      itens: [
        { id: 'higiene', nome: 'Higiene Pessoal (unha, depilação etc.)' },
        { id: 'cosmeticos', nome: 'Cosméticos' },
        { id: 'cabeleireiro', nome: 'Cabeleireiro' },
        { id: 'vestuario', nome: 'Vestuário' },
        { id: 'academia', nome: 'Academia' },
        { id: 'esportes', nome: 'Esportes' },
        { id: 'cartoes', nome: 'Cartões de Crédito (anuidades)' },
        { id: 'mesadas', nome: 'Mesadas' },
        { id: 'outros', nome: 'Outros' }
      ]
    },
    {
      id: 'educacao', nome: 'Educação', icone: '📚',
      itens: [
        { id: 'escola', nome: 'Escola / Faculdade' },
        { id: 'cursos', nome: 'Cursos' },
        { id: 'material', nome: 'Material escolar' },
        { id: 'uniformes', nome: 'Uniformes' },
        { id: 'outros', nome: 'Outros' }
      ]
    },
    {
      id: 'lazer', nome: 'Lazer', icone: '🎉',
      itens: [
        { id: 'restaurantes', nome: 'Restaurantes' },
        { id: 'bares', nome: 'Cafés, bares e boates' },
        { id: 'livraria', nome: 'Livraria, jornais e revistas' },
        { id: 'locadora', nome: 'Locadora de vídeo' },
        { id: 'cds', nome: 'CDs, fitas e acessórios' },
        { id: 'passagens', nome: 'Passagens' },
        { id: 'hospedagens', nome: 'Hospedagens' },
        { id: 'passeios', nome: 'Passeios' },
        { id: 'outros', nome: 'Outros' }
      ]
    },
    {
      id: 'outros', nome: 'Outros', icone: '📦',
      itens: [
        { id: 'tarifas', nome: 'Tarifas Bancárias' },
        { id: 'pensoes', nome: 'Pensões' },
        { id: 'gorjetas', nome: 'Gorjetas / caixinhas' },
        { id: 'doacoes', nome: 'Doações e dízimos' },
        { id: 'extras', nome: 'Extras diários' }
      ]
    }
  ],
  despesasVariaveis: [
    { id: 'idiomas', nome: 'Curso de Idiomas' },
    { id: 'reparos', nome: 'Manutenção e reparos' },
    { id: 'medicosEsporadicos', nome: 'Médicos e terapeutas esporádicos' },
    { id: 'dedetizacao', nome: 'Dedetização' },
    { id: 'viagens', nome: 'Fundo para Viagens / Gastos de férias' },
    { id: 'correio', nome: 'Correio' },
    { id: 'presentes', nome: 'Presentes do Mês' },
    { id: 'utilidades', nome: 'Utilidades domésticas e decoração' },
    { id: 'manutencaoVeiculo', nome: 'Manutenção Veículo' },
    { id: 'prestacoes', nome: 'Prestações' }
  ],
  aplicacoes: [
    { id: 'apA', nome: 'Aplicação A' },
    { id: 'apB', nome: 'Aplicação B' },
    { id: 'apC', nome: 'Aplicação C' },
    { id: 'apD', nome: 'Aplicação D' }
  ]
};

// ---------- Acesso às categorias ----------

export function acharReceita(id) {
  return BUDGET.receitas.find((r) => r.id === id);
}
export function acharCategoria(id) {
  return BUDGET.despesasFixas.find((c) => c.id === id);
}
export function acharItem(catId, itemId) {
  const c = acharCategoria(catId);
  return c ? c.itens.find((i) => i.id === itemId) : null;
}
export function acharVariavel(id) {
  return BUDGET.despesasVariaveis.find((v) => v.id === id);
}
export function acharAplicacao(id) {
  return BUDGET.aplicacoes.find((a) => a.id === id);
}

export function descricaoLancamento(e) {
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
}

// ---------- Sugestão de categoria por palavra-chave ----------

const KEYWORD_CATEGORIAS = [
  { re: /supermercado|mercado|p[aã]o de [aá]c[uú]car|comper|carrefour|extra|assai|atacadao|atacad[aã]o|hipermercado|emporio|empreendimento|dia\b/i, cat: 'habitacao', item: 'supermercado' },
  { re: /farm[aá]cia|drogaria|droga|panvel|drogasil|drogaraia/i, cat: 'saude', item: 'medicamentos' },
  { re: /plano de sa[úu]de|conv[eê]nio|unimed|amil|bradesco sa[úu]de|sul america|sulamerica|amico sa[úu]de|allianz/i, cat: 'saude', item: 'plano' },
  { re: /posto|shell|ipiranga|petrobras|combust[íi]vel|redemais|boxter/i, cat: 'transporte', item: 'combustivel' },
  { re: /padaria|pao de|panificadora/i, cat: 'habitacao', item: 'padaria' },
  { re: /hortifruti|feira|sacol[aã]o|quitanda/i, cat: 'habitacao', item: 'feira' },
  { re: /restaurante|lanchonete|pizzaria|churrascaria|ifood|i food|uber eats|rappi|a[aá]i|sushi|pastelaria|hamburgueria|burger/i, cat: 'lazer', item: 'restaurantes' },
  { re: /lava.?rapido|lava carro|lava jato/i, cat: 'transporte', item: 'lavagens' },
  { re: /mec[aâ]nica|auto pecas|autope[çc]as|automotivo/i, cat: 'transporte', item: 'mecanico' },
  { re: /uber|99taxi|taxi|t[aá]xi|transporte por aplicativo/i, cat: 'transporte', item: 'taxi' },
  { re: /academia|fitness|gin[aá]stica/i, cat: 'pessoais', item: 'academia' },
  { re: /livraria|leitura|cultura|saraiva|nobel/i, cat: 'lazer', item: 'livraria' },
  { re: /vestu[aá]rio|roupa|cal[çc]ados|moda|renner|ceu|cem|riachuelo|pernambucanas|c[aá]mara de moda/i, cat: 'pessoais', item: 'vestuario' },
  { re: /cosm[ée]ticos|beleza|o botic[aá]rio|natura|eudora|avon/i, cat: 'pessoais', item: 'cosmeticos' },
  { re: /energia|light|enel|eletropaulo|celpe|cpfl|coelba|cemig|eletrobras|conta de luz|conta de energia|luminosa|ilumina/i, cat: 'habitacao', item: 'energia' },
  { re: /agua|sabesp|aguas|water|samae|conta de [aá]gua/i, cat: 'habitacao', item: 'agua' },
  { re: /gas|ultragaz|liqg[aá]s|nacional|sulg[aá]s|conta de g[aá]s|botijao|botij[aã]o/i, cat: 'habitacao', item: 'gas' },
  { re: /internet|oi\b|vivo\b|claro\b|tim\b|net\b|fibra|banda larga|sky|telefonica/i, cat: 'habitacao', item: 'internet' },
  { re: /telefone fixo|telefone residencial/i, cat: 'habitacao', item: 'telefoneFixo' },
  { re: /celular|telefone celular|recarga|tim celular|vivo celular/i, cat: 'habitacao', item: 'celulares' },
  { re: /escola|colegio|faculdade|universidade|curso|senai|senac|sesi|sebrae/i, cat: 'educacao', item: 'escola' }
];

const DEFAULT_CATEGORIA = { cat: 'outros', item: 'outros' };

export function sugerirCategoria(texto) {
  if (!texto) return DEFAULT_CATEGORIA;
  for (const k of KEYWORD_CATEGORIAS) {
    if (k.re.test(texto)) return { cat: k.cat, item: k.item };
  }
  return DEFAULT_CATEGORIA;
}

// ---------- Formatação ----------

export function formatarValor(v) {
  if (v == null || isNaN(v)) return 'R$ 0,00';
  return 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatarValorCurto(v) {
  if (v == null || isNaN(v)) return '—';
  return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatarDataISO(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return '';
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR');
}

export function mesDeISO(iso) {
  return iso ? iso.slice(0, 7) : '';
}

export function labelMes(mes) {
  if (!mes) return '';
  const [y, m] = mes.split('-').map(Number);
  return `${MESES[m - 1]} de ${y}`;
}

export function labelMesCurto(mes) {
  if (!mes) return '';
  const [y, m] = mes.split('-').map(Number);
  return `${MESES[m - 1].slice(0, 3)} ${y}`;
}

export function ultimosMeses(mesAtual, n) {
  const [y, m] = mesAtual.split('-').map(Number);
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(y, m - 1 - i, 1);
    out.unshift(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

// ---------- Cálculo do mês ----------

export function calcularMes(entries, mes) {
  const doMes = entries.filter((e) => e.mes === mes && e.tipo !== 'aplicacao');
  const aplicacoesMes = entries.filter((e) => e.mes === mes && e.tipo === 'aplicacao');
  const sum = (arr) => arr.reduce((s, e) => s + (Number(e.valor) || 0), 0);

  const receitasFixas = BUDGET.receitas.filter((r) => r.grupo === 'receitaFixa').map((r) => ({
    id: r.id, nome: r.nome, total: sum(doMes.filter((e) => e.grupo === 'receitaFixa' && e.categoriaId === r.id))
  }));
  const totalReceitasFixas = receitasFixas.reduce((s, r) => s + r.total, 0);

  const receitasVariaveis = BUDGET.receitas.filter((r) => r.grupo === 'receitaVariavel').map((r) => ({
    id: r.id, nome: r.nome, total: sum(doMes.filter((e) => e.grupo === 'receitaVariavel' && e.categoriaId === r.id))
  }));
  const totalReceitasVariaveis = receitasVariaveis.reduce((s, r) => s + r.total, 0);

  const rendaFamiliar = totalReceitasFixas + totalReceitasVariaveis;

  const despesasFixas = BUDGET.despesasFixas.map((c) => ({
    id: c.id, nome: c.nome, icone: c.icone,
    itens: c.itens.map((i) => ({
      id: i.id, nome: i.nome,
      total: sum(doMes.filter((e) => e.grupo === 'despesaFixa' && e.categoriaId === c.id && e.itemId === i.id))
    }))
  }));
  const totalDespesasFixas = despesasFixas.reduce((s, c) => s + c.itens.reduce((s2, i) => s2 + i.total, 0), 0);

  const despesasVariaveis = BUDGET.despesasVariaveis.map((v) => ({
    id: v.id, nome: v.nome,
    total: sum(doMes.filter((e) => e.grupo === 'despesaVariavel' && e.categoriaId === v.id))
  }));
  const totalDespesasVariaveis = despesasVariaveis.reduce((s, v) => s + v.total, 0);

  const totalDespesas = totalDespesasFixas + totalDespesasVariaveis;
  const saldoDisponivel = rendaFamiliar - totalDespesas;

  const aplicacoes = BUDGET.aplicacoes.map((a) => ({
    id: a.id, nome: a.nome,
    total: sum(aplicacoesMes.filter((e) => e.categoriaId === a.id))
  }));
  const aplicacaoTotal = aplicacoes.reduce((s, a) => s + a.total, 0);

  return {
    mes,
    receitasFixas,
    totalReceitasFixas,
    receitasVariaveis,
    totalReceitasVariaveis,
    rendaFamiliar,
    despesasFixas,
    totalDespesasFixas,
    despesasVariaveis,
    totalDespesasVariaveis,
    totalDespesas,
    saldoDisponivel,
    aplicacoes,
    aplicacaoTotal
  };
}

export function calcularSaldoAcumulado(entries, mes) {
  const meses = [...new Set(entries.map((e) => e.mes))].sort();
  let sobra = 0;
  let saldoAplicacoes = 0;
  const acumulado = {};
  for (const m of meses) {
    const c = calcularMes(entries, m);
    if (m <= mes) {
      sobra = (c.mes === mes ? sobra : c.saldoDisponivel + sobra - c.aplicacaoTotal);
      if (m === mes) {
        const fluxoLivre = c.saldoDisponivel + sobra - c.aplicacaoTotal;
        saldoAplicacoes += c.aplicacaoTotal;
        acumulado[m] = { sobraAnterior: sobra, fluxoLivre, saldoAplicacoes };
      }
    }
  }
  if (!acumulado[mes]) {
    acumulado[mes] = { sobraAnterior: 0, fluxoLivre: 0, saldoAplicacoes: 0 };
  }
  return acumulado[mes];
}

// ---------- Utilidades ----------

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function mesAtual() {
  return hojeISO().slice(0, 7);
}

export function mudarMes(mes, dir) {
  const [y, m] = mes.split('-').map(Number);
  const d = new Date(y, m - 1 + dir, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export const CORES = ['#0f766e', '#d97706', '#7c3aed', '#db2777', '#2563eb', '#ca8a04', '#0891b2'];