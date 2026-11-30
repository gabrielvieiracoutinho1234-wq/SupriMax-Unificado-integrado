
const fs = require('fs/promises');
const path = require('path');

const db = require('../config/db');
const logger = require('../config/logger');

const { exportar } = require('./relatorios');
const { registrarRelatorio } = require('./auditoria');
const D = require('../utils/datas');

const INTERVALO_MS = 60 * 60 * 1000;
const PRIMEIRA_EXECUCAO_MS = 10_000;

const PASTA = path.join(__dirname, '..', '..', 'saida');

// Identificador exclusivo do bloqueio do agendador no PostgreSQL.
const LOCK_ID = 87439202;

/** Período coberto por cada frequência, terminando ontem. */
function periodoDaFrequencia(freq, hoje = D.hojeISO()) {
  const ontem = D.somarDias(hoje, -1);

  if (freq === 'diaria') {
    return { inicio: ontem, fim: ontem };
  }

  if (freq === 'semanal') {
    return {
      inicio: D.somarDias(ontem, -6),
      fim: ontem,
    };
  }

  if (freq === 'mensal') {
    const inicio = D.somarMeses(D.inicioDoMes(hoje), -1);

    return {
      inicio,
      fim: D.fimDoMes(inicio),
    };
  }

  throw new Error(`Frequência inválida: ${freq}`);
}

async function executarRelatorio(cliente, agendamento) {
  const filtros = {
    ...agendamento.filtros,
    ...periodoDaFrequencia(agendamento.frequencia),
  };

  let status = 'falhou';

  try {
    const arquivo = await exportar({
      visao: agendamento.visao,
      formato: agendamento.formato,
      filtros,
      usuario: agendamento.usuario,
      perfil: agendamento.perfil,
    });

    await fs.mkdir(PASTA, { recursive: true });

    // Aceita somente o nome do arquivo, nunca um caminho externo.
    const nomeArquivo = path.basename(arquivo.nomeArquivo);
    const caminho = path.join(PASTA, nomeArquivo);

    await fs.writeFile(caminho, arquivo.buffer);

    status = 'gerado';

    logger.info(
      { agendamento: agendamento.id, arquivo: nomeArquivo },
      'Relatório agendado gerado'
    );
  } catch (erro) {
    logger.error(
      { err: erro, agendamento: agendamento.id },
      'Falha ao gerar relatório agendado'
    );
  }

  await registrarRelatorio({
    usuario: agendamento.usuario,
    visao: agendamento.visao,
    formato: agendamento.formato,
    parametros: {
      agendamento: agendamento.id,
      ...filtros,
    },
    origem: 'agendado',
    status,
  });

  await cliente.query(
    `UPDATE relatorios_agendados
     SET ultima_execucao = NOW()
     WHERE id = $1`,
    [agendamento.id]
  );

  return status;
}

async function executarPendentes() {
  return db.transacao(async (cliente) => {
    // Impede execução simultânea em outras instâncias do servidor.
    const bloqueio = await cliente.query(
      'SELECT pg_try_advisory_xact_lock($1) AS adquirido',
      [LOCK_ID]
    );

    if (!bloqueio.rows[0].adquirido) {
      logger.info('Outra instância já está executando os relatórios.');
      return 0;
    }

    const resultado = await cliente.query(
      `SELECT
         id,
         usuario,
         perfil,
         visao,
         formato,
         frequencia,
         filtros
       FROM relatorios_agendados
       WHERE ativo = TRUE
         AND (
           ultima_execucao IS NULL
           OR ultima_execucao <
             NOW() - CASE frequencia
               WHEN 'diaria' THEN INTERVAL '1 day'
               WHEN 'semanal' THEN INTERVAL '7 days'
               ELSE INTERVAL '1 month'
             END
         )
       ORDER BY id`
    );

    let processados = 0;

    for (const agendamento of resultado.rows) {
      try {
        await executarRelatorio(cliente, agendamento);
        processados++;
      } catch (erro) {
        logger.error(
          { err: erro, agendamento: agendamento.id },
          'Erro ao processar agendamento'
        );
      }
    }

    return processados;
  });
}

function iniciar() {
  let executando = false;

  const ciclo = async () => {
    if (executando) return;

    executando = true;

    try {
      await executarPendentes();
    } catch (erro) {
      logger.error({ err: erro }, 'Falha no agendador');
    } finally {
      executando = false;
    }
  };

  const inicio = setTimeout(ciclo, PRIMEIRA_EXECUCAO_MS);
  const intervalo = setInterval(ciclo, INTERVALO_MS);

  return {
    inicio,
    intervalo,
  };
}

module.exports = {
  iniciar,
  executarPendentes,
  periodoDaFrequencia,
};
