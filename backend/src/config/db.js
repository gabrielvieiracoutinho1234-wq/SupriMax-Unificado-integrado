// Pools de conexão PostgreSQL.
// Regra: toda consulta usa parâmetros ($1, $2...), nunca concatenação de valores.
const { Pool } = require('pg');
const env = require('./env');

const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 10,
  statement_timeout: env.CONSULTA_TIMEOUT_MS,
});

// Pool separado, com usuário somente leitura, para as consultas da IA.
const poolLeitura = new Pool({
  connectionString: env.DATABASE_URL_LEITURA,
  max: 5,
  statement_timeout: env.CONSULTA_TIMEOUT_MS,
});

/** Consulta comum (telas e rotas). Retorna as linhas. */
async function consultar(sql, params = []) {
  const r = await pool.query(sql, params);
  return r.rows;
}
async function transacao(fn) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await fn(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (erro) {
    await cliente.query('ROLLBACK');
    throw erro;
  } finally { cliente.release(); }
}

/**
 * Consulta dentro de transação READ ONLY, com timeout.
 * Mesmo que alguém consiga injetar um comando de escrita, o PostgreSQL recusa.
 */
async function consultarSomenteLeitura(sql, params = []) {
  const cliente = await poolLeitura.connect();
  try {
    await cliente.query('BEGIN TRANSACTION READ ONLY');
    await cliente.query(`SET LOCAL statement_timeout = ${Number(env.CONSULTA_TIMEOUT_MS)}`);
    const r = await cliente.query(sql, params);
    await cliente.query('COMMIT');
    return r.rows;
  } catch (e) {
    await cliente.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    cliente.release();
  }
}

async function encerrar() {
  await Promise.all([pool.end(), poolLeitura.end()]);
}

module.exports = { consultar, consultarSomenteLeitura, transacao, encerrar };
