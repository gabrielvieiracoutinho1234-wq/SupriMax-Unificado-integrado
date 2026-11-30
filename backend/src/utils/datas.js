// Funções de data trabalhando com strings ISO 'AAAA-MM-DD' (sem fuso),
// para evitar erros de um dia causados por horário de verão/UTC.
const FUSO = 'America/Sao_Paulo';
const DIA_MS = 86400000;

function hojeISO(agora = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(agora);
}

function ehDataValida(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  return paraISO(paraData(iso)) === iso;
}

function paraData(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}

function paraISO(data) {
  return data.toISOString().slice(0, 10);
}

function somarDias(iso, n) {
  const d = paraData(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return paraISO(d);
}

/** Quantidade de dias do período, contando início e fim. */
function diasEntre(inicio, fim) {
  return Math.round((paraData(fim) - paraData(inicio)) / DIA_MS) + 1;
}

function inicioDoMes(iso) {
  return iso.slice(0, 8) + '01';
}

function fimDoMes(iso) {
  const [a, m] = iso.split('-').map(Number);
  return paraISO(new Date(Date.UTC(a, m, 0)));
}

function diasNoMes(iso) {
  return Number(fimDoMes(iso).slice(8, 10));
}

/** Soma meses mantendo o dia, limitado ao último dia do mês de destino. */
function somarMeses(iso, n) {
  const [a, m, d] = iso.split('-').map(Number);
  const base = new Date(Date.UTC(a, m - 1 + n, 1));
  const ultimo = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate();
  base.setUTCDate(Math.min(d, ultimo));
  return paraISO(base);
}

/**
 * Período comparável anterior.
 * - Se o período começa no dia 1, compara com o mesmo intervalo do mês anterior
 *   (MoM): 01-06/11 -> 01-06/10; 01-31/10 -> 01-30/09.
 * - Caso contrário, usa o mesmo número de dias imediatamente antes.
 */
function periodoAnterior({ inicio, fim }) {
  if (inicio.endsWith('-01')) {
    const meses = mesesEntre(inicio, fim);
    const novoInicio = somarMeses(inicio, -meses);
    const novoFim = fim === fimDoMes(fim) ? fimDoMes(somarMeses(fim, -meses)) : somarMeses(fim, -meses);
    return { inicio: novoInicio, fim: novoFim };
  }
  const n = diasEntre(inicio, fim);
  return { inicio: somarDias(inicio, -n), fim: somarDias(inicio, -1) };
}

/** Quantos meses de calendário o período cobre (mínimo 1). */
function mesesEntre(inicio, fim) {
  const [a1, m1] = inicio.split('-').map(Number);
  const [a2, m2] = fim.split('-').map(Number);
  return Math.max(1, (a2 - a1) * 12 + (m2 - m1) + 1);
}

function mesmoPeriodoAnoAnterior({ inicio, fim }) {
  return { inicio: somarMeses(inicio, -12), fim: somarMeses(fim, -12) };
}

module.exports = {
  FUSO, hojeISO, ehDataValida, paraData, paraISO, somarDias, diasEntre,
  inicioDoMes, fimDoMes, diasNoMes, somarMeses, periodoAnterior, mesesEntre,
  mesmoPeriodoAnoAnterior,
};
