// Rotas do módulo Vendas: RF-V01 a RF-V06.
const express = require('express');
const { exigirModulo } = require('../middleware/rbac');
const { lerFiltros } = require('../utils/filtros');
const { rota, responder, limiteLinhas, inteiroNaFaixa } = require('../utils/resposta');
const { requisicaoInvalida } = require('../utils/erros');
const I = require('../services/indicadores');

const router = express.Router();
router.use(exigirModulo('vendas'));

// RF-V01 Receita do período, acumulados e variação
router.get('/receita', rota(async (req, res) => {
  const f = lerFiltros(req.query);
  await responder(res, await I.receita(f), f, 'vendas');
}));

// RF-V02 Propostas por status
router.get('/propostas', rota(async (req, res) => {
  const f = lerFiltros(req.query);
  await responder(res, await I.propostas(f), f, 'vendas');
}));

// RF-V03 Atual x anterior x mesmo período do ano anterior
router.get('/comparacao', rota(async (req, res) => {
  const f = lerFiltros(req.query);
  await responder(res, await I.comparacao(f), f, 'vendas');
}));

// RF-V04 Ranking de produtos (?ordem=receita|volume&limite=10)
router.get('/ranking-produtos', rota(async (req, res) => {
  const f = lerFiltros(req.query);
  const ordem = req.query.ordem || 'receita';
  if (!['receita', 'volume'].includes(ordem)) throw requisicaoInvalida('ordem inválida.', ['Use receita ou volume.']);
  await responder(res, await I.rankingProdutos(f, { limite: limiteLinhas(req.query.limite), ordem }), f, 'vendas');
}));

// RF-V05 Ranking de clientes
router.get('/ranking-clientes', rota(async (req, res) => {
  const f = lerFiltros(req.query);
  await responder(res, await I.rankingClientes(f, { limite: limiteLinhas(req.query.limite) }), f, 'vendas');
}));

// RF-V06 Sazonalidade e projeção (?meses=3)
router.get('/sazonalidade', rota(async (req, res) => {
  const f = lerFiltros(req.query);
  const meses = inteiroNaFaixa(req.query.meses, { min: 1, max: 12, padrao: 3, nome: 'meses' });
  await responder(res, await I.sazonalidade(f, { meses }), f, 'vendas');
}));

module.exports = router;
