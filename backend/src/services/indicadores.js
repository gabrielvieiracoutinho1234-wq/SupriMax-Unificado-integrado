// =====================================================================
// Indicadores: junta as consultas SQL com as regras de metricas.js.
// É a ÚNICA fonte de números do sistema: as rotas, os relatórios, os
// alertas e o assistente de IA chamam estas funções. Assim um KPI nunca
// tem dois cálculos diferentes.
// Cada função devolve { dados, tipo } onde tipo é 'observado' ou 'previsao'.
// =====================================================================
const vendas = require('./consultas/vendas');
const estoque = require('./consultas/estoque');
const metasDb = require('./consultas/metas');
const M = require('./metricas');
const D = require('../utils/datas');
const env = require('../config/env');

const GRAO_MENSAL_ACIMA_DE_DIAS = 92;

/** Completa dias/meses sem movimento com zero, para gráficos contínuos. */
function preencherSerie(inicio, fim, grao, linhas, campos = ['receita', 'vendas']) {
  const mapa = new Map(linhas.map((l) => [l.periodo, l]));
  const saida = [];
  let cursor = grao === 'month' ? D.inicioDoMes(inicio) : inicio;
  while (cursor <= fim) {
    const l = mapa.get(cursor) || {};
    saida.push({ periodo: cursor, ...Object.fromEntries(campos.map((c) => [c, l[c] || 0])) });
    cursor = grao === 'month' ? D.somarMeses(cursor, 1) : D.somarDias(cursor, 1);
  }
  return saida;
}

const grao = (f) => (D.diasEntre(f.inicio, f.fim) > GRAO_MENSAL_ACIMA_DE_DIAS ? 'month' : 'day');

// ------------------------------- Vendas -------------------------------

/** RF-V01: receita do período, acumulados e variação contra período comparável. */
async function receita(f) {
  const ant = D.periodoAnterior(f);
  const g = grao(f);
  const [atual, anterior, mes, ano, serie] = await Promise.all([
    vendas.totais(f.inicio, f.fim, f),
    vendas.totais(ant.inicio, ant.fim, f),
    vendas.totais(D.inicioDoMes(f.fim), f.fim, f),
    vendas.totais(`${f.fim.slice(0, 4)}-01-01`, f.fim, f),
    vendas.serie(f.inicio, f.fim, f, g),
  ]);
  return {
    tipo: 'observado',
    dados: {
      receita: atual.receita,
      vendas: atual.vendas,
      ticketMedio: M.arred(M.ticketMedio(atual.receita, atual.vendas)),
      periodoAnterior: { ...ant, receita: anterior.receita },
      variacaoPercentual: M.arred(M.variacaoPercentual(atual.receita, anterior.receita), 1),
      acumuladoMes: mes.receita,
      acumuladoAno: ano.receita,
      granularidade: g === 'month' ? 'mes' : 'dia',
      serie: preencherSerie(f.inicio, f.fim, g, serie),
    },
  };
}

/** RF-V02: propostas por status. */
async function propostas(f) {
  const linhas = await vendas.propostasPorStatus(f);
  const total = linhas.reduce((s, l) => s + l.quantidade, 0);
  return {
    tipo: 'observado',
    dados: {
      porStatus: linhas,
      total,
      valorTotal: M.arred(linhas.reduce((s, l) => s + l.valor, 0)),
      observacao: f.produto ? 'O filtro de produto não se aplica a propostas.' : undefined,
    },
  };
}

/** RF-V03: período atual x anterior x mesmo período do ano anterior. */
async function comparacao(f) {
  const ant = D.periodoAnterior(f);
  const aa = D.mesmoPeriodoAnoAnterior(f);
  const g = grao(f);
  const [tA, tP, tY, sA, sY] = await Promise.all([
    vendas.totais(f.inicio, f.fim, f),
    vendas.totais(ant.inicio, ant.fim, f),
    vendas.totais(aa.inicio, aa.fim, f),
    vendas.serie(f.inicio, f.fim, f, g),
    vendas.serie(aa.inicio, aa.fim, f, g),
  ]);
  const atual = preencherSerie(f.inicio, f.fim, g, sA);
  const anoAnt = preencherSerie(aa.inicio, aa.fim, g, sY);
  const serie = atual.map((p, i) => ({
    indice: i + 1, periodo: p.periodo, atual: p.receita, anoAnterior: anoAnt[i] ? anoAnt[i].receita : null,
  }));
  return {
    tipo: 'observado',
    dados: {
      atual: { inicio: f.inicio, fim: f.fim, receita: tA.receita, vendas: tA.vendas },
      anterior: { ...ant, receita: tP.receita, vendas: tP.vendas },
      anoAnterior: { ...aa, receita: tY.receita, vendas: tY.vendas },
      variacaoAnterior: M.arred(M.variacaoPercentual(tA.receita, tP.receita), 1),
      variacaoAnoAnterior: M.arred(M.variacaoPercentual(tA.receita, tY.receita), 1),
      granularidade: g === 'month' ? 'mes' : 'dia',
      serie,
    },
  };
}

