// Sobe o servidor Express e o agendador de relatórios.
const env = require('./config/env');
const logger = require('./config/logger');
const app = require('./app');
const agendador = require('./services/agendador');
const db = require('./config/db');

const servidor = app.listen(env.PORTA, () => {
  logger.info(`API do Painel Gerencial em http://localhost:${env.PORTA} (auth: ${env.AUTH_MODO}, IA: ${env.IA_PROVEDOR})`);
});
const timer = agendador.iniciar();

async function desligar() {
  clearInterval(timer);
  servidor.close(async () => {
    await db.encerrar();
    process.exit(0);
  });
}
process.on('SIGINT', desligar);
process.on('SIGTERM', desligar);
