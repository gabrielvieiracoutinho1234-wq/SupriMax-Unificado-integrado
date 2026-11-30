// =====================================================================
// Camada analítica: regras de cálculo dos KPIs (seção 4 do PDF).
// Funções PURAS: recebem números, devolvem números. Sem banco, sem IA.
// Toda regra aqui tem teste em tests/unit/metricas.test.js.
// Convenção: quando o cálculo não é possível (divisão por zero, falta de
// base), a função devolve null. Quem exibe decide como mostrar "sem base".
// =====================================================================

const arred = (v, casas = 2) => (v === null || v === undefined ? null : Math.round(v * 10 ** casas) / 10 ** casas);

/** Ticket médio = receita total / número de vendas. */
function ticketMedio(receitaTotal, numeroVendas) {
  if (!numeroVendas) return null; // evita divisão por zero
  return receitaTotal / numeroVendas;
}

/** Variação % entre dois períodos (MoM, YoY). Período anterior zero => null. */
function variacaoPercentual(atual, anterior) {
  if (anterior === null || anterior === undefined || Number(anterior) === 0) return null;
  return ((atual - anterior) / Math.abs(anterior)) * 100;
}

/** Participação % de uma parte no total. */
function participacao(parte, total) {
  if (!total) return null;
  return (parte / total) * 100;
}

// --------------------------- Metas (seção 4.1) ---------------------------

/** Quanto deveria estar realizado até hoje, supondo ritmo linear. */
function ritmoEsperado(meta, diasDecorridos, diasTotais) {
  if (!diasTotais) return null;
  return meta * (Math.min(diasDecorridos, diasTotais) / diasTotais);
}

/** Projeção de fechamento mantendo o ritmo médio diário atual. */
function projecaoFechamento(realizado, diasDecorridos, diasTotais) {
  if (!diasDecorridos) return null;
  return (realizado / diasDecorridos) * diasTotais;
}

/**
 * Avalia uma meta. Não compara só o % acumulado: compara o realizado com o
 * ritmo esperado até a data e calcula a projeção de fechamento.
 * Exemplo do guia: meta 220.000, realizado 90.000, dia 10 de 30
 *   ritmo esperado 73.333 -> realizado acima do ritmo -> sem alerta.
 */
function avaliarMeta({ meta, realizado, diasDecorridos, diasTotais }) {
  const ritmo = ritmoEsperado(meta, diasDecorridos, diasTotais);
  const projecao = projecaoFechamento(realizado, diasDecorridos, diasTotais);
  const percentualAtingido = participacao(realizado, meta);
  const percentualProjetado = projecao === null ? null : participacao(projecao, meta);

  let status;
  if (realizado >= meta) status = 'atingida';
  else if (ritmo === null || diasDecorridos === 0) status = 'sem_base';
  else if (realizado >= ritmo) status = 'acima_do_ritmo';
  else status = 'abaixo_do_ritmo';

  let severidade = null; // só há alerta quando está abaixo do ritmo
  if (status === 'abaixo_do_ritmo') {
    if (percentualProjetado >= 90) severidade = 'baixa';
    else if (percentualProjetado >= 75) severidade = 'media';
    else severidade = 'alta';
  }

  return {
    meta,
    realizado,
    diasDecorridos,
    diasTotais,
    percentualAtingido: arred(percentualAtingido, 1),
    ritmoEsperado: arred(ritmo),
    desvioRitmo: ritmo === null ? null : arred(realizado - ritmo),
    projecaoFechamento: arred(projecao),
    percentualProjetado: arred(percentualProjetado, 1),
    status,
    severidade,
  };
}

// ------------------------------ Estoque ------------------------------

/** Giro = saídas no período / estoque médio. */
function giroEstoque(saidas, estoqueMedio) {
  if (!estoqueMedio) return null;
  return saidas / estoqueMedio;
}

/** Cobertura em dias = saldo / consumo médio diário. Sem consumo => null (cobertura indefinida). */
function coberturaDias(saldo, saidasNoPeriodo, diasPeriodo) {
  if (!diasPeriodo || !saidasNoPeriodo) return null;
  return saldo / (saidasNoPeriodo / diasPeriodo);
}

/**
 * Reconstrói o saldo no início do período a partir do saldo atual e das
 * movimentações ocorridas desde então: saldoInicio = atual - entradas + saídas.
 */
function saldoNoInicio(saldoAtual, entradasDesdeInicio, saidasDesdeInicio) {
  return saldoAtual - entradasDesdeInicio + saidasDesdeInicio;
}

/**
 * Histórico mensal de giro reconstruído de trás para frente.
 * mensal: [{ mes, entradas, saidas }] em ordem crescente, terminando no mês atual.
 * Devolve o giro de cada mês (saídas / estoque médio do mês).
 */
function historicoGiro(saldoAtual, mensal) {
  const resultado = [];
  let saldoFim = saldoAtual;
  for (let k = mensal.length - 1; k >= 0; k--) {
    const m = mensal[k];
    const saldoIni = Math.max(0, saldoFim - m.entradas + m.saidas);
    const medio = (saldoIni + Math.max(0, saldoFim)) / 2;
    resultado.unshift({ mes: m.mes, saidas: m.saidas, estoqueMedio: arred(medio, 1), giro: arred(giroEstoque(m.saidas, medio), 2) });
    saldoFim = saldoIni;
  }
  return resultado;
}