/** RF-V04: top produtos por receita ou volume. */
async function rankingProdutos(f, { limite = 10, ordem = 'receita' } = {}) {
  const [linhas, total] = await Promise.all([vendas.rankingProdutos(f, limite, ordem), vendas.totais(f.inicio, f.fim, f)]);
  return {
    tipo: 'observado',
    dados: {
      ordem,
      receitaTotal: total.receita,
      itens: linhas.map((l, i) => ({ posicao: i + 1, ...l, participacao: M.arred(M.participacao(l.receita, total.receita), 1) })),
    },
  };
}

/** RF-V05: ranking de clientes com receita, compras e ticket médio. */
async function rankingClientes(f, { limite = 10 } = {}) {
  const [linhas, total] = await Promise.all([vendas.rankingClientes(f, limite), vendas.totais(f.inicio, f.fim, f)]);
  return {
    tipo: 'observado',
    dados: {
      receitaTotal: total.receita,
      itens: linhas.map((l, i) => ({
        posicao: i + 1, ...l,
        ticketMedio: M.arred(M.ticketMedio(l.receita, l.compras)),
        participacao: M.arred(M.participacao(l.receita, total.receita), 1),
      })),
    },
  };
}

/** RF-V06: padrões sazonais e projeção com faixa de confiança. */
async function sazonalidade(f, { meses = 3 } = {}) {
  const serie = await vendas.serieMensalHistorica(f.fim, f, 36);
  const r = M.sazonalidade(serie, meses);
  return { tipo: 'previsao', dados: { historico: serie, ...r } };
}

// ------------------------------- Estoque -------------------------------

function statusNivel(l) {
  if (l.saldo < l.minimo) return 'abaixo_minimo';
  if (l.saldo > l.maximo) return 'acima_maximo';
  return 'normal';
}

/** RF-E01: saldo, mínimo, máximo e sinalização. */
async function niveisEstoque(f) {
  const linhas = await estoque.niveis(f);
  const prioridade = { abaixo_minimo: 0, acima_maximo: 1, normal: 2 };
  const itens = linhas
    .map((l) => ({ ...l, status: statusNivel(l), valor: M.arred(l.saldo * l.custo_unitario) }))
    .sort((a, b) => prioridade[a.status] - prioridade[b.status]); // críticos primeiro
  return {
    tipo: 'observado',
    dados: {
      itens,
      totalItens: itens.length,
      abaixoMinimo: itens.filter((i) => i.status === 'abaixo_minimo').length,
      acimaMaximo: itens.filter((i) => i.status === 'acima_maximo').length,
    },
  };
}

/** RF-E02: itens sem saída há mais de `dias` dias (regra configurável). */
async function baixaRotatividade(f, { dias = env.BAIXA_ROTATIVIDADE_DIAS } = {}) {
  const ref = f.fim;
  const corte = D.somarDias(ref, -dias);
  const [niveis, saidas] = await Promise.all([estoque.niveis(f), estoque.ultimasSaidas(ref, f)]);
  const ultima = new Map(saidas.map((s) => [`${s.produto_id}-${s.unidade_id}`, s.ultima_saida]));
  const itens = niveis
    .map((l) => {
      const u = ultima.get(`${l.produto_id}-${l.unidade_id}`) || null;
      return {
        produto_id: l.produto_id, produto: l.produto, unidade_id: l.unidade_id, unidade: l.unidade, saldo: l.saldo,
        ultimaSaida: u, diasSemSaida: u ? D.diasEntre(u, ref) - 1 : null, valorParado: M.arred(l.saldo * l.custo_unitario),
      };
    })
    .filter((i) => i.saldo > 0 && (i.ultimaSaida === null || i.ultimaSaida < corte))
    .sort((a, b) => b.valorParado - a.valorParado);
  return {
    tipo: 'observado',
    dados: { regraDias: dias, dataReferencia: ref, itens, valorParadoTotal: M.arred(itens.reduce((s, i) => s + i.valorParado, 0)) },
  };
}

