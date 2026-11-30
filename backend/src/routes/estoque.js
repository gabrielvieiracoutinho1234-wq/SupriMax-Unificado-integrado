// Rotas do módulo Estoque: RF-E01 a RF-E05.
const express = require('express');
const { exigirModulo } = require('../middleware/rbac');
const { lerFiltros } = require('../utils/filtros');
const { rota, responder, inteiroNaFaixa } = require('../utils/resposta');
const env = require('../config/env');
const I = require('../services/indicadores');

const router = express.Router();
router.use(exigirModulo('estoque'));

// RF-E01 Níveis com sinalização de mínimo/máximo
router.get('/niveis', rota(async (req, res) => {
  const f = lerFiltros(req.query);
  await responder(res, await I.niveisEstoque(f), f, 'estoque');
}));

// RF-E02 Baixa rotatividade (?dias=90, regra configurável)
router.get('/baixa-rotatividade', rota(async (req, res) => {
  const f = lerFiltros(req.query);
  const dias = inteiroNaFaixa(req.query.dias, { min: 1, max: 730, padrao: env.BAIXA_ROTATIVIDADE_DIAS, nome: 'dias' });
  await responder(res, await I.baixaRotatividade(f, { dias }), f, 'estoque');
}));

// RF-E03 Previsão de demanda (?horizonte=30|60|90)
router.get('/previsao', rota(async (req, res) => {
  const f = lerFiltros(req.query);
  const horizonte = inteiroNaFaixa(req.query.horizonte, { min: 30, max: 90, padrao: 30, nome: 'horizonte', permitidos: [30, 60, 90] });
  await responder(res, await I.previsaoDemanda(f, { horizonte }), f, 'estoque');
}));

// RF-E04 Giro e cobertura
router.get('/giro', rota(async (req, res) => {
  const f = lerFiltros(req.query);
  await responder(res, await I.giroEstoque(f), f, 'estoque');
}));

// RF-E05 Capital imobilizado e simulação (?reducao=10)
router.get('/capital-imobilizado', rota(async (req, res) => {
  const f = lerFiltros(req.query);
  const reducao = inteiroNaFaixa(req.query.reducao, { min: 0, max: 100, padrao: 10, nome: 'reducao' });
  await responder(res, await I.capitalImobilizado(f, { reducao }), f, 'estoque');
}));

module.exports = router;
