// Metas (seção 4.1): meta x realizado, ritmo esperado, projeção e desvios.
import { useEffect, useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useFiltros } from '../contexto/Filtros';
import { useSessao } from '../contexto/Sessao';
import { api, mensagemDeErro, paramsDosFiltros } from '../api/client';
import EstadoTela from '../components/EstadoTela';
import Cartao from '../components/Cartao';
import TabelaDetalhe from '../components/TabelaDetalhe';
import BotaoExportar from '../components/BotaoExportar';
import { moeda, pct, data, periodo, ROTULOS_STATUS } from '../utils/formato';

function nomeEscopo(m, dim) {
  if (m.escopo === 'geral') return 'Meta geral';
  const lista = { unidade: dim.unidades, produto: dim.produtos, cliente: dim.clientes }[m.escopo] || [];
  return `${m.escopo[0].toUpperCase()}${m.escopo.slice(1)}: ${lista.find((x) => x.id === m.escopo_id)?.nome || `#${m.escopo_id}`}`;
}

function BarraMeta({ m }) {
  const lim = (v) => Math.max(0, Math.min(100, v ?? 0));
  const ritmo = m.meta ? (m.ritmoEsperado / m.meta) * 100 : 0;
  return (
    <div className="barra-meta" role="img"
      aria-label={`Realizado ${pct(m.percentualAtingido, false)}; ritmo esperado ${pct(ritmo, false)}; projeção ${pct(m.percentualProjetado, false)}`}>
      <div className="barra-projecao" style={{ width: `${lim(m.percentualProjetado)}%` }} />
      <div className={`barra-realizado ${m.status}`} style={{ width: `${lim(m.percentualAtingido)}%` }} />
      <div className="barra-ritmo" style={{ left: `${lim(ritmo)}%` }} title="Ritmo esperado até hoje" />
    </div>
  );
}

function Atingimento({ p, dim }) {
  const r = useApi('/metas/atingimento', p, { ehVazio: (d) => d.itens.length === 0 });
  const d = r.dados;
  return (
    <Cartao largo titulo="Atingimento" meta={r.meta}
      subtitulo="Barra escura: realizado. Barra clara: projeção de fechamento. Traço: ritmo esperado até hoje.">
      <EstadoTela {...r} mensagemVazio="Nenhuma meta vigente na data de referência.">
        {d && (
          <div className="metas-lista">
            {d.itens.map((m) => (
              <div key={m.id} className="meta-item">
                <div className="meta-cab">
                  <strong>{nomeEscopo(m, dim)}</strong>
                  <span className={`selo selo-${m.status}`}>{ROTULOS_STATUS[m.status]}</span>
                </div>
                <BarraMeta m={m} />
                <dl className="meta-numeros">
                  <div><dt>Meta</dt><dd>{moeda(m.meta)}</dd></div>
                  <div><dt>Realizado até {data(m.dadosAte)}</dt><dd>{moeda(m.realizado)} ({pct(m.percentualAtingido, false)})</dd></div>
                  <div><dt>Ritmo esperado</dt><dd>{moeda(m.ritmoEsperado)}</dd></div>
                  <div><dt>Projeção de fechamento</dt><dd>{moeda(m.projecaoFechamento)} ({pct(m.percentualProjetado, false)})</dd></div>
                  <div><dt>Dias</dt><dd>{m.diasDecorridos} de {m.diasTotais}</dd></div>
                  <div><dt>Responsável</dt><dd>{m.responsavel}</dd></div>
                </dl>
              </div>
            ))}
          </div>
        )}
      </EstadoTela>
      {d?.desvios && (
        <>
          <h3 className="titulo-secundario">Maiores quedas: {periodo(d.desvios.periodo)} x {periodo(d.desvios.comparadoCom)}</h3>
          <div className="duas-colunas">
            {['produtos', 'clientes'].map((k) => (
              <TabelaDetalhe key={k} buscavel={false} porPagina={5} linhas={d.desvios[k]} colunas={[
                { chave: 'nome', titulo: k === 'produtos' ? 'Produto' : 'Cliente' },
                { chave: 'atual', titulo: 'Atual', tipo: 'moeda' },
                { chave: 'anterior', titulo: 'Anterior', tipo: 'moeda' },
                { chave: 'variacao', titulo: 'Variação', tipo: 'variacao' },
              ]} />
            ))}
          </div>
        </>
      )}
    </Cartao>
  );
}

