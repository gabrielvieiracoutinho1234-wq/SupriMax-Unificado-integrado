// Metas e atingimento (seção 4.1 do PDF).
const express = require('express');
const { z } = require('zod');
const { exigirModulo, exigirConfigurar } = require('../middleware/rbac');
const { lerFiltros } = require('../utils/filtros');
const { rota, responder } = require('../utils/resposta');
const { ehDataValida } = require('../utils/datas');
const { requisicaoInvalida } = require('../utils/erros');
const metasDb = require('../services/consultas/metas');
const I = require('../services/indicadores');

const router = express.Router();
router.use(exigirModulo('metas'));

const data = z.string().refine(ehDataValida, 'Data no formato AAAA-MM-DD.');
const esquemaMeta = z.object({
  indicador: z.literal('receita').default('receita'),
  inicio: data,
  fim: data,
  escopo: z.enum(['geral', 'unidade', 'produto', 'cliente']),
  escopo_id: z.number().int().positive().nullable().optional(),
  valor: z.number().positive(),
  responsavel: z.string().trim().min(2).max(120),
}).strict()
  .refine((m) => m.fim >= m.inicio, { message: 'fim não pode ser anterior a inicio.', path: ['fim'] })
  .refine((m) => (m.escopo === 'geral') === (m.escopo_id == null), {
    message: 'escopo_id é obrigatório para unidade/produto/cliente e deve ficar vazio para geral.', path: ['escopo_id'],
  });

// Consulta de metas do período
router.get('/', rota(async (req, res) => {
  const f = lerFiltros(req.query);
  await responder(res, { tipo: 'observado', dados: await metasDb.listar(f.inicio, f.fim) }, f, 'vendas');
}));

// Cadastro de meta (perfis com permissão "configurar metas")
router.post('/', exigirConfigurar('metas'), rota(async (req, res) => {
  const r = esquemaMeta.safeParse(req.body);
  if (!r.success) throw requisicaoInvalida('Meta inválida.', r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
  const criada = await metasDb.criar(r.data, req.usuario.id);
  res.status(201).json({ dados: criada });
}));

// Realizado x meta, ritmo esperado, projeção e desvios
router.get('/atingimento', rota(async (req, res) => {
  const f = lerFiltros(req.query);
  await responder(res, await I.atingimentoMetas(f), f, 'vendas');
}));

module.exports = router;
