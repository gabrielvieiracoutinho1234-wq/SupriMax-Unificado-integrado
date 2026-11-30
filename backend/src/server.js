
const env = require('./config/env');
const logger = require('./config/logger');
const app = require('./app');
const agendador = require('./services/agendador');
const db = require('./config/db');
const inicializarBanco = require('./config/inicializarBanco');

async function iniciar() {
  await inicializarBanco();

  const servidor = app.listen(env.PORTA, '0.0.0.0', () => {
    logger.info(
      `API iniciada na porta ${env.PORTA} (auth: ${env.AUTH_MODO}, IA: ${env.IA_PROVEDOR})`
    );
  });

  const timer = agendador.iniciar();

  let encerrando = false;

  async function desligar(sinal) {
    if (encerrando) return;
    encerrando = true;

    logger.info({ sinal }, 'Encerrando servidor...');

    clearTimeout(timer.inicio);
    clearInterval(timer.intervalo);

    servidor.close(async (erro) => {
      if (erro) {
        logger.error({ err: erro }, 'Erro ao encerrar servidor.');
        process.exitCode = 1;
      }

      try {
        await db.encerrar();
      } catch (erroBanco) {
        logger.error(
          { err: erroBanco },
          'Erro ao encerrar conexões do banco.'
        );
        process.exitCode = 1;
      }

      process.exit();
    });
  }

  process.on('SIGINT', () => desligar('SIGINT'));
  process.on('SIGTERM', () => desligar('SIGTERM'));
}

iniciar().catch((erro) => {
  logger.error({ err: erro }, 'Falha ao inicializar o banco de dados.');
  process.exit(1);
});
