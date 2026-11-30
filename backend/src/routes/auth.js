// Rotas de sessão.
//  - POST /api/auth/dev-login: SÓ em AUTH_MODO=dev (desenvolvimento/apresentação).
//    Em produção o frontend redireciona para o SSO corporativo (OIDC).
//  - GET  /api/auth/eu: dados do usuário logado e suas permissões (o frontend
//    usa isso para esconder módulos sem acesso).
const express = require('express');
const env = require('../config/env');
const { autenticar, emitirTokenDev } = require('../middleware/auth');
const { PERFIS, MATRIZ, permissoes } = require('../config/permissoes');
const { requisicaoInvalida } = require('../utils/erros');

const router = express.Router();

router.get('/config', (_req, res) => {
  res.json({
    modo: env.AUTH_MODO,
    perfis: env.AUTH_MODO === 'dev' ? PERFIS.map((p) => ({ id: p, nome: MATRIZ[p].nome })) : [],
  });
});

if (env.AUTH_MODO === 'dev') {
  router.post('/dev-login', (req, res, next) => {
    const { usuario, perfil } = req.body || {};
    if (typeof usuario !== 'string' || usuario.trim().length < 2 || !PERFIS.includes(perfil)) {
      return next(requisicaoInvalida('Informe usuario e um perfil válido.', [`Perfis: ${PERFIS.join(', ')}`]));
    }
    return res.json({ token: emitirTokenDev(usuario.trim(), perfil) });
  });
}

router.get('/eu', autenticar, (req, res) => {
  res.json({ dados: { ...req.usuario, permissoes: permissoes(req.usuario.perfil) } });
});

module.exports = router;
