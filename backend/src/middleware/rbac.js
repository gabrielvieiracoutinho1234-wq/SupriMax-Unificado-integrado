// Autorização por perfil (RBAC) usando a matriz de config/permissoes.js.
const { podeVer, podeAcao, podeConfigurar } = require('../config/permissoes');
const { acessoNegado } = require('../utils/erros');

/** Exige que o perfil possa ver o módulo (vendas | estoque | metas). */
const exigirModulo = (modulo) => (req, _res, next) =>
  podeVer(req.usuario.perfil, modulo) ? next() : next(acessoNegado(`Seu perfil não tem acesso ao módulo ${modulo}.`));

/** Exige uma ação da matriz (exportar | ia). */
const exigirAcao = (acao) => (req, _res, next) =>
  podeAcao(req.usuario.perfil, acao) ? next() : next(acessoNegado());

/** Exige permissão de configuração (metas | estoque). */
const exigirConfigurar = (item) => (req, _res, next) =>
  podeConfigurar(req.usuario.perfil, item) ? next() : next(acessoNegado(`Seu perfil não pode configurar ${item}.`));

module.exports = { exigirModulo, exigirAcao, exigirConfigurar };