function NovaMeta({ dim, aoCriar }) {
  const { hoje } = useFiltros();
  const [f, setF] = useState({ escopo: 'geral', escopo_id: '', inicio: `${hoje.slice(0, 8)}01`, fim: '', valor: '', responsavel: '' });
  const [msg, setMsg] = useState(null);
  const set = (c) => (e) => setF((x) => ({ ...x, [c]: e.target.value }));
  const lista = { unidade: dim.unidades, produto: dim.produtos, cliente: dim.clientes }[f.escopo];

  async function salvar(e) {
    e.preventDefault();
    setMsg(null);
    try {
      await api.post('/metas', {
        indicador: 'receita', escopo: f.escopo, escopo_id: f.escopo === 'geral' ? null : Number(f.escopo_id),
        inicio: f.inicio, fim: f.fim, valor: Number(f.valor), responsavel: f.responsavel,
      });
      setMsg({ ok: true, texto: 'Meta cadastrada.' });
      aoCriar();
    } catch (e2) {
      const det = e2.response?.data?.erro?.detalhes;
      setMsg({ ok: false, texto: `${mensagemDeErro(e2)}${det ? ` ${det.join(' ')}` : ''}` });
    }
  }

  return (
    <Cartao titulo="Cadastrar meta de receita">
      <form className="form form-grade" onSubmit={salvar}>
        <label>Escopo
          <select className="campo" value={f.escopo} onChange={set('escopo')}>
            <option value="geral">Geral</option><option value="unidade">Unidade</option>
            <option value="produto">Produto</option><option value="cliente">Cliente</option>
          </select>
        </label>
        {f.escopo !== 'geral' && (
          <label>{f.escopo}
            <select className="campo" value={f.escopo_id} onChange={set('escopo_id')} required>
              <option value="">Selecione</option>
              {lista.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
            </select>
          </label>
        )}
        <label>Início <input className="campo" type="date" value={f.inicio} onChange={set('inicio')} required /></label>
        <label>Fim <input className="campo" type="date" value={f.fim} min={f.inicio} onChange={set('fim')} required /></label>
        <label>Valor (R$) <input className="campo" type="number" min="1" step="0.01" value={f.valor} onChange={set('valor')} required /></label>
        <label>Responsável <input className="campo" value={f.responsavel} onChange={set('responsavel')} required minLength={2} /></label>
        <button type="submit" className="botao">Salvar meta</button>
        {msg && <p className={`aviso ${msg.ok ? 'aviso-sucesso' : 'aviso-erro'}`}>{msg.texto}</p>}
      </form>
    </Cartao>
  );
}

export default function Metas() {
  const { filtros } = useFiltros();
  const { podeConfigurar } = useSessao();
  const [dim, setDim] = useState({ unidades: [], produtos: [], clientes: [] });
  const [versao, setVersao] = useState(0);
  useEffect(() => { api.get('/dimensoes').then((r) => setDim(r.data.dados)).catch(() => {}); }, []);
  const p = { ...paramsDosFiltros(filtros), v: versao };
  return (
    <>
      <div className="pagina-topo">
        <h1>Metas</h1>
        <BotaoExportar visao="metas" />
      </div>
      <div className="grade">
        <Atingimento p={p} dim={dim} />
        {podeConfigurar('metas') && <NovaMeta dim={dim} aoCriar={() => setVersao((v) => v + 1)} />}
      </div>
    </>
  );
}
