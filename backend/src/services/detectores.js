// Detectores de desvio (RF-IA06). Funções puras: recebem números da camada
// analítica e devolvem alertas com motivo, indicador, período, severidade e evidência.
const M = require('./metricas');
const F = require('../utils/formato');
const D = require('../utils/datas');

function detectarMetas(itens) {
  return itens.filter((i) => i.status === 'abaixo_do_ritmo').map((i) => ({
    modulo: 'metas',
    indicador: 'Atingimento de meta',
    severidade: i.severidade,
    periodo: { inicio: i.inicio, fim: i.dadosAte },
    motivo: `${i.escopo === 'geral' ? 'Meta geral' : `Meta por ${i.escopo} #${i.escopo_id}`} abaixo do ritmo: realizado ${F.moeda(i.realizado)} contra ${F.moeda(i.ritmoEsperado)} esperados até ${F.data(i.dadosAte)}. Projeção de fechamento em ${F.pct(i.percentualProjetado, false)} da meta.`,
    evidencia: { meta: i.meta, realizado: i.realizado, ritmoEsperado: i.ritmoEsperado, projecaoFechamento: i.projecaoFechamento },
    acaoSugerida: 'Recomendação: revisar propostas em negociação e clientes com queda no período.',
  }));
}

function detectarEstoqueMinimo(itens, hoje) {
  return itens.filter((i) => i.status === 'abaixo_minimo').map((i) => ({
    modulo: 'estoque',
    indicador: 'Estoque abaixo do mínimo',
    severidade: i.saldo <= i.minimo * 0.25 ? 'alta' : 'media',
    periodo: { inicio: hoje, fim: hoje },
    motivo: `${i.produto} em ${i.unidade}: saldo ${F.numero(i.saldo)} abaixo do mínimo de ${F.numero(i.minimo)}.`,
    evidencia: { produto_id: i.produto_id, unidade_id: i.unidade_id, saldo: i.saldo, minimo: i.minimo },
    acaoSugerida: 'Recomendação: avaliar pedido de reposição.',
  }));
}

function detectarQuedaReceita(atual, anterior, periodoAtual) {
  const v = M.variacaoPercentual(atual, anterior);
  if (v === null || v > -20) return [];
  return [{
    modulo: 'vendas',
    indicador: 'Receita',
    severidade: v <= -35 ? 'alta' : 'media',
    periodo: periodoAtual,
    motivo: `Receita dos últimos 7 dias (${F.moeda(atual)}) ${F.pct(v)} em relação aos 7 dias anteriores (${F.moeda(anterior)}).`,
    evidencia: { atual, anterior, variacaoPercentual: M.arred(v, 1) },
    acaoSugerida: 'Recomendação: verificar clientes e produtos com maior queda.',
  }];
}

function detectarBaixaRotatividade(d) {
  if (!d.itens.length) return [];
  return [{
    modulo: 'estoque',
    indicador: 'Baixa rotatividade',
    severidade: 'baixa',
    periodo: { inicio: D.somarDias(d.dataReferencia, -d.regraDias), fim: d.dataReferencia },
    motivo: `${F.numero(d.itens.length)} itens sem saída há mais de ${F.numero(d.regraDias)} dias, com ${F.moeda(d.valorParadoTotal)} parados.`,
    evidencia: { itens: d.itens.length, valorParadoTotal: d.valorParadoTotal },
    acaoSugerida: 'Recomendação: avaliar promoção, transferência entre unidades ou redução de compras.',
  }];
}

module.exports = { detectarMetas, detectarEstoqueMinimo, detectarQuedaReceita, detectarBaixaRotatividade };
