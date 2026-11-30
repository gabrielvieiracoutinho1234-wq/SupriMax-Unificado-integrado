const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../../src/utils/datas');
const { lerFiltros } = require('../../src/utils/filtros');

test('período anterior: mês parcial compara com o mesmo intervalo do mês anterior', () => {
  assert.deepEqual(D.periodoAnterior({ inicio: '2026-11-01', fim: '2026-11-06' }), { inicio: '2026-10-01', fim: '2026-10-06' });
});

test('período anterior: mês fechado compara com o mês anterior inteiro', () => {
  assert.deepEqual(D.periodoAnterior({ inicio: '2026-10-01', fim: '2026-10-31' }), { inicio: '2026-09-01', fim: '2026-09-30' });
  assert.deepEqual(D.periodoAnterior({ inicio: '2026-03-01', fim: '2026-03-31' }), { inicio: '2026-02-01', fim: '2026-02-28' });
});

test('período anterior: intervalo livre usa o mesmo número de dias antes', () => {
  assert.deepEqual(D.periodoAnterior({ inicio: '2026-10-10', fim: '2026-10-16' }), { inicio: '2026-10-03', fim: '2026-10-09' });
});

test('mesmo período do ano anterior trata 29 de fevereiro', () => {
  assert.deepEqual(D.mesmoPeriodoAnoAnterior({ inicio: '2028-02-01', fim: '2028-02-29' }), { inicio: '2027-02-01', fim: '2027-02-28' });
});

test('filtros: padrão é do dia 1 do mês até hoje', () => {
  assert.deepEqual(lerFiltros({}, '2026-11-07'), { inicio: '2026-11-01', fim: '2026-11-07', unidade: undefined, produto: undefined, cliente: undefined });
});

test('filtros: rejeita datas inválidas, fim antes de início e ids inválidos', () => {
  assert.throws(() => lerFiltros({ inicio: '2026-02-30' }, '2026-11-07'), /Filtros inválidos/);
  assert.throws(() => lerFiltros({ inicio: '2026-10-10', fim: '2026-10-01' }, '2026-11-07'));
  assert.throws(() => lerFiltros({ unidade: '1; DROP TABLE vendas' }, '2026-11-07'));
  assert.throws(() => lerFiltros({ inicio: '2020-01-01', fim: '2026-01-01' }, '2026-11-07'), /Filtros inválidos/);
});