/** Capital imobilizado = soma(saldo x custo unitário). */
function capitalImobilizado(itens) {
  return itens.reduce((s, i) => s + Number(i.saldo) * Number(i.custo_unitario), 0);
}

/**
 * Simulação de redução: reduz X% do excedente acima do estoque mínimo
 * (nunca abaixo do mínimo) e informa o capital liberado.
 */
function simularReducao(itens, percentual) {
  const p = Math.max(0, Math.min(100, percentual)) / 100;
  let liberado = 0;
  for (const i of itens) {
    const excedente = Math.max(0, Number(i.saldo) - Number(i.minimo));
    liberado += Math.floor(excedente * p) * Number(i.custo_unitario);
  }
  const atual = capitalImobilizado(itens);
  return { percentual: p * 100, capitalAtual: arred(atual), capitalLiberado: arred(liberado), capitalApos: arred(atual - liberado) };
}

// ------------------------- Séries e previsões -------------------------

const media = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
function desvioPadrao(xs) {
  if (xs.length < 2) return null;
  const m = media(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
}

const MIN_MESES_PREVISAO = 6;
const MIN_MESES_SAZONALIDADE = 24;
const Z_95 = 1.96;

/**
 * Previsão de demanda (RF-E03) por média móvel dos últimos meses completos.
 * serieMensal: quantidades por mês, do mais antigo ao mais recente.
 * Sem histórico adequado => { suficiente: false } (a IA e a tela informam
 * "falta de base para projeção" em vez de inventar).
 */
function previsaoDemanda(serieMensal, horizonteDias) {
  const meses = serieMensal.slice(-MIN_MESES_PREVISAO);
  if (serieMensal.length < MIN_MESES_PREVISAO || meses.every((q) => q === 0)) {
    return { suficiente: false, motivo: `São necessários ao menos ${MIN_MESES_PREVISAO} meses de histórico com movimentação.` };
  }
  const fator = horizonteDias / 30;
  const m = media(meses);
  const dp = desvioPadrao(meses) || 0;
  const previsto = m * fator;
  const margem = Z_95 * dp * Math.sqrt(fator);
  return {
    suficiente: true,
    horizonteDias,
    previsto: arred(previsto, 1),
    faixaMin: arred(Math.max(0, previsto - margem), 1),
    faixaMax: arred(previsto + margem, 1),
    mesesUsados: meses.length,
    metodo: 'media_movel_6_meses',
  };
}

/**
 * Sazonalidade (RF-V06): índice por mês do ano = média do mês / média geral.
 * serie: [{ mes: 'AAAA-MM', valor }], em ordem. Projeta os próximos `n` meses
 * = média dos últimos 12 meses x índice do mês, com faixa de 95%.
 */
function sazonalidade(serie, n = 3) {
  if (serie.length < MIN_MESES_SAZONALIDADE) {
    return { suficiente: false, motivo: `São necessários ao menos ${MIN_MESES_SAZONALIDADE} meses de histórico.`, indices: [], projecao: [] };
  }
  const geral = media(serie.map((s) => s.valor));
  const porMes = {};
  for (const s of serie) {
    const m = Number(s.mes.slice(5, 7));
    (porMes[m] ||= []).push(s.valor);
  }
  const indices = Object.keys(porMes).map(Number).sort((a, b) => a - b)
    .map((m) => ({ mes: m, indice: arred(media(porMes[m]) / geral, 3) }));
  const indice = Object.fromEntries(indices.map((i) => [i.mes, i.indice]));

  const ultimos12 = serie.slice(-12);
  const base = media(ultimos12.map((s) => s.valor / (indice[Number(s.mes.slice(5, 7))] || 1)));
  const residuos = ultimos12.map((s) => s.valor / (indice[Number(s.mes.slice(5, 7))] || 1));
  const margemBase = Z_95 * (desvioPadrao(residuos) || 0);

  const [a, m] = serie[serie.length - 1].mes.split('-').map(Number);
  const projecao = [];
  for (let k = 1; k <= n; k++) {
    const d = new Date(Date.UTC(a, m - 1 + k, 1));
    const mes = d.getUTCMonth() + 1;
    const idx = indice[mes] || 1;
    projecao.push({
      mes: `${d.getUTCFullYear()}-${String(mes).padStart(2, '0')}`,
      previsto: arred(base * idx),
      faixaMin: arred(Math.max(0, (base - margemBase) * idx)),
      faixaMax: arred((base + margemBase) * idx),
    });
  }
  return { suficiente: true, indices, projecao, mesesUsados: serie.length };
}

module.exports = {
  arred, ticketMedio, variacaoPercentual, participacao,
  ritmoEsperado, projecaoFechamento, avaliarMeta,
  giroEstoque, coberturaDias, saldoNoInicio, historicoGiro, capitalImobilizado, simularReducao,
  media, desvioPadrao, previsaoDemanda, sazonalidade,
  MIN_MESES_PREVISAO, MIN_MESES_SAZONALIDADE,
};
