// =====================================================================
// Alertas (RF-IA06). Os detectores ficam em detectores.js (funções puras,
// testadas); aqui gerar() busca os números na camada analítica e grava em
// `alertas`, e listar() filtra pelos módulos que o perfil pode ver.
// =====================================================================
const db = require('../config/db');
const I = require('./indicadores');
const D = require('../utils/datas');
const { permissoes } = require('../config/permissoes');
const {
  detectarMetas, detectarEstoqueMinimo, detectarQuedaReceita, detectarBaixaRotatividade,
} = require('./detectores');

const VALIDADE_MIN = 15; // regenera no máximo a cada 15 minutos
const ORDEM_SEV = { alta: 0, media: 1, baixa: 2 };

// ------------------------- Geração e consulta -------------------------
async function gerar(hoje = D.hojeISO()) {
  const ultimaCarga = (await I.atualizacao('vendas')).atualizadoEm || D.somarDias(hoje, -1);
  const atual = { inicio: D.somarDias(ultimaCarga, -6), fim: ultimaCarga };
  const anterior = { inicio: D.somarDias(ultimaCarga, -13), fim: D.somarDias(ultimaCarga, -7) };
  const base = { inicio: D.inicioDoMes(hoje), fim: hoje };

  const vendasQ = require('./consultas/vendas');
  const [metas, niveis, baixa, rA, rP] = await Promise.all([
    I.atingimentoMetas(base, hoje),
    I.niveisEstoque(base),
    I.baixaRotatividade(base),
    vendasQ.totais(atual.inicio, atual.fim, {}),
    vendasQ.totais(anterior.inicio, anterior.fim, {}),
  ]);
  const alertas = [
    ...detectarMetas(metas.dados.itens),
    ...detectarQuedaReceita(rA.receita, rP.receita, atual),
    ...detectarEstoqueMinimo(niveis.dados.itens, hoje),
    ...detectarBaixaRotatividade(baixa.dados),
  ];

  await db.consultar('UPDATE alertas SET ativo = false WHERE ativo');
  for (const a of alertas) {
    await db.consultar(
      `INSERT INTO alertas (indicador, motivo, severidade, periodo_ini, periodo_fim, evidencia, acao_sugerida, modulo)
       VALUES ($1, $2, $3, $4::date, $5::date, $6::jsonb, $7, $8)`,
      [a.indicador, a.motivo, a.severidade, a.periodo.inicio, a.periodo.fim, JSON.stringify(a.evidencia), a.acaoSugerida, a.modulo]);
  }
  return alertas.length;
}

async function atualizarSeNecessario() {
  const [r] = await db.consultar(
    `SELECT COUNT(*)::int AS recentes FROM alertas WHERE criado_em > now() - make_interval(mins => $1::int)`, [VALIDADE_MIN]);
  const [t] = await db.consultar('SELECT COUNT(*)::int AS total FROM alertas', []);
  if (r.recentes === 0 || t.total === 0) await gerar();
}

/** Alertas ativos dos módulos que o perfil pode ver, do mais grave ao menos grave. */
async function listar(perfil) {
  await atualizarSeNecessario();
  const modulos = permissoes(perfil).modulos;
  const linhas = await db.consultar(
    `SELECT id, indicador, motivo, severidade, to_char(periodo_ini, 'YYYY-MM-DD') AS inicio,
            to_char(periodo_fim, 'YYYY-MM-DD') AS fim, evidencia, acao_sugerida, modulo,
            to_char(criado_em AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD"T"HH24:MI:SS') AS criado_em
       FROM alertas WHERE ativo AND modulo = ANY($1::text[])`, [modulos]);
  return linhas.sort((a, b) => ORDEM_SEV[a.severidade] - ORDEM_SEV[b.severidade]);
}

module.exports = { gerar, atualizarSeNecessario, listar };
