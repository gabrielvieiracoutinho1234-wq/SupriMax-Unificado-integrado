// Etapa 8 - Auditoria das perguntas à IA e das exportações.
// Falha ao auditar não derruba a resposta ao usuário, mas é registrada no log.
const db = require('../config/db');
const logger = require('../config/logger');

async function registrarIA(r) {
  try {
    await db.consultar(
      `INSERT INTO auditoria_ia (usuario, perfil, pergunta, intencao, fonte, status, duracao_ms, provedor, tokens_entrada, tokens_saida)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7::int, $8, $9::int, $10::int)`,
      [r.usuario, r.perfil, r.pergunta, r.intencao ? JSON.stringify(r.intencao) : null, r.fonte || null, r.status,
        r.duracaoMs, r.provedor || null, r.tokensEntrada ?? null, r.tokensSaida ?? null]);
  } catch (e) {
    logger.error({ err: e, auditoria: r }, 'Falha ao gravar auditoria_ia');
  }
}

async function registrarRelatorio(r) {
  try {
    const [linha] = await db.consultar(
      `INSERT INTO historico_relatorios (usuario, visao, formato, parametros, origem, status)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6) RETURNING id`,
      [r.usuario, r.visao, r.formato, JSON.stringify(r.parametros), r.origem, r.status]);
    return linha.id;
  } catch (e) {
    logger.error({ err: e, relatorio: r }, 'Falha ao gravar historico_relatorios');
    return null;
  }
}

module.exports = { registrarIA, registrarRelatorio };
