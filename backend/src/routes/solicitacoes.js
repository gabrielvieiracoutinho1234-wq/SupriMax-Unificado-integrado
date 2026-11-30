const express = require('express');
const { z } = require('zod');
const { exigirModulo } = require('../middleware/rbac');
const { rota, responder, inteiroNaFaixa } = require('../utils/resposta');
const { requisicaoInvalida, naoEncontrado } = require('../utils/erros');
const S = require('../services/solicitacoes');

const router = express.Router();
router.use(exigirModulo('solicitacoes'));

const criarSchema = z.object({
  clienteId: z.number().int().positive(), vendedor: z.string().trim().min(2).max(120),
  itens: z.array(z.object({ produtoId: z.number().int().positive(), quantidade: z.number().int().min(1).max(10000) })).min(1).max(50),
}).strict();

router.get('/analise', rota(async (_req, res) => {
  const fim = new Date().toISOString().slice(0, 10);
  const inicio = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
  await responder(res, await S.analise(), { inicio, fim }, 'solicitacoes');
}));
router.get('/', rota(async (req, res) => {
  const status = req.query.status;
  if (status && !S.STATUS.includes(status)) throw requisicaoInvalida('Status inválido.');
  res.json({ dados: await S.listar({ limite: inteiroNaFaixa(req.query.limite, { min: 1, max: 100, padrao: 50, nome: 'limite' }), status }) });
}));
router.get('/:id', rota(async (req, res) => {
  const pedido = await S.detalhe(Number(req.params.id));
  if (!pedido) throw naoEncontrado('Solicitação não encontrada.');
  res.json({ dados: pedido });
}));
router.post('/', rota(async (req, res) => {
  const r = criarSchema.safeParse(req.body);
  if (!r.success) throw requisicaoInvalida('Solicitação inválida.', r.error.issues.map((i) => i.message));
  const pedido = await S.criar(r.data);
  if (pedido.erro) throw requisicaoInvalida(pedido.erro === 'cliente' ? 'Cliente inexistente.' : 'Produto inexistente.');
  res.status(201).json({ dados: pedido });
}));
router.patch('/:id/status', rota(async (req, res) => {
  const status = req.body?.status;
  if (!S.STATUS.includes(status)) throw requisicaoInvalida('Status inválido.');
  const pedido = await S.atualizarStatus(Number(req.params.id), status);
  if (!pedido) throw naoEncontrado('Solicitação não encontrada.');
  res.json({ dados: pedido });
}));

module.exports = router;
