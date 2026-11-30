// Lê variáveis de ambiente com valores padrão seguros para desenvolvimento.
const num = (v, padrao) => (v === undefined || v === '' ? padrao : Number(v));

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORTA: num(process.env.PORTA, 3001),
  CORS_ORIGEM: process.env.CORS_ORIGEM || 'http://localhost:5173',

  DATABASE_URL: process.env.DATABASE_URL,
  DATABASE_URL_LEITURA: process.env.DATABASE_URL_LEITURA || process.env.DATABASE_URL,
  CONSULTA_TIMEOUT_MS: num(process.env.CONSULTA_TIMEOUT_MS, 5000),
  CONSULTA_LIMITE_LINHAS: num(process.env.CONSULTA_LIMITE_LINHAS, 50),

  AUTH_MODO: process.env.AUTH_MODO || 'dev',
  JWT_SEGREDO_DEV: process.env.JWT_SEGREDO_DEV || 'segredo-dev',
  OIDC_EMISSOR: process.env.OIDC_EMISSOR,
  OIDC_AUDIENCIA: process.env.OIDC_AUDIENCIA,
  OIDC_CHAVE_PUBLICA_PEM: (process.env.OIDC_CHAVE_PUBLICA_PEM || '').replace(/\\n/g, '\n'),
  OIDC_CLAIM_PERFIL: process.env.OIDC_CLAIM_PERFIL || 'perfil',

  IA_PROVEDOR: process.env.IA_PROVEDOR || 'regras',
  IA_MODELO: process.env.IA_MODELO,
  IA_CHAVE_API: process.env.IA_CHAVE_API,
  IA_URL_BASE: process.env.IA_URL_BASE,
  IA_TIMEOUT_MS: num(process.env.IA_TIMEOUT_MS, 20000),
  IA_ANONIMIZAR_CLIENTES: (process.env.IA_ANONIMIZAR_CLIENTES || 'true') === 'true',

  LIMITE_DESATUALIZADO_HORAS: num(process.env.LIMITE_DESATUALIZADO_HORAS, 26),
  BAIXA_ROTATIVIDADE_DIAS: num(process.env.BAIXA_ROTATIVIDADE_DIAS, 90),
};

if (env.NODE_ENV === 'production' && env.AUTH_MODO === 'dev') {
  throw new Error('AUTH_MODO=dev não é permitido em produção. Configure AUTH_MODO=oidc.');
}

module.exports = env;
