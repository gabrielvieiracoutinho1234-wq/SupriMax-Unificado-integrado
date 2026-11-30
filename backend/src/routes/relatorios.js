// Relatórios: RF-R01 a RF-R04.
const express = require('express');
const { z } = require('zod');
const db = require('../config/db');
const { exigirAcao } = require('../middleware/rbac');
const { lerFiltros } = require('../utils/filtros');
const { rota } = require('../utils/resposta');
const { requisicaoInvalida } = require('../utils/erros');
const { exportar, verificarAcesso } = require('../services/relatorios');
const { registrarRelatorio } = require('../services/auditoria');

const router = express.Router();

const visao = z.enum(['vendas', 'estoque', 'metas', 'resumo']);
const formato = z.enum(['pdf', 'xlsx']);
const erroZod = (r, msg) => requisicaoInvalida(msg, r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));

// RF-R01 / RF-R03: exporta a visão atual respeitando filtros e permissões
router.post('/exportar', exigirAcao('exportar'), rota(async (req, res) => {
  const r = z.object({ visao, formato, filtros: z.record(z.any()).optional() }).strict().safeParse(req.body);
  if (!r.success) throw erroZod(r, 'Pedido de exportação inválido.');
  const filtros = lerFiltros(r.data.filtros || {});
  const parametros = { ...filtros };
  try {
    const arq = await exportar({ visao: r.data.visao, formato: r.data.formato, filtros, usuario: req.usuario.id, perfil: req.usuario.perfil });
    await registrarRelatorio({ usuario: req.usuario.id, visao: r.data.visao, formato: r.data.formato, parametros, origem: 'manual', status: 'gerado' });
    res.setHeader('Content-Type', arq.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${arq.nomeArquivo}"`);
    res.send(arq.buffer);
  } catch (e) {
    if (!e.status) await registrarRelatorio({ usuario: req.usuario.id, visao: r.data.visao, formato: r.data.formato, parametros, origem: 'manual', status: 'falhou' });
    throw e;
  }
}));

// RF-R02: agendamentos
const esquemaAgendamento = z.object({
  visao,
  formato,
  frequencia: z.enum(['diaria', 'semanal', 'mensal']),
  destinatarios: z.array(z.string().email()).min(1).max(20),
  filtros: z.object({
    unidade: z.number().int().positive().optional(),
    produto: z.number().int().positive().optional(),
    cliente: z.number().int().positive().optional(),
  }).strict().default({}),
}).strict();

router.post('/agendamentos', exigirAcao('exportar'), rota(async (req, res) => {
  const r = esquemaAgendamento.safeParse(req.body);
  if (!r.success) throw erroZod(r, 'Agendamento inválido.');
  verificarAcesso(r.data.visao, req.usuario.perfil);
  const [criado] = await db.consultar(
    `INSERT INTO relatorios_agendados (usuario, perfil, visao, formato, frequencia, destinatarios, filtros)
     VALUES ($1, $2, $3, $4, $5, $6::text[], $7::jsonb)
     RETURNING id, visao, formato, frequencia, destinatarios, filtros, ativo, criado_em`,
    [req.usuario.id, req.usuario.perfil, r.data.visao, r.data.formato, r.data.frequencia, r.data.destinatarios, JSON.stringify(r.data.filtros)]);
  res.status(201).json({ dados: criado });
}));

router.get('/agendamentos', rota(async (req, res) => {
  const linhas = await db.consultar(
    `SELECT id, visao, formato, frequencia, destinatarios, filtros, ativo, ultima_execucao, criado_em
       FROM relatorios_agendados WHERE usuario = $1 ORDER BY criado_em DESC`, [req.usuario.id]);
  res.json({ dados: linhas });
}));

router.delete('/agendamentos/:id', rota(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw requisicaoInvalida('id inválido.');
  await db.consultar('UPDATE relatorios_agendados SET ativo = false WHERE id = $1::int AND usuario = $2', [id, req.usuario.id]);
  res.status(204).end();
}));

// RF-R04: histórico (o diretor vê o histórico de todos; demais perfis, o próprio)
router.get('/historico', rota(async (req, res) => {
  const todos = req.usuario.perfil === 'diretor';
  const linhas = await db.consultar(
    `SELECT id, usuario, visao, formato, parametros, origem, status,
            to_char(criado_em AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD"T"HH24:MI:SS') AS criado_em
       FROM historico_relatorios WHERE ($1::boolean OR usuario = $2)
      ORDER BY criado_em DESC LIMIT 100`, [todos, req.usuario.id]);
  res.json({ dados: linhas });
}));

module.exports = router;
