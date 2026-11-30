// Resumo diário ou semanal (RF-IA05 / RF-R06): KPIs, variações e pontos de
// atenção, somente dos módulos que o perfil pode ver. Gravado em insights_ia.
const db = require('../../config/db');
const I = require('../indicadores');
const M = require('../metricas');
const F = require('../../utils/formato');
const D = require('../../utils/datas');
const alertas = require('../alertas');
const { podeVer } = require('../../config/permissoes');

async function gerarResumo(tipo, perfil, hoje = D.hojeISO()) {
  const dias = tipo === 'semanal' ? 7 : 1;
  const ultima = (await I.atualizacao('vendas')).atualizadoEm || D.somarDias(hoje, -1);
  const periodo = { inicio: D.somarDias(ultima, -(dias - 1)), fim: ultima };
  const anterior = { inicio: D.somarDias(periodo.inicio, -dias), fim: D.somarDias(periodo.inicio, -1) };

  const kpis = [];
  const frases = [];

  if (podeVer(perfil, 'vendas')) {
    const vendasQ = require('../consultas/vendas');
    const [a, p] = await Promise.all([vendasQ.totais(periodo.inicio, periodo.fim, {}), vendasQ.totais(anterior.inicio, anterior.fim, {})]);
    const varr = M.arred(M.variacaoPercentual(a.receita, p.receita), 1);
    const ticket = M.arred(M.ticketMedio(a.receita, a.vendas));
    kpis.push(
      { indicador: 'Receita', valor: a.receita, unidade: 'R$', variacao: varr, comparadoCom: anterior },
      { indicador: 'Vendas', valor: a.vendas, unidade: 'un', variacao: M.arred(M.variacaoPercentual(a.vendas, p.vendas), 1), comparadoCom: anterior },
      { indicador: 'Ticket médio', valor: ticket, unidade: 'R$', variacao: M.arred(M.variacaoPercentual(ticket, M.ticketMedio(p.receita, p.vendas)), 1), comparadoCom: anterior },
    );
    frases.push(`Receita de ${F.moeda(a.receita)} em ${F.periodo(periodo)} (${F.pct(varr)} sobre ${F.periodo(anterior)}), ${F.numero(a.vendas)} vendas e ticket médio de ${F.moeda(ticket)}.`);
  }
  if (podeVer(perfil, 'metas')) {
    const at = await I.atingimentoMetas({ inicio: D.inicioDoMes(hoje), fim: hoje }, hoje);
    const g = at.dados.itens.find((i) => i.escopo === 'geral');
    if (g) {
      kpis.push({ indicador: 'Meta do mês', valor: g.percentualAtingido, unidade: '%', projecao: g.percentualProjetado, status: g.status });
      frases.push(`Meta do mês em ${F.pct(g.percentualAtingido, false)}, com projeção de fechamento em ${F.pct(g.percentualProjetado, false)}.`);
    }
  }
  if (podeVer(perfil, 'estoque')) {
    const n = await I.niveisEstoque({ inicio: hoje, fim: hoje });
    kpis.push({ indicador: 'Itens abaixo do mínimo', valor: n.dados.abaixoMinimo, unidade: 'itens' });
    frases.push(`${F.numero(n.dados.abaixoMinimo)} posições de estoque abaixo do mínimo.`);
  }

  const pontos = (await alertas.listar(perfil)).slice(0, 3)
    .map((a) => ({ severidade: a.severidade, indicador: a.indicador, motivo: a.motivo }));

  const resumo = {
    tipo, periodo, comparadoCom: anterior, kpis, pontosDeAtencao: pontos,
    texto: frases.join(' ') + (pontos.length ? ` Pontos de atenção: ${pontos.map((p) => p.motivo).join(' ')}` : ''),
    observacao: 'Dados observados. Nenhum número deste resumo é estimado pela IA.',
  };

  await db.consultar(
    `INSERT INTO insights_ia (tipo, periodo_ini, periodo_fim, conteudo) VALUES ($1, $2::date, $3::date, $4::jsonb)`,
    [`resumo_${tipo === 'semanal' ? 'semanal' : 'diario'}`, periodo.inicio, periodo.fim, JSON.stringify(resumo)]);
  return resumo;
}

module.exports = { gerarResumo };
