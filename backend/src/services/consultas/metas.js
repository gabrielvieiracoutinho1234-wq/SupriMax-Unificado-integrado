// Consultas da tabela metas (tabela nova do Painel).
const db = require('../../config/db');

const COLUNAS = `id, indicador, to_char(inicio, 'YYYY-MM-DD') AS inicio, to_char(fim, 'YYYY-MM-DD') AS fim,
                 escopo, escopo_id, valor::float8 AS valor, responsavel, criado_por`;

/** Metas que se sobrepõem ao período informado. */
async function listar(inicio, fim) {
  return db.consultarSomenteLeitura(
    `SELECT ${COLUNAS} FROM metas
      WHERE inicio <= $2::date AND fim >= $1::date
      ORDER BY inicio DESC, escopo, escopo_id NULLS FIRST`, [inicio, fim]);
}

async function criar(m, usuario) {
  const [r] = await db.consultar(
    `INSERT INTO metas (indicador, inicio, fim, escopo, escopo_id, valor, responsavel, criado_por)
     VALUES ($1, $2::date, $3::date, $4, $5::int, $6::numeric, $7, $8)
     RETURNING ${COLUNAS}`,
    [m.indicador, m.inicio, m.fim, m.escopo, m.escopo_id ?? null, m.valor, m.responsavel, usuario]);
  return r;
}

module.exports = { listar, criar };
