// Testes unitários das regras de cálculo (guia, seção 7).
// Rodam sem banco e sem dependências: node --test tests/unit/
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../../src/services/metricas');

test('ticket médio: divisão normal', () => {
  assert.equal(M.ticketMedio(10000, 4), 2500);
});

test('ticket médio: zero vendas devolve null (sem divisão por zero)', () => {
  assert.equal(M.ticketMedio(10000, 0), null);
  assert.equal(M.ticketMedio(0, 0), null);
});

test('variação MoM: mês anterior zero devolve null', () => {
  assert.equal(M.variacaoPercentual(5000, 0), null);
  assert.equal(M.variacaoPercentual(5000, null), null);
});

test('variação MoM: queda e alta', () => {
  assert.equal(M.variacaoPercentual(90, 100), -10);
  assert.equal(M.variacaoPercentual(150, 100), 50);
});

test('ritmo de meta: exemplo do guia (220.000, dia 10 de 30, realizado 90.000) não gera alerta', () => {
  const r = M.avaliarMeta({ meta: 220000, realizado: 90000, diasDecorridos: 10, diasTotais: 30 });
  assert.equal(r.ritmoEsperado, 73333.33);
  assert.equal(r.status, 'acima_do_ritmo');
  assert.equal(r.severidade, null);
  assert.equal(r.projecaoFechamento, 270000);
});

test('ritmo de meta: abaixo do ritmo gera severidade pela projeção', () => {
  const alta = M.avaliarMeta({ meta: 220000, realizado: 40000, diasDecorridos: 10, diasTotais: 30 });
  assert.equal(alta.status, 'abaixo_do_ritmo');
  assert.equal(alta.percentualProjetado, 54.5);
  assert.equal(alta.severidade, 'alta');
  const baixa = M.avaliarMeta({ meta: 220000, realizado: 70000, diasDecorridos: 10, diasTotais: 30 });
  assert.equal(baixa.severidade, 'baixa'); // projeção 210.000 = 95,5%
});

test('meta já atingida e meta sem dias decorridos', () => {
  assert.equal(M.avaliarMeta({ meta: 100, realizado: 120, diasDecorridos: 5, diasTotais: 30 }).status, 'atingida');
  const s = M.avaliarMeta({ meta: 100, realizado: 0, diasDecorridos: 0, diasTotais: 30 });
  assert.equal(s.status, 'sem_base');
  assert.equal(s.projecaoFechamento, null);
});

test('giro e cobertura com divisores zero', () => {
  assert.equal(M.giroEstoque(100, 50), 2);
  assert.equal(M.giroEstoque(100, 0), null);
  assert.equal(M.coberturaDias(60, 90, 30), 20);
  assert.equal(M.coberturaDias(60, 0, 30), null);
});

test('saldo no início e histórico de giro reconstruído', () => {
  assert.equal(M.saldoNoInicio(100, 40, 70), 130);
  const h = M.historicoGiro(100, [
    { mes: '2026-09', entradas: 50, saidas: 50 },
    { mes: '2026-10', entradas: 20, saidas: 40 },
  ]);
  assert.equal(h[1].estoqueMedio, 110); // início 120, fim 100
  assert.equal(h[0].estoqueMedio, 120);
  assert.equal(h[1].giro, 0.36);
});

test('capital imobilizado e simulação de redução (nunca abaixo do mínimo)', () => {
  const itens = [
    { saldo: 100, minimo: 20, custo_unitario: 10 },
    { saldo: 10, minimo: 20, custo_unitario: 50 },
  ];
  assert.equal(M.capitalImobilizado(itens), 1500);
  const s = M.simularReducao(itens, 50);
  assert.equal(s.capitalLiberado, 400); // 50% de 80 un. x R$ 10; o segundo item não tem excedente
  assert.equal(s.capitalApos, 1100);
});

test('previsão de demanda: sem histórico suficiente não inventa número', () => {
  const r = M.previsaoDemanda([10, 12, 11], 30);
  assert.equal(r.suficiente, false);
  assert.equal(r.previsto, undefined);
  assert.equal(M.previsaoDemanda([0, 0, 0, 0, 0, 0], 30).suficiente, false);
});

test('previsão de demanda: média móvel e faixa', () => {
  const r = M.previsaoDemanda([90, 100, 110, 100, 90, 110], 60);
  assert.equal(r.suficiente, true);
  assert.equal(r.previsto, 200);
  assert.ok(r.faixaMin < 200 && r.faixaMax > 200);
});

test('sazonalidade: exige 24 meses', () => {
  const serie = Array.from({ length: 12 }, (_, i) => ({ mes: `2025-${String(i + 1).padStart(2, '0')}`, valor: 100 }));
  assert.equal(M.sazonalidade(serie).suficiente, false);
});

test('sazonalidade: índices e projeção', () => {
  const serie = [];
  for (const ano of [2024, 2025]) {
    for (let m = 1; m <= 12; m++) serie.push({ mes: `${ano}-${String(m).padStart(2, '0')}`, valor: m === 6 ? 200 : 100 });
  }
  const r = M.sazonalidade(serie, 2);
  assert.equal(r.suficiente, true);
  const jun = r.indices.find((i) => i.mes === 6);
  assert.ok(jun.indice > 1.8);
  assert.deepEqual(r.projecao.map((p) => p.mes), ['2026-01', '2026-02']);
});
