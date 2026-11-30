// Logs estruturados (JSON) com pino. Campos sensíveis são mascarados.
const pino = require('pino');
const env = require('./env');

module.exports = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : 'info',
  redact: ['req.headers.authorization', 'IA_CHAVE_API'],
});
