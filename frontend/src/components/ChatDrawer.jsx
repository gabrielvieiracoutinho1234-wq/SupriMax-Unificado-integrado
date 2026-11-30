// Assistente de IA em painel lateral (drawer). Abre e fecha sem ocupar a área
// analítica. Se a IA estiver indisponível, só este painel é afetado.
import { useEffect, useRef, useState } from 'react';
import { api, mensagemDeErro, paramsDosFiltros } from '../api/client';
import { useFiltros } from '../contexto/Filtros';
import GraficoLinha from './GraficoLinha';
import GraficoBarra from './GraficoBarra';
import TabelaDetalhe from './TabelaDetalhe';
import { dataHora, periodo, ROTULOS_STATUS } from '../utils/formato';

const TIPO_GRAFICO = { 'R$': 'moeda', unidades: 'numero', vezes: 'decimal' };
const NOMES_SERIE = {
  receita: 'Receita', atual: 'Período atual', anoAnterior: 'Ano anterior', valor: 'Valor', previsto: 'Previsto',
  faixaMin: 'Faixa mín.', faixaMax: 'Faixa máx.', saldo: 'Saldo', giro: 'Giro', valorParado: 'Valor parado',
  realizado: 'Realizado', ritmoEsperado: 'Ritmo esperado', meta: 'Meta',
};

function GraficoResposta({ g }) {
  if (!g) return null;
  const tipo = TIPO_GRAFICO[g.unidade] || 'numero';
  if (g.tipo === 'tabela') {
    return <TabelaDetalhe buscavel={false} porPagina={5} linhas={g.dados}
      colunas={g.colunas.map((c) => ({ chave: c, titulo: c, tipo: c === 'status' ? 'status' : typeof g.dados[0]?.[c] === 'number' ? 'numero' : 'texto' }))} />;
  }
  if (g.tipo === 'linha') {
    const series = g.series.filter((s) => !s.startsWith('faixa')).map((s) => ({ chave: s, nome: NOMES_SERIE[s] || s }));
    const faixa = g.series.includes('faixaMin') ? { min: 'faixaMin', max: 'faixaMax' } : null;
    return <GraficoLinha dados={g.dados} x={g.x} series={series} faixa={faixa} tipo={tipo} altura={200} />;
  }
  const dados = g.x === 'status' ? g.dados.map((d) => ({ ...d, status: ROTULOS_STATUS[d.status] || d.status })) : g.dados;
  return <GraficoBarra dados={dados} x={g.x} series={g.series.map((s) => ({ chave: s, nome: NOMES_SERIE[s] || s }))} tipo={tipo} />;
}

function Mensagem({ m }) {
  if (m.autor === 'usuario') return <div className="msg msg-usuario">{m.texto}</div>;
  const r = m.resposta;
  if (!r) return <div className="msg msg-ia msg-erro">{m.texto}</div>;
  const semEvidencia = r.status !== 'ok';
  return (
    <div className={`msg msg-ia${semEvidencia ? ' msg-aviso' : ''}`}>
      {r.status === 'ok' && (
        <span className={`selo ${r.tipo === 'previsao' ? 'selo-previsao' : 'selo-observado'}`}>
          {r.tipo === 'previsao' ? 'Previsão' : 'Dado observado'}
        </span>
      )}
      <p>{r.resposta}</p>
      {r.grafico && <GraficoResposta g={r.grafico} />}
      {r.evidencia && (
        <details className="evidencia">
          <summary>Evidência</summary>
          <dl>
            <dt>Métrica</dt><dd>{r.evidencia.descricao}</dd>
            <dt>Período</dt><dd>{periodo(r.evidencia.periodo)}</dd>
            <dt>Filtros</dt><dd>{Object.entries(r.evidencia.filtros).map(([k, v]) => `${k}: ${v}`).join(', ') || 'nenhum'}</dd>
            <dt>Atualizado em</dt><dd>{dataHora(r.evidencia.atualizadoEm)}</dd>
            <dt>Fonte</dt><dd>{r.evidencia.fonte}</dd>
          </dl>
        </details>
      )}
    </div>
  );
}

export default function ChatDrawer() {
  const { filtros } = useFiltros();
  const [aberto, setAberto] = useState(false);
  const [msgs, setMsgs] = useState([]);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [sugestoes, setSugestoes] = useState([]);
  const [ultimoPlano, setUltimoPlano] = useState(null);
  const fimRef = useRef(null);

  useEffect(() => {
    if (aberto && !sugestoes.length) api.get('/ia/sugestoes').then((r) => setSugestoes(r.data.dados)).catch(() => {});
  }, [aberto, sugestoes.length]);
  useEffect(() => { fimRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, enviando]);

  async function perguntar(pergunta) {
    const p = pergunta.trim();
    if (p.length < 3 || enviando) return;
    setMsgs((m) => [...m, { autor: 'usuario', texto: p }]);
    setTexto('');
    setEnviando(true);
    try {
      const corpo = { pergunta: p, filtros: paramsDosFiltros(filtros) };
      if (ultimoPlano) corpo.ultimoPlano = ultimoPlano;
      const r = await api.post('/ia/chat', corpo);
      setMsgs((m) => [...m, { autor: 'ia', resposta: r.data }]);
      if (r.data.plano) setUltimoPlano({ metrica: r.data.plano.metrica });
    } catch (e) {
      setMsgs((m) => [...m, { autor: 'ia', texto: `Assistente indisponível no momento: ${mensagemDeErro(e)} As telas do painel continuam funcionando normalmente.` }]);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <button type="button" className="chat-abrir" onClick={() => setAberto((a) => !a)} aria-expanded={aberto} aria-controls="chat-drawer">
        {aberto ? 'Fechar assistente' : 'Assistente'}
      </button>
      <aside id="chat-drawer" className={`chat${aberto ? ' chat-aberto' : ''}`} aria-label="Assistente de IA" aria-hidden={!aberto}>
        <header className="chat-topo">
          <div>
            <h2>Assistente</h2>
            <p className="subtitulo">Usa os filtros atuais: {periodo(filtros)}</p>
          </div>
          <button type="button" className="botao-link" onClick={() => setAberto(false)} aria-label="Fechar">✕</button>
        </header>
        <div className="chat-mensagens" aria-live="polite">
          {!msgs.length && (
            <div className="chat-boasvindas">
              <p>Pergunte sobre os indicadores que seu perfil pode ver. As respostas usam o mesmo cálculo das telas e mostram a evidência.</p>
              <div className="sugestoes">
                {sugestoes.map((s) => (
                  <button key={s.metrica} type="button" className="chip" onClick={() => perguntar(s.pergunta)}>{s.pergunta}</button>
                ))}
              </div>
            </div>
          )}
          {msgs.map((m, i) => <Mensagem key={i} m={m} />)}
          {enviando && <div className="msg msg-ia"><span className="spinner" aria-hidden="true" /> Consultando…</div>}
          <div ref={fimRef} />
        </div>
        <form className="chat-form" onSubmit={(e) => { e.preventDefault(); perguntar(texto); }}>
          <input className="campo" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={500}
            placeholder="Ex.: quais os 5 produtos mais vendidos no mês passado?" aria-label="Pergunta" disabled={enviando} />
          <button type="submit" className="botao" disabled={enviando || texto.trim().length < 3}>Enviar</button>
        </form>
        {msgs.length > 0 && (
          <button type="button" className="botao-link chat-limpar" onClick={() => { setMsgs([]); setUltimoPlano(null); }}>Nova conversa</button>
        )}
      </aside>
    </>
  );
}
