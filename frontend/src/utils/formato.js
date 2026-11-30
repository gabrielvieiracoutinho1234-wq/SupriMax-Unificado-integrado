// Formatação pt-BR. O frontend NUNCA calcula KPIs: só formata o que a API devolve.
const fMoeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fMoedaCurta = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 });

export const moeda = (v) => (v === null || v === undefined ? '—' : fMoeda.format(v));
export const moedaCurta = (v) => (v === null || v === undefined ? '—' : fMoedaCurta.format(v));
export const numero = (v, casas = 0) =>
  v === null || v === undefined ? '—' : new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(v);
export const pct = (v, sinal = true) =>
  v === null || v === undefined ? '—' : `${sinal && v > 0 ? '+' : ''}${numero(v, 1)}%`;
export const data = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—');
export const dataHora = (iso) => (iso ? `${data(iso)}${iso.length > 10 ? ` ${iso.slice(11, 16)}` : ''}` : '—');
export const periodo = (p) => (p ? `${data(p.inicio)} a ${data(p.fim)}` : '—');

export const formatar = (v, tipo) => {
  if (tipo === 'moeda') return moeda(v);
  if (tipo === 'pct') return pct(v, false);
  if (tipo === 'variacao') return pct(v);
  if (tipo === 'numero') return numero(v);
  if (tipo === 'decimal') return numero(v, 2);
  if (tipo === 'data') return data(v);
  return v ?? '—';
};

export const ROTULOS_STATUS = {
  aberta: 'Aberta', em_negociacao: 'Em negociação', ganha: 'Ganha', perdida: 'Perdida',
  abaixo_minimo: 'Abaixo do mínimo', acima_maximo: 'Acima do máximo', normal: 'Normal',
  atingida: 'Atingida', acima_do_ritmo: 'Acima do ritmo', abaixo_do_ritmo: 'Abaixo do ritmo', sem_base: 'Sem base',
};
