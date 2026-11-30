// Formatação pt-BR usada nos textos do assistente e nos relatórios.
const fMoeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fNum = (casas) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

const moeda = (v) => (v === null || v === undefined ? '—' : fMoeda.format(v));
const numero = (v, casas = 0) => (v === null || v === undefined ? '—' : fNum(casas).format(v));
const pct = (v, sinal = true) => (v === null || v === undefined ? '—' : `${sinal && v > 0 ? '+' : ''}${fNum(1).format(v)}%`);
const data = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—');
const periodo = (p) => `${data(p.inicio)} a ${data(p.fim)}`;

module.exports = { moeda, numero, pct, data, periodo };
