const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../../src/services/detectores');
const { avaliarMeta } = require('../../src/services/metricas');

test('meta acima do ritmo não gera alerta (exemplo do guia)', () => {
  const item = { escopo: 'geral', inicio: '2026-11-01', dadosAte: '2026-11-10',
    ...avaliarMeta({ meta: 220000, realizado: 90000, diasDecorridos: 10, diasTotais: 30 }) };
  assert.equal(A.detectarMetas([item]).length, 0);
});

test('meta abaixo do ritmo gera alerta com evidência', () => {
  const item = { escopo: 'geral', inicio: '2026-11-01', dadosAte: '2026-11-10',
    ...avaliarMeta({ meta: 220000, realizado: 40000, diasDecorridos: 10, diasTotais: 30 }) };
  const [a] = A.detectarMetas([item]);
  assert.equal(a.severidade, 'alta');
  assert.equal(a.modulo, 'metas');
  assert.equal(a.evidencia.ritmoEsperado, 73333.33);
  assert.match(a.acaoSugerida, /^Recomendação:/);
});

test('queda de receita: só alerta a partir de -20%', () => {
  const p = { inicio: '2026-10-31', fim: '2026-11-06' };
  assert.equal(A.detectarQuedaReceita(90, 100, p).length, 0);
  assert.equal(A.detectarQuedaReceita(75, 100, p)[0].severidade, 'media');
  assert.equal(A.detectarQuedaReceita(60, 100, p)[0].severidade, 'alta');
  assert.equal(A.detectarQuedaReceita(60, 0, p).length, 0); // sem base de comparação
});

test('estoque abaixo do mínimo', () => {
  const itens = [
    { status: 'abaixo_minimo', produto: 'A', unidade: 'U', saldo: 4, minimo: 20, produto_id: 1, unidade_id: 1 },
    { status: 'abaixo_minimo', produto: 'B', unidade: 'U', saldo: 15, minimo: 20, produto_id: 2, unidade_id: 1 },
    { status: 'normal', produto: 'C', unidade: 'U', saldo: 50, minimo: 20, produto_id: 3, unidade_id: 1 },
  ];
  const r = A.detectarEstoqueMinimo(itens, '2026-11-07');
  assert.deepEqual(r.map((a) => a.severidade), ['alta', 'media']);
});
