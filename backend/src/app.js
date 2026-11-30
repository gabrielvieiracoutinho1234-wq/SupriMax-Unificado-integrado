// Monta a aplicação Express (separado do server.js para os testes com supertest).
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const env = require('./config/env');
const logger = require('./config/logger');
const { autenticar } = require('./middleware/auth');
const { ErroApi } = require('./utils/erros');

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGEM, exposedHeaders: ['Content-Disposition'] }));
app.use(express.json({ limit: '50kb' }));

app.get('/api/saude', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', require('./routes/auth'));

// Tudo abaixo exige usuário autenticado
app.use('/api', autenticar);
app.use('/api/dimensoes', require('./routes/dimensoes'));
app.use('/api/vendas', require('./routes/vendas'));
app.use('/api/estoque', require('./routes/estoque'));
app.use('/api/solicitacoes', require('./routes/solicitacoes'));
app.use('/api/metas', require('./routes/metas'));
app.use('/api/ia', require('./routes/ia'));
app.use('/api/alertas', require('./routes/alertas'));
app.use('/api/relatorios', require('./routes/relatorios'));

app.use('/api', (_req, _res, next) => next(new ErroApi(404, 'nao_encontrado', 'Rota não encontrada.')));

// Tratamento central de erros: nunca devolve stack trace ao cliente
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  if (err instanceof ErroApi) {
    return res.status(err.status).json({ erro: { codigo: err.codigo, mensagem: err.message, detalhes: err.detalhes } });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: { codigo: 'requisicao_invalida', mensagem: 'JSON inválido.' } });
  }
  if (err.code === '57014') { // statement_timeout do PostgreSQL
    return res.status(504).json({ erro: { codigo: 'tempo_esgotado', mensagem: 'A consulta demorou demais. Reduza o período ou os filtros.' } });
  }
  logger.error({ err, url: req.originalUrl }, 'Erro não tratado');
  return res.status(500).json({ erro: { codigo: 'erro_interno', mensagem: 'Erro ao processar a consulta. Tente novamente.' } });
});

module.exports = app;
