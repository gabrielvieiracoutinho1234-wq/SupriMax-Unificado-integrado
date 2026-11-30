// Autenticação (PDF 3.3). Valida o token Bearer e coloca req.usuario = { id, nome, perfil }.
//  - AUTH_MODO=oidc: token emitido pelo provedor corporativo (SSO). Valida
//    assinatura RS256 com a chave pública, emissor e audiência.
//  - AUTH_MODO=dev:  token HS256 emitido por POST /api/auth/dev-login.
//    [PREMISSA] Só para desenvolvimento e apresentação; bloqueado em produção (config/env.js).
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { PERFIS } = require('../config/permissoes');
const { naoAutenticado, acessoNegado } = require('../utils/erros');

function verificarToken(token) {
  if (env.AUTH_MODO === 'oidc') {
    return jwt.verify(token, env.OIDC_CHAVE_PUBLICA_PEM, {
      algorithms: ['RS256'],
      issuer: env.OIDC_EMISSOR,
      audience: env.OIDC_AUDIENCIA,
    });
  }
  return jwt.verify(token, env.JWT_SEGREDO_DEV, { algorithms: ['HS256'] });
}

function autenticar(req, _res, next) {
  const cabecalho = req.headers.authorization || '';
  const [tipo, token] = cabecalho.split(' ');
  if (tipo !== 'Bearer' || !token) return next(naoAutenticado('Token não informado.'));
  let claims;
  try {
    claims = verificarToken(token);
  } catch {
    return next(naoAutenticado());
  }
  const perfil = claims[env.OIDC_CLAIM_PERFIL];
  if (!PERFIS.includes(perfil)) return next(acessoNegado('Usuário sem perfil de acesso ao Painel.'));
  req.usuario = { id: claims.sub, nome: claims.name || claims.sub, perfil };
  return next();
}

/** Emite token de desenvolvimento. */
function emitirTokenDev(usuario, perfil) {
  return jwt.sign({ sub: usuario, name: usuario, [env.OIDC_CLAIM_PERFIL]: perfil }, env.JWT_SEGREDO_DEV, {
    algorithm: 'HS256',
    expiresIn: '8h',
  });
}

module.exports = { autenticar, emitirTokenDev };
