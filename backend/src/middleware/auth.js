
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { PERFIS } = require('../config/permissoes');
const { naoAutenticado, acessoNegado } = require('../utils/erros');

function obterSegredo() {
  if (env.AUTH_MODO === 'local') {
    return env.JWT_SEGREDO_APP;
  }

  if (env.AUTH_MODO === 'dev') {
    return env.JWT_SEGREDO_DEV || 'segredo-dev';
  }

  return null;
}

function verificarToken(token) {
  if (env.AUTH_MODO === 'oidc') {
    return jwt.verify(token, env.OIDC_CHAVE_PUBLICA_PEM, {
      algorithms: ['RS256'],
      issuer: env.OIDC_EMISSOR,
      audience: env.OIDC_AUDIENCIA,
    });
  }

  const segredo = obterSegredo();

  if (!segredo) {
    throw new Error('Segredo de autenticação não configurado.');
  }

  return jwt.verify(token, segredo, {
    algorithms: ['HS256'],
  });
}

function autenticar(req, _res, next) {
  const cabecalho = req.headers.authorization || '';
  const [tipo, token] = cabecalho.split(' ');

  if (tipo !== 'Bearer' || !token) {
    return next(naoAutenticado('Token não informado.'));
  }

  let claims;

  try {
    claims = verificarToken(token);
  } catch {
    return next(naoAutenticado());
  }

  const perfil = claims[env.OIDC_CLAIM_PERFIL];

  if (!PERFIS.includes(perfil)) {
    return next(acessoNegado('Usuário sem perfil de acesso ao Painel.'));
  }

  req.usuario = {
    id: claims.sub,
    nome: claims.name || claims.sub,
    perfil,
  };

  return next();
}

/** Emite token somente para o login de desenvolvimento. */
function emitirTokenDev(usuario, perfil) {
  if (env.AUTH_MODO !== 'dev') {
    throw new Error('Login de desenvolvimento desativado.');
  }

  return jwt.sign(
    {
      sub: usuario,
      name: usuario,
      [env.OIDC_CLAIM_PERFIL]: perfil,
    },
    obterSegredo(),
    {
      algorithm: 'HS256',
      expiresIn: '8h',
    }
  );
}

/** Emite token para usuários cadastrados no sistema. */
function emitirTokenApp(usuario) {
  if (env.AUTH_MODO !== 'local' || !env.JWT_SEGREDO_APP) {
    throw new Error('Autenticação local não configurada.');
  }

  return jwt.sign(
    {
      sub: String(usuario.id),
      name: usuario.nome,
      email: usuario.email,
      [env.OIDC_CLAIM_PERFIL]: usuario.perfil,
    },
    env.JWT_SEGREDO_APP,
    {
      algorithm: 'HS256',
      expiresIn: '8h',
    }
  );
}

module.exports = {
  autenticar,
  emitirTokenDev,
  emitirTokenApp,
};
