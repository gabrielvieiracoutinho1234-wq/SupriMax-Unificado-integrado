// Alertas (RF-IA06): lista por severidade com motivo, período e ação sugerida.
import { useApi } from '../hooks/useApi';
import EstadoTela from '../components/EstadoTela';
import { ListaAlertas } from '../components/AlertasBanner';

export default function Alertas() {
  const r = useApi('/alertas', {}, { ehVazio: (d) => d.length === 0 });
  return (
    <>
      <div className="pagina-topo">
        <h1>Alertas</h1>
        <span className="subtitulo">Somente dos módulos que seu perfil pode ver. Recalculados a cada 15 minutos.</span>
      </div>
      <section className="cartao cartao-largo">
        <EstadoTela {...r} mensagemVazio="Nenhum alerta ativo.">
          {r.dados && <ListaAlertas alertas={r.dados} />}
        </EstadoTela>
      </section>
    </>
  );
}
