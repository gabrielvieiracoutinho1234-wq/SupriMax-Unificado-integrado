// Testes dos guardrails da IA (guia, seção 7): métrica inexistente,
// acesso negado, tentativa de escrita, SQL livre, resultado vazio,
// limite de linhas e números inventados pelo modelo.
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../../src/services/ia/guardrails');
const { planejarPorRegras, interpretarPeriodo } = require('../../src/services/ia/planejador');
const { validarResultado, MSG_SEM_DADOS } = require('../../src/services/ia/validador');
const { verificarNumeros, extrairNumerosTexto, prepararParaModelo, restaurarNomes } = require('../../src/services/ia/explicador');
const { CATALOGO } = require('../../src/services/ia/catalogo');

const HOJE = '2026-11-07';
const TELA = { inicio: '2026-11-01', fim: '2026-11-07' };

test('bloqueia tentativa de escrita pelo chat', () => {
  for (const p of ['apague as vendas de ontem', 'Altere a meta de novembro para 300 mil', 'exclua o cliente 3', 'zere o estoque']) {
    assert.equal(G.verificarPergunta(p).permitido, false, p);
  }
});

test('bloqueia SQL livre', () => {
  for (const p of ['SELECT * FROM vendas', 'drop table metas', "receita'; -- ", 'update vendas set valor_total = 0']) {
    assert.equal(G.verificarPergunta(p).status, 'bloqueado', p);
  }
});

test('perguntas normais passam', () => {
  for (const p of ['Qual foi a receita do mês passado?', 'quando foi a última atualização das vendas?', 'quais clientes compraram mais?']) {
    assert.equal(G.verificarPergunta(p).permitido, true, p);
  }
});

test('métrica fora do catálogo: "Não tenho essa métrica autorizada" (sem adivinhar)', () => {
  const v = G.validarPlano({ metrica: 'margem_lucro' }, 'diretor', HOJE, TELA);
  assert.equal(v.ok, false);
  assert.equal(v.mensagem, G.MSG_INEXISTENTE);
  const plano = planejarPorRegras('qual a margem de lucro?', { hoje: HOJE });
  assert.equal(G.validarPlano(plano, 'diretor', HOJE, TELA).status, 'metrica_inexistente');
});

test('perfil sem acesso ao módulo é negado', () => {
  assert.equal(G.validarPlano({ metrica: 'receita' }, 'gestor_estoque', HOJE, TELA).status, 'negado');
  assert.equal(G.validarPlano({ metrica: 'atingimento_metas' }, 'analista', HOJE, TELA).status, 'negado');
  assert.ok(!G.metricasAutorizadas('gestor_estoque').includes('receita'));
});

test('limite de linhas é aplicado e período futuro é recusado', () => {
  const v = G.validarPlano({ metrica: 'ranking_produtos', limite: 5000 }, 'diretor', HOJE, TELA);
  assert.ok(v.plano.parametros.limite <= 50);
  assert.equal(G.validarPlano({ metrica: 'receita', periodo: { inicio: '2030-01-01', fim: '2030-01-31' } }, 'diretor', HOJE, TELA).status, 'periodo_invalido');
  const corte = G.validarPlano({ metrica: 'receita', periodo: { inicio: '2026-11-01', fim: '2026-12-31' } }, 'diretor', HOJE, TELA);
  assert.equal(corte.plano.periodo.fim, HOJE);
});

test('planejador por regras: métricas e períodos', () => {
  assert.deepEqual(planejarPorRegras('Qual foi a receita do mês passado?', { hoje: HOJE }),
    { metrica: 'receita', periodo: { inicio: '2026-10-01', fim: '2026-10-31' } });
  const top = planejarPorRegras('Quais os 5 produtos mais vendidos em setembro?', { hoje: HOJE });
  assert.equal(top.metrica, 'ranking_produtos');
  assert.equal(top.limite, 5);
  assert.deepEqual(top.periodo, { inicio: '2026-09-01', fim: '2026-09-30' });
  assert.equal(planejarPorRegras('previsão de demanda para 90 dias', { hoje: HOJE }).parametros.horizonte, 90);
  assert.equal(planejarPorRegras('qual a cor do céu?', { hoje: HOJE }).metrica, null);
  assert.equal(planejarPorRegras('e no mês passado?', { hoje: HOJE, ultimoPlano: { metrica: 'ranking_clientes' } }).metrica, 'ranking_clientes');
});

test('interpretação de período: dezembro sem ano = último dezembro', () => {
  assert.deepEqual(interpretarPeriodo('vendas de dezembro', HOJE), { inicio: '2025-12-01', fim: '2025-12-31' });
  assert.deepEqual(interpretarPeriodo('últimos 7 dias', HOJE), { inicio: '2026-10-31', fim: '2026-11-06' });
});

test('resultado vazio: resposta fixa, sem estimar valor', () => {
  const plano = { parametros: { limite: 10 } };
  const r = validarResultado(CATALOGO.receita, { tipo: 'observado', dados: { receita: 0, vendas: 0 } }, plano);
  assert.equal(r.status, 'sem_dados');
  assert.equal(r.mensagem, MSG_SEM_DADOS);
});

test('sem base para projeção é informado', () => {
  const plano = { parametros: { limite: 10 } };
  const r = validarResultado(CATALOGO.sazonalidade, { tipo: 'previsao', dados: { suficiente: false, motivo: 'São necessários 24 meses.' } }, plano);
  assert.equal(r.status, 'sem_base');
});

test('validador corta listas no limite do plano', () => {
  const itens = Array.from({ length: 30 }, (_, i) => ({ posicao: i + 1 }));
  const r = validarResultado(CATALOGO.ranking_produtos, { tipo: 'observado', dados: { itens } }, { parametros: { limite: 5 } });
  assert.equal(r.resultado.dados.itens.length, 5);
  assert.equal(r.resultado.dados.truncado, true);
});

test('extração de números em pt-BR', () => {
  assert.deepEqual(extrairNumerosTexto('R$ 203.930,00 e queda de 6,5%'), [203930, 6.5]);
  assert.deepEqual(extrairNumerosTexto('cerca de 204 mil'), [204000]);
  assert.deepEqual(extrairNumerosTexto('1,2 milhão'), [1200000]);
});

test('verificação de números: rejeita valor inventado pelo modelo', () => {
  const dados = { receita: 203930, variacaoPercentual: -6.5, vendas: 155 };
  assert.equal(verificarNumeros('A receita foi de R$ 203.930,00, queda de 6,5%, em 155 vendas.', dados), true);
  assert.equal(verificarNumeros('A receita foi de R$ 250.000,00.', dados), false);
  assert.equal(verificarNumeros('Projeção de R$ 400.000,00 para dezembro.', dados), false);
});

test('anonimização de clientes antes de enviar ao provedor', () => {
  const { dados, mapaNomes } = prepararParaModelo('ranking_clientes', { itens: [{ id: 7, nome: 'Hospital X', receita: 10 }] });
  assert.equal(dados.itens[0].nome, 'Cliente#7');
  assert.equal(restaurarNomes('O maior foi Cliente#7.', mapaNomes), 'O maior foi Hospital X.');
});
