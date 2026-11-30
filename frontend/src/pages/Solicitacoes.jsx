// Integração da força de vendas: solicitações e inteligência comercial no mesmo painel.
import { useApi } from '../hooks/useApi';
import { useState } from 'react';
import { api, mensagemDeErro } from '../api/client';
import { useSessao } from '../contexto/Sessao';
import EstadoTela from '../components/EstadoTela';
import Cartao from '../components/Cartao';
import KpiCard from '../components/KpiCard';
import GraficoLinha from '../components/GraficoLinha';
import GraficoBarra from '../components/GraficoBarra';
import TabelaDetalhe from '../components/TabelaDetalhe';

const ROTULOS = {
  SOLICITADO: 'Solicitado', EM_COTACAO: 'Em cotação', APROVADO: 'Aprovado',
  RECUSADO: 'Recusado', CONCLUIDO: 'Concluído', CANCELADO: 'Cancelado',
};

function Analise() {
  const r = useApi('/solicitacoes/analise');
  const d = r.dados;
  return (
    <Cartao largo titulo="Radar inteligente de solicitações" meta={r.meta}
      subtitulo="Média móvel de 7 dias, comparação semanal e previsão para a próxima semana.">
      <EstadoTela {...r}>
        {d && (
          <>
            <div className="kpis">
              <KpiCard titulo="Solicitações (30 dias)" valor={d.total} tipo="numero" />
              <KpiCard titulo="Valor estimado" valor={d.valorEstimado} />
              <KpiCard titulo="Variação em 7 dias" valor={d.variacaoSeteDias} tipo="pct" variacao={d.variacaoSeteDias} />
              <KpiCard titulo="Previsão diária" valor={d.previsaoDiaria} tipo="decimal" detalhe="média móvel de 7 dias" />
            </div>
            <GraficoLinha dados={d.serie} x="periodo" tipo="numero"
              series={[
                { chave: 'solicitacoes', nome: 'Realizado', cor: '#2563eb' },
                { chave: 'mediaMovel', nome: 'Média móvel (7d)', cor: '#10b981' },
                { chave: 'previsao', nome: 'Previsão', tracejado: true, cor: '#8b5cf6' },
              ]} />
            <div className="insights-lista">
              {d.insights.map((insight) => <p key={insight} className="aviso aviso-info">✦ {insight}</p>)}
            </div>
          </>
        )}
      </EstadoTela>
    </Cartao>
  );
}

function Funil() {
  const r = useApi('/solicitacoes/analise');
  return (
    <Cartao titulo="Funil por status" meta={r.meta}>
      <EstadoTela {...r}>
        {r.dados && <GraficoBarra dados={r.dados.porStatus.map((x) => ({ ...x, statusNome: ROTULOS[x.status] || x.status }))}
          x="statusNome" tipo="numero" series={[{ chave: 'quantidade', nome: 'Solicitações', cor: '#f59e0b' }]} />}
      </EstadoTela>
    </Cartao>
  );
}

function Lista({ versao }) {
  const r = useApi('/solicitacoes', { limite: 50, versao });
  return (
    <Cartao largo titulo="Solicitações recentes" subtitulo="Dados persistidos no mesmo PostgreSQL do Painel Gerencial.">
      <EstadoTela {...r}>
        {r.dados && <TabelaDetalhe linhas={r.dados.map((x) => ({ ...x, statusNome: ROTULOS[x.status] || x.status }))} colunas={[
          { chave: 'id', titulo: '#', tipo: 'numero' }, { chave: 'cliente', titulo: 'Cliente' },
          { chave: 'vendedor', titulo: 'Vendedor' }, { chave: 'statusNome', titulo: 'Status' },
          { chave: 'itens', titulo: 'Itens', tipo: 'numero' }, { chave: 'valor_estimado', titulo: 'Valor estimado', tipo: 'moeda' },
          { chave: 'criado_em', titulo: 'Criada em', tipo: 'data' },
        ]} />}
      </EstadoTela>
    </Cartao>
  );
}

