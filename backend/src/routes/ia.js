// Assistente de IA: RF-IA01, RF-IA02, RF-IA05, RF-IA07.
const express = require('express');
const { z } = require('zod');
const { exigirAcao } = require('../middleware/rbac');
const { lerFiltros } = require('../utils/filtros');
const { rota } = require('../utils/resposta');
const { requisicaoInvalida } = require('../utils/erros');
const { responder } = require('../services/ia/assistente');
const { gerarResumo } = require('../services/ia/resumo');
const { metricasAutorizadas } = require('../services/ia/guardrails');
const { CATALOGO } = require('../services/ia/catalogo');

const router = express.Router();
router.use(exigirAcao('ia'));

const esquemaChat = z.object({
  pergunta: z.string().trim().min(3).max(500),
  filtros: z.record(z.any()).optional(),
  ultimoPlano: z.object({ metrica: z.string().max(60) }).passthrough().optional(),
}).strict();

// POST /api/ia/chat  { pergunta, filtros?, ultimoPlano? }
router.post('/chat', rota(async (req, res) => {
  const r = esquemaChat.safeParse(req.body);
  if (!r.success) throw requisicaoInvalida('Pergunta inválida.', r.error.issues.map((i) => i.message));
  const filtros = lerFiltros(r.data.filtros || {});
  res.json(await responder({ pergunta: r.data.pergunta, usuario: req.usuario, filtros, ultimoPlano: r.data.ultimoPlano }));
}));

// Sugestões de perguntas, apenas para as métricas que o perfil pode consultar
const SUGESTOES = {
  receita: 'Qual foi a receita do mês passado?',
  ranking_produtos: 'Quais os 5 produtos mais vendidos neste mês?',
  ranking_clientes: 'Quem são os 10 maiores clientes neste ano?',
  comparacao_periodos: 'Compare a receita deste mês com o ano anterior',
  propostas_por_status: 'Como estão as propostas em negociação?',
  niveis_estoque: 'Quais itens estão abaixo do estoque mínimo?',
  baixa_rotatividade: 'Quais produtos estão parados há mais de 90 dias?',
  previsao_demanda: 'Qual a previsão de demanda para 60 dias?',
  atingimento_metas: 'Vamos bater a meta deste mês?',
};
router.get('/sugestoes', (req, res) => {
  const ids = metricasAutorizadas(req.usuario.perfil);
  res.json({
    dados: ids.filter((id) => SUGESTOES[id]).map((id) => ({ metrica: id, pergunta: SUGESTOES[id] })),
    metricas: ids.map((id) => ({ id, descricao: CATALOGO[id].descricao })),
  });
});

// GET /api/ia/resumo?tipo=diario|semanal (RF-IA05, RF-R06)
router.get('/resumo', rota(async (req, res) => {
  const tipo = req.query.tipo || 'diario';
  if (!['diario', 'semanal'].includes(tipo)) throw requisicaoInvalida('tipo inválido.', ['Use diario ou semanal.']);
  res.json({ dados: await gerarResumo(tipo, req.usuario.perfil) });
}));

module.exports = router;
