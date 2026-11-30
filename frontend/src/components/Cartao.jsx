// Moldura padrão dos blocos do dashboard, com rodapé de evidência
// (período, tipo do dado e horário de atualização).
import { dataHora, periodo } from '../utils/formato';

export function Rodape({ meta }) {
  if (!meta) return null;
  return (
    <p className="rodape-dados">
      {periodo(meta.periodo)}
      {' · '}
      {meta.tipo === 'previsao' ? <span className="selo selo-previsao">Previsão</span> : 'Dado observado'}
      {' · '}atualizado em {dataHora(meta.atualizadoEm)}
    </p>
  );
}

export default function Cartao({ titulo, subtitulo, acoes, meta, children, largo }) {
  return (
    <section className={`cartao${largo ? ' cartao-largo' : ''}`}>
      <header className="cartao-topo">
        <div>
          <h2>{titulo}</h2>
          {subtitulo && <p className="subtitulo">{subtitulo}</p>}
        </div>
        {acoes && <div className="cartao-acoes">{acoes}</div>}
      </header>
      {children}
      <Rodape meta={meta} />
    </section>
  );
}
