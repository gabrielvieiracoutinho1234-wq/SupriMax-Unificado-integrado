// Alertas por severidade, com indicador, motivo, período e ação sugerida.
import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import EstadoTela from './EstadoTela';
import { periodo } from '../utils/formato';

const SEV = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };

export function ListaAlertas({ alertas }) {
  return (
    <ul className="alertas">
      {alertas.map((a) => (
        <li key={a.id} className={`alerta alerta-${a.severidade}`}>
          <div className="alerta-topo">
            <span className={`selo selo-sev-${a.severidade}`}>{SEV[a.severidade]}</span>
            <strong>{a.indicador}</strong>
            <span className="alerta-periodo">{periodo({ inicio: a.inicio, fim: a.fim })}</span>
          </div>
          <p>{a.motivo}</p>
          {a.acao_sugerida && <p className="alerta-acao">{a.acao_sugerida}</p>}
        </li>
      ))}
    </ul>
  );
}

export default function AlertasBanner({ maximo = 3 }) {
  const r = useApi('/alertas', {}, { ehVazio: (d) => d.length === 0 });
  return (
    <section className="cartao cartao-largo">
      <header className="cartao-topo">
        <h2>Alertas ativos</h2>
        <Link to="/alertas" className="botao-link">Ver todos</Link>
      </header>
      <EstadoTela {...r} mensagemVazio="Nenhum alerta ativo." altura={80}>
        {r.dados && <ListaAlertas alertas={r.dados.slice(0, maximo)} />}
      </EstadoTela>
    </section>
  );
}
