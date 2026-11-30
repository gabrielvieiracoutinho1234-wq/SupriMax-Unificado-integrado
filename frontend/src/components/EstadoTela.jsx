// Estados obrigatórios de cada bloco (PDF 8.2): carregando, sem dados,
// erro com "tentar novamente", dados desatualizados e acesso negado.
import { dataHora } from '../utils/formato';

export function AvisoDesatualizado({ meta }) {
  if (!meta?.desatualizado) return null;
  return (
    <div className="aviso aviso-atencao" role="status">
      Dados desatualizados. Última atualização: {dataHora(meta.atualizadoEm)}.
    </div>
  );
}

export default function EstadoTela({ estado, erro, recarregar, meta, mensagemVazio, children, altura = 160 }) {
  if (estado === 'carregando') {
    return (
      <div className="estado" style={{ minHeight: altura }} aria-busy="true">
        <span className="spinner" aria-hidden="true" /> Carregando…
      </div>
    );
  }
  if (estado === 'negado') {
    return <div className="estado estado-negado" style={{ minHeight: altura }}>Seu perfil não tem acesso a estas informações.</div>;
  }
  if (estado === 'erro') {
    return (
      <div className="estado estado-erro" style={{ minHeight: altura }} role="alert">
        <p>{erro || 'Erro ao carregar os dados.'}</p>
        <button type="button" className="botao" onClick={recarregar}>Tentar novamente</button>
      </div>
    );
  }
  if (estado === 'vazio') {
    return (
      <div className="estado" style={{ minHeight: altura }}>
        {mensagemVazio || 'Sem dados para os filtros selecionados.'}
      </div>
    );
  }
  return (
    <>
      <AvisoDesatualizado meta={meta} />
      {children}
    </>
  );
}