function NovaSolicitacao({ aoCriar }) {
  const { usuario } = useSessao();
  const dimensoes = useApi('/dimensoes');
  const [clienteId, setCliente] = useState('');
  const [produtoId, setProduto] = useState('');
  const [quantidade, setQuantidade] = useState('1');
  const [itens, setItens] = useState([]);
  const [mensagem, setMensagem] = useState('');
  const [enviando, setEnviando] = useState(false);
  const adicionar = () => {
    const produto = dimensoes.dados?.produtos.find((p) => p.id === Number(produtoId));
    const qtd = Number(quantidade);
    if (!produto || !Number.isInteger(qtd) || qtd < 1 || qtd > 10000) { setMensagem('Selecione um produto e informe uma quantidade válida.'); return; }
    if (itens.length >= 50) { setMensagem('Adicione no máximo 50 itens.'); return; }
    setItens([...itens, { produtoId: produto.id, nome: produto.nome, quantidade: qtd }]);
    setProduto(''); setQuantidade('1'); setMensagem('');
  };
  async function enviar(e) {
    e.preventDefault();
    if (!clienteId || !itens.length) { setMensagem('Escolha um cliente e adicione ao menos um produto.'); return; }
    setEnviando(true); setMensagem('');
    try {
      await api.post('/solicitacoes', { clienteId: Number(clienteId), vendedor: usuario.nome || usuario.id,
        itens: itens.map(({ produtoId: id, quantidade: qtd }) => ({ produtoId: id, quantidade: qtd })) });
      setCliente(''); setItens([]); setMensagem('Solicitação enviada com sucesso.'); aoCriar();
    } catch (erro) { setMensagem(mensagemDeErro(erro)); } finally { setEnviando(false); }
  }
  return <Cartao largo titulo="Nova solicitação" subtitulo="Escolha o cliente e os produtos para enviar uma cotação.">
    <EstadoTela {...dimensoes}>
      <form className="form" onSubmit={enviar}>
        <div className="solicitacao-campos">
          <label>Cliente<select className="campo" value={clienteId} onChange={(e) => setCliente(e.target.value)} required>
            <option value="">Selecione um cliente</option>{dimensoes.dados?.clientes.map((c) => <option value={c.id} key={c.id}>{c.nome}</option>)}
          </select></label>
          <label>Produto<select className="campo" value={produtoId} onChange={(e) => setProduto(e.target.value)}>
            <option value="">Selecione um produto</option>{dimensoes.dados?.produtos.map((p) => <option value={p.id} key={p.id}>{p.nome}</option>)}
          </select></label>
          <label>Quantidade<input className="campo" type="number" min="1" max="10000" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} /></label>
          <button className="botao botao-secundario" type="button" onClick={adicionar}>Adicionar</button>
        </div>
        {itens.length > 0 && <ul className="itens-solicitacao">{itens.map((item, i) => <li key={`${item.produtoId}-${i}`}>
          <span>{item.nome} · {item.quantidade} un.</span><button className="botao-link" type="button" onClick={() => setItens(itens.filter((_, index) => index !== i))}>Remover</button>
        </li>)}</ul>}
        {mensagem && <p className="aviso aviso-info" role="status">{mensagem}</p>}
        <div><button className="botao" disabled={enviando} type="submit">{enviando ? 'Enviando…' : 'Enviar solicitação'}</button></div>
      </form>
    </EstadoTela>
  </Cartao>;
}

export default function Solicitacoes() {
  const [versao, setVersao] = useState(0);
  return (
    <>
      <div className="pagina-topo"><div><h1>Solicitações</h1><p className="subtitulo">Força de vendas e inteligência comercial unificadas.</p></div></div>
      <div className="grade"><NovaSolicitacao aoCriar={() => setVersao((v) => v + 1)} /><Analise key={`analise-${versao}`} /><Funil key={`funil-${versao}`} /><Lista versao={versao} /></div>
    </>
  );
}
