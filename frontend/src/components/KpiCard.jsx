// Indicador: valor, comparação, tendência e detalhe.
import { formatar, pct } from '../utils/formato';

export default function KpiCard({ titulo, valor, tipo = 'moeda', variacao, detalhe, destaque }) {
  const tendencia = variacao === null || variacao === undefined ? null : variacao > 0 ? 'alta' : variacao < 0 ? 'baixa' : 'estavel';
  return (
    <div className={`kpi${destaque ? ` kpi-${destaque}` : ''}`}>
      <span className="kpi-titulo">{titulo}</span>
      <strong className="kpi-valor">{formatar(valor, tipo)}</strong>
      {tendencia && (
        <span className={`kpi-variacao ${tendencia}`}>
          {tendencia === 'alta' ? '▲' : tendencia === 'baixa' ? '▼' : '■'} {pct(variacao)}
        </span>
      )}
      {detalhe && <span className="kpi-detalhe">{detalhe}</span>}
    </div>
  );
}