/** RF-E03: demanda projetada para 30/60/90 dias quando houver histórico. */
async function previsaoDemanda(f, { horizonte = 30 } = {}) {
  const meses = 12;
  const [mensal, niveis] = await Promise.all([estoque.saidasMensais(f.fim, f, meses), estoque.niveis(f)]);
  const listaMeses = [];
  for (let k = meses; k >= 1; k--) listaMeses.push(D.somarMeses(D.inicioDoMes(f.fim), -k).slice(0, 7));

  const produtos = new Map();
  for (const l of niveis) {
    const p = produtos.get(l.produto_id) || { produto_id: l.produto_id, produto: l.produto, saldo: 0 };
    p.saldo += l.saldo;
    produtos.set(l.produto_id, p);
  }
  const porProduto = new Map();
  for (const m of mensal) {
    if (!porProduto.has(m.produto_id)) porProduto.set(m.produto_id, {});
    porProduto.get(m.produto_id)[m.mes] = m.qtd;
  }

  const itens = [...produtos.values()].map((p) => {
    const mapa = porProduto.get(p.produto_id) || {};
    const serie = listaMeses.map((mes) => mapa[mes] || 0);
    const prev = M.previsaoDemanda(serie, horizonte);
    return {
      ...p,
      ...prev,
      riscoRuptura: prev.suficiente ? prev.previsto > p.saldo : null,
    };
  });
  return { tipo: 'previsao', dados: { horizonteDias: horizonte, itens } };
}

/** RF-E04: giro e cobertura por produto, com histórico mensal. */
async function giroEstoque(f, hoje = D.hojeISO()) {
  const ate = hoje > f.fim ? hoje : f.fim;
  const dias = D.diasEntre(f.inicio, f.fim);
  const inicioHist = D.somarMeses(D.inicioDoMes(f.fim), -5);
  const [niveis, noPeriodo, desdeInicio, aposFim, mensal] = await Promise.all([
    estoque.niveis(f),
    estoque.movimentos(f.inicio, f.fim, f),
    estoque.movimentos(f.inicio, ate, f),
    estoque.movimentos(D.somarDias(f.fim, 1), ate, f),
    estoque.movimentosMensais(inicioHist, ate, f),
  ]);

  const soma = (lista) => {
    const m = new Map();
    for (const l of lista) {
      const a = m.get(l.produto_id) || { entradas: 0, saidas: 0 };
      a.entradas += l.entradas; a.saidas += l.saidas;
      m.set(l.produto_id, a);
    }
    return m;
  };
  const [mP, mI, mF] = [soma(noPeriodo), soma(desdeInicio), soma(aposFim)];

  const produtos = new Map();
  for (const l of niveis) {
    const p = produtos.get(l.produto_id) || { produto_id: l.produto_id, produto: l.produto, saldo: 0 };
    p.saldo += l.saldo;
    produtos.set(l.produto_id, p);
  }
  const zero = { entradas: 0, saidas: 0 };
  const itens = [...produtos.values()].map((p) => {
    const per = mP.get(p.produto_id) || zero;
    const ini = Math.max(0, M.saldoNoInicio(p.saldo, (mI.get(p.produto_id) || zero).entradas, (mI.get(p.produto_id) || zero).saidas));
    const fimSaldo = Math.max(0, M.saldoNoInicio(p.saldo, (mF.get(p.produto_id) || zero).entradas, (mF.get(p.produto_id) || zero).saidas));
    const medio = (ini + fimSaldo) / 2;
    return {
      ...p,
      saidasPeriodo: per.saidas,
      estoqueMedio: M.arred(medio, 1),
      giro: M.arred(M.giroEstoque(per.saidas, medio), 2),
      coberturaDias: M.arred(M.coberturaDias(p.saldo, per.saidas, dias), 0),
    };
  }).sort((a, b) => (b.giro ?? -1) - (a.giro ?? -1));

  const saldoTotal = itens.reduce((s, i) => s + i.saldo, 0);
  return {
    tipo: 'observado',
    dados: { diasPeriodo: dias, itens, historico: M.historicoGiro(saldoTotal, mensal) },
  };
}

/** RF-E05: valor financeiro do estoque e simulação de redução. */
async function capitalImobilizado(f, { reducao = 10 } = {}) {
  const linhas = await estoque.niveis(f);
  const porCategoria = {};
  for (const l of linhas) porCategoria[l.categoria] = (porCategoria[l.categoria] || 0) + l.saldo * l.custo_unitario;
  return {
    tipo: 'observado',
    dados: {
      total: M.arred(M.capitalImobilizado(linhas)),
      porCategoria: Object.entries(porCategoria).map(([categoria, valor]) => ({ categoria, valor: M.arred(valor) }))
        .sort((a, b) => b.valor - a.valor),
      simulacao: M.simularReducao(linhas, reducao),
      regraSimulacao: 'Reduz o percentual informado do excedente acima do estoque mínimo de cada item.',
    },
  };
}

