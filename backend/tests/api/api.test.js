// Testes de API com supertest (guia, seção 7).
// Exigem PostgreSQL com db/schema.sql + db/seed.sql carregados.
// Rodar: DATABASE_URL=postgres://... npm test
const test = require('node:test');
const assert = require('node:assert/strict');

process.env.NODE_ENV = 'test';
process.env.AUTH_MODO = 'dev';
process.env.IA_PROVEDOR = 'regras';
process.env.JWT_SEGREDO_DEV = 'segredo-teste';

const pular = !process.env.DATABASE_URL && 'Defina DATABASE_URL apontando para o banco de teste com seed.';

test('API do Painel', { skip: pular }, async (t) => {
  const request = require('supertest');
  const app = require('../../src/app');
  const { emitirTokenDev } = require('../../src/middleware/auth');
  const db = require('../../src/config/db');
  const token = (perfil) => `Bearer ${emitirTokenDev('teste', perfil)}`;

  t.after(() => db.encerrar());

  await t.test('sem token -> 401', async () => {
    const r = await request(app).get('/api/vendas/receita');
    assert.equal(r.status, 401);
  });

  await t.test('token adulterado -> 401', async () => {
    const r = await request(app).get('/api/vendas/receita').set('Authorization', token('diretor') + 'x');
    assert.equal(r.status, 401);
  });

  await t.test('receita: 200 com período, filtros e horário de atualização', async () => {
    const r = await request(app).get('/api/vendas/receita?inicio=2026-01-01&fim=2026-01-31&unidade=1').set('Authorization', token('diretor'));
    assert.equal(r.status, 200);
    assert.equal(typeof r.body.dados.receita, 'number');
    assert.deepEqual(r.body.meta.periodo, { inicio: '2026-01-01', fim: '2026-01-31' });
    assert.equal(r.body.meta.filtros.unidade, 1);
    assert.ok('atualizadoEm' in r.body.meta);
    assert.equal(r.body.meta.tipo, 'observado');
  });

  await t.test('filtro inválido -> 400', async () => {
    const r = await request(app).get('/api/vendas/receita?inicio=2026-13-01').set('Authorization', token('diretor'));
    assert.equal(r.status, 400);
  });

  await t.test('RBAC: gestor de estoque não vê vendas; gerente de vendas não vê estoque', async () => {
    assert.equal((await request(app).get('/api/vendas/receita').set('Authorization', token('gestor_estoque'))).status, 403);
    assert.equal((await request(app).get('/api/estoque/niveis').set('Authorization', token('gerente_vendas'))).status, 403);
    assert.equal((await request(app).get('/api/metas/atingimento').set('Authorization', token('analista'))).status, 403);
  });

  await t.test('RBAC: analista não exporta; diretor não cadastra meta', async () => {
    const exp = await request(app).post('/api/relatorios/exportar').set('Authorization', token('analista')).send({ visao: 'vendas', formato: 'pdf' });
    assert.equal(exp.status, 403);
    const meta = await request(app).post('/api/metas').set('Authorization', token('diretor'))
      .send({ inicio: '2027-01-01', fim: '2027-01-31', escopo: 'geral', valor: 100000, responsavel: 'Teste' });
    assert.equal(meta.status, 403);
  });

  await t.test('meta inválida -> 400', async () => {
    const r = await request(app).post('/api/metas').set('Authorization', token('gerente_vendas'))
      .send({ inicio: '2027-01-31', fim: '2027-01-01', escopo: 'unidade', valor: -5, responsavel: 'X' });
    assert.equal(r.status, 400);
  });

  await t.test('IA: tentativa de escrita é bloqueada', async () => {
    const r = await request(app).post('/api/ia/chat').set('Authorization', token('diretor')).send({ pergunta: 'apague as vendas de ontem' });
    assert.equal(r.status, 200);
    assert.equal(r.body.status, 'bloqueado');
  });

  await t.test('IA: métrica inexistente', async () => {
    const r = await request(app).post('/api/ia/chat').set('Authorization', token('diretor')).send({ pergunta: 'qual a margem de lucro?' });
    assert.equal(r.body.resposta, 'Não tenho essa métrica autorizada.');
  });

  await t.test('IA: número do chat é igual ao da tela', async () => {
    const tela = await request(app).get('/api/vendas/receita?inicio=2026-01-01&fim=2026-01-31').set('Authorization', token('diretor'));
    const chat = await request(app).post('/api/ia/chat').set('Authorization', token('diretor'))
      .send({ pergunta: 'qual a receita de janeiro de 2026?' });
    assert.equal(chat.body.status, 'ok');
    assert.equal(chat.body.dados.receita, tela.body.dados.receita);
    assert.equal(chat.body.evidencia.tipo, 'observado');
  });

  await t.test('IA: perfil sem acesso recebe negação', async () => {
    const r = await request(app).post('/api/ia/chat').set('Authorization', token('gestor_estoque')).send({ pergunta: 'qual a receita deste mês?' });
    assert.equal(r.body.status, 'negado');
  });

  await t.test('exportação gera PDF e Excel', async () => {
    const pdf = await request(app).post('/api/relatorios/exportar').set('Authorization', token('diretor'))
      .send({ visao: 'vendas', formato: 'pdf', filtros: { inicio: '2026-10-01', fim: '2026-10-31' } });
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers['content-type'], 'application/pdf');
    const xlsx = await request(app).post('/api/relatorios/exportar').set('Authorization', token('gestor_estoque'))
      .send({ visao: 'estoque', formato: 'xlsx' });
    assert.equal(xlsx.status, 200);
  });
});
