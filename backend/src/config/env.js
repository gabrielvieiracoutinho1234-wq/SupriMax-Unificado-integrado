
// Lê variáveis de ambiente.
const num = (v, padrao) =>
  v === undefined || v === '' ? padrao : Number(v);

const NODE_ENV = process.env.NODE_ENV || 'development';

const env = {
  NODE_ENV,
  PORTA: num(process.env.PORT || process.env.PORTA, 3001),
  CORS_ORIGEM:
    process.env.CORS_ORIGEM || 'http://localhost:5173',

  DATABASE_URL: process.env.DATABASE_URL,
  DATABASE_URL_LEITURA:
    process.env.DATABASE_URL_LEITURA || process.env.DATABASE_URL,

  CONSULTA_TIMEOUT_MS: num(process.env.CONSULTA_TIMEOUT_MS, 5000),
  CONSULTA_LIMITE_LINHAS: num(process.env.CONSULTA_LIMITE_LINHAS, 50),

  AUTH_MODO:
    process.env.AUTH_MODO ||
    (NODE_ENV === 'production' ? 'local' : 'dev'),

  // Segredo exclusivo dos tokens de autenticação em produção.
  JWT_SEGREDO_APP: process.env.JWT_SEGREDO_APP,

  // Segredo usado somente no ambiente de desenvolvimento.
  JWT_SEGREDO_DEV: process.env.JWT_SEGREDO_DEV,

  OIDC_EMISSOR: process.env.OIDC_EMISSOR,
  OIDC_AUDIENCIA: process.env.OIDC_AUDIENCIA,
  OIDC_CHAVE_PUBLICA_PEM:
    (process.env.OIDC_CHAVE_PUBLICA_PEM || '').replace(/\\n/g, '\n'),
  OIDC_CLAIM_PERFIL: process.env.OIDC_CLAIM_PERFIL || 'perfil',

  IA_PROVEDOR: process.env.IA_PROVEDOR || 'regras',
  IA_MODELO: process.env.IA_MODELO,
  IA_CHAVE_API: process.env.IA_CHAVE_API,
  IA_URL_BASE: process.env.IA_URL_BASE,
  IA_TIMEOUT_MS: num(process.env.IA_TIMEOUT_MS, 20000),
  IA_ANONIMIZAR_CLIENTES:
    (process.env.IA_ANONIMIZAR_CLIENTES || 'true') === 'true',

  LIMITE_DESATUALIZADO_HORAS:
    num(process.env.LIMITE_DESATUALIZADO_HORAS, 26),
  BAIXA_ROTATIVIDADE_DIAS:
    num(process.env.BAIXA_ROTATIVIDADE_DIAS, 90),
};

const modosPermitidos = ['dev', 'local', 'oidc'];

if (!modosPermitidos.includes(env.AUTH_MODO)) {
  throw new Error('AUTH_MODO inválido.');
}

if (NODE_ENV === 'production') {
  if (env.AUTH_MODO === 'dev') {
    throw new Error('AUTH_MODO=dev não é permitido em produção.');
  }

  if (env.AUTH_MODO === 'local' &&
      (!env.JWT_SEGREDO_APP || env.JWT_SEGREDO_APP.length < 32)) {
    throw new Error(
      'Configure JWT_SEGREDO_APP com pelo menos 32 caracteres.'
    );
  }

  if (env.AUTH_MODO === 'oidc' &&
      (!env.OIDC_EMISSOR ||
       !env.OIDC_AUDIENCIA ||
       !env.OIDC_CHAVE_PUBLICA_PEM)) {
    throw new Error('Configuração OIDC incompleta.');
  }
}

module.exports = env;