// -------------------------------- Metas --------------------------------

function filtroDoEscopo(meta) {
  if (meta.escopo === 'unidade') return { unidade: meta.escopo_id };
  if (meta.escopo === 'produto') return { produto: meta.escopo_id };
  if (meta.escopo === 'cliente') return { cliente: meta.escopo_id };
  return {};
}

/**
 * Atingimento (seção 4.1): realizado x meta, ritmo esperado e projeção.
 * Considera dias decorridos até a última data com dados carregados.
 */
async function atingimentoMetas(f, hoje = D.hojeISO()) {
  const ref = f.fim < hoje ? f.fim : hoje;
  const [lista, ultimaCarga] = await Promise.all([metasDb.listar(ref, ref), vendas.ultimaAtualizacao()]);
  const metas = lista.filter((m) =>
    (!f.unidade || (m.escopo === 'unidade' && m.escopo_id === f.unidade)) &&
    (!f.produto || (m.escopo === 'produto' && m.escopo_id === f.produto)) &&
    (!f.cliente || (m.escopo === 'cliente' && m.escopo_id === f.cliente)));

  const itens = await Promise.all(metas.map(async (m) => {
    const limite = [ref, m.fim, ultimaCarga || ref].sort()[0];
    const diasDecorridos = limite < m.inicio ? 0 : D.diasEntre(m.inicio, limite);
    const t = limite < m.inicio ? { receita: 0 } : await vendas.totais(m.inicio, limite, filtroDoEscopo(m));
    return {
      id: m.id, escopo: m.escopo, escopo_id: m.escopo_id, responsavel: m.responsavel,
      inicio: m.inicio, fim: m.fim, dadosAte: limite,
      ...M.avaliarMeta({ meta: m.valor, realizado: t.receita, diasDecorridos, diasTotais: D.diasEntre(m.inicio, m.fim) }),
    };
  }));

  // Desvios por produto e cliente na meta geral vigente
  let desvios = null;
  const geral = itens.find((i) => i.escopo === 'geral');
  if (geral && geral.diasDecorridos > 0) {
    const atual = { inicio: geral.inicio, fim: geral.dadosAte };
    const anterior = D.periodoAnterior(atual);
    const [prods, clis] = await Promise.all([
      vendas.variacaoPorDimensao('produto', atual, anterior, {}),
      vendas.variacaoPorDimensao('cliente', atual, anterior, {}),
    ]);
    const quedas = (xs) => xs.map((x) => ({ ...x, diferenca: M.arred(x.atual - x.anterior), variacao: M.arred(M.variacaoPercentual(x.atual, x.anterior), 1) }))
      .filter((x) => x.diferenca < 0).sort((a, b) => a.diferenca - b.diferenca).slice(0, 5);
    desvios = { periodo: atual, comparadoCom: anterior, produtos: quedas(prods), clientes: quedas(clis) };
  }
  return { tipo: 'observado', dados: { dataReferencia: ref, itens, desvios } };
}

// ---------------------------- Atualização ----------------------------

/** Horário da última carga de cada fonte e se está desatualizada. */
async function atualizacao(modulo) {
  const agora = Date.now();
  if (modulo === 'solicitacoes') {
    const { consultar } = require('../config/db');
    const linhas = await consultar('SELECT max(atualizado_em) AS ultima FROM solicitacoes');
    const ultima = linhas[0]?.ultima || null;
    const horas = ultima ? (agora - new Date(ultima).getTime()) / 3600000 : null;
    return { atualizadoEm: ultima, desatualizado: horas === null || horas > env.LIMITE_DESATUALIZADO_HORAS };
  }
  if (modulo === 'estoque') {
    const ultima = await estoque.ultimaAtualizacao();
    const horas = ultima ? (agora - new Date(`${ultima}-03:00`).getTime()) / 3600000 : null;
    return { atualizadoEm: ultima, desatualizado: horas === null || horas > env.LIMITE_DESATUALIZADO_HORAS };
  }
  const ultima = await vendas.ultimaAtualizacao(); // data do último movimento carregado
  const horas = ultima ? (agora - new Date(`${ultima}T23:59:59-03:00`).getTime()) / 3600000 : null;
  return { atualizadoEm: ultima, desatualizado: horas === null || horas > env.LIMITE_DESATUALIZADO_HORAS };
}

module.exports = {
  preencherSerie, receita, propostas, comparacao, rankingProdutos, rankingClientes, sazonalidade,
  niveisEstoque, baixaRotatividade, previsaoDemanda, giroEstoque, capitalImobilizado,
  atingimentoMetas, atualizacao, filtroDoEscopo,
};
