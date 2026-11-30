// Relatórios: exportar visão (RF-R01/RF-R03), agendar envio (RF-R02), histórico (RF-R04).
import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useFiltros } from '../contexto/Filtros';
import { useSessao } from '../contexto/Sessao';
import { api, mensagemDeErro } from '../api/client';
import { baixar } from '../components/BotaoExportar';
import EstadoTela from '../components/EstadoTela';
import Cartao from '../components/Cartao';
import TabelaDetalhe from '../components/TabelaDetalhe';
import { dataHora, periodo } from '../utils/formato';

const VISOES = [['vendas', 'Vendas', 'vendas'], ['estoque', 'Estoque', 'estoque'], ['metas', 'Metas', 'metas'], ['resumo', 'Resumo gerencial', null]];

function Exportar({ visoes, aoGerar }) {
  const { filtros } = useFiltros();
  const [visao, setVisao] = useState(visoes[0][0]);
  const [formato, setFormato] = useState('pdf');
  const [estado, setEstado] = useState(null);
  async function gerar(e) {
    e.preventDefault();
    setEstado({ carregando: true });
    try { await baixar(visao, formato, filtros); setEstado({ ok: 'Arquivo gerado.' }); aoGerar(); } catch (e2) {
      let m = mensagemDeErro(e2);
      try { m = JSON.parse(await e2.response.data.text()).erro.mensagem; } catch { /* mantém mensagem padrão */ }
      setEstado({ erro: m });
    }
  }
  return (
    <Cartao titulo="Exportar visão atual" subtitulo={`Usa os filtros do topo: ${periodo(filtros)}`}>
      <form className="form form-grade" onSubmit={gerar}>
        <label>Visão
          <select className="campo" value={visao} onChange={(e) => setVisao(e.target.value)}>
            {visoes.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </select>
        </label>
        <label>Formato
          <select className="campo" value={formato} onChange={(e) => setFormato(e.target.value)}>
            <option value="pdf">PDF</option><option value="xlsx">Excel</option>
          </select>
        </label>
        <button type="submit" className="botao" disabled={estado?.carregando}>{estado?.carregando ? 'Gerando…' : 'Gerar arquivo'}</button>
        {estado?.ok && <p className="aviso aviso-sucesso">{estado.ok}</p>}
        {estado?.erro && <p className="aviso aviso-erro">{estado.erro}</p>}
      </form>
    </Cartao>
  );
}

function Agendar({ visoes, aoCriar }) {
  const { filtros } = useFiltros();
  const [f, setF] = useState({ visao: visoes[0][0], formato: 'pdf', frequencia: 'semanal', destinatarios: '' });
  const [msg, setMsg] = useState(null);
  const set = (c) => (e) => setF((x) => ({ ...x, [c]: e.target.value }));
  async function salvar(e) {
    e.preventDefault();
    setMsg(null);
    const dims = Object.fromEntries(['unidade', 'produto', 'cliente'].filter((k) => filtros[k]).map((k) => [k, Number(filtros[k])]));
    try {
      await api.post('/relatorios/agendamentos', {
        visao: f.visao, formato: f.formato, frequencia: f.frequencia, filtros: dims,
        destinatarios: f.destinatarios.split(/[,;\s]+/).filter(Boolean),
      });
      setMsg({ ok: true, texto: 'Agendamento criado.' });
      aoCriar();
    } catch (e2) {
      const det = e2.response?.data?.erro?.detalhes;
      setMsg({ ok: false, texto: `${mensagemDeErro(e2)}${det ? ` ${det.join(' ')}` : ''}` });
    }
  }
  return (
    <Cartao titulo="Agendar envio periódico" subtitulo="O período é calculado em cada envio (dia, semana ou mês anterior).">
      <form className="form form-grade" onSubmit={salvar}>
        <label>Visão
          <select className="campo" value={f.visao} onChange={set('visao')}>
            {visoes.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </select>
        </label>
        <label>Formato
          <select className="campo" value={f.formato} onChange={set('formato')}><option value="pdf">PDF</option><option value="xlsx">Excel</option></select>
        </label>
        <label>Frequência
          <select className="campo" value={f.frequencia} onChange={set('frequencia')}>
            <option value="diaria">Diária</option><option value="semanal">Semanal</option><option value="mensal">Mensal</option>
          </select>
        </label>
        <label className="largo">Destinatários (separados por vírgula)
          <input className="campo" type="text" value={f.destinatarios} onChange={set('destinatarios')} required placeholder="nome@empresa.com.br" />
        </label>
        <button type="submit" className="botao">Agendar</button>
        {msg && <p className={`aviso ${msg.ok ? 'aviso-sucesso' : 'aviso-erro'}`}>{msg.texto}</p>}
      </form>
    </Cartao>
  );
}

function Agendamentos({ versao, aoMudar }) {
  const r = useApi('/relatorios/agendamentos', { v: versao }, { ehVazio: (d) => d.length === 0 });
  const cancelar = async (id) => { await api.delete(`/relatorios/agendamentos/${id}`); aoMudar(); };
  return (
    <Cartao titulo="Meus agendamentos">
      <EstadoTela {...r} mensagemVazio="Nenhum agendamento." altura={80}>
        {r.dados && (
          <TabelaDetalhe buscavel={false} linhas={r.dados} colunas={[
            { chave: 'visao', titulo: 'Visão' },
            { chave: 'formato', titulo: 'Formato' },
            { chave: 'frequencia', titulo: 'Frequência' },
            { chave: 'destinatarios', titulo: 'Destinatários', render: (l) => l.destinatarios.join(', ') },
            { chave: 'ativo', titulo: 'Situação', render: (l) => (l.ativo
              ? <button type="button" className="botao-link" onClick={() => cancelar(l.id)}>Cancelar</button>
              : 'Cancelado') },
          ]} />
        )}
      </EstadoTela>
    </Cartao>
  );
}

function Historico({ versao }) {
  const r = useApi('/relatorios/historico', { v: versao }, { ehVazio: (d) => d.length === 0 });
  return (
    <Cartao largo titulo="Histórico de relatórios (RF-R04)">
      <EstadoTela {...r} mensagemVazio="Nenhum relatório gerado ainda." altura={80}>
        {r.dados && (
          <TabelaDetalhe linhas={r.dados} colunas={[
            { chave: 'criado_em', titulo: 'Data', render: (l) => dataHora(l.criado_em) },
            { chave: 'usuario', titulo: 'Usuário' },
            { chave: 'visao', titulo: 'Visão' },
            { chave: 'formato', titulo: 'Formato' },
            { chave: 'parametros', titulo: 'Parâmetros', render: (l) => (l.parametros.inicio ? periodo(l.parametros) : JSON.stringify(l.parametros)) },
            { chave: 'origem', titulo: 'Origem' },
            { chave: 'status', titulo: 'Entrega' },
          ]} />
        )}
      </EstadoTela>
    </Cartao>
  );
}

export default function Relatorios() {
  const { podeVer, pode } = useSessao();
  const [versao, setVersao] = useState(0);
  const atualizar = () => setVersao((v) => v + 1);
  const visoes = VISOES.filter(([, , modulo]) => !modulo || podeVer(modulo));
  return (
    <>
      <div className="pagina-topo"><h1>Relatórios</h1></div>
      <div className="grade">
        {pode('exportar') ? (
          <>
            <Exportar visoes={visoes} aoGerar={atualizar} />
            <Agendar visoes={visoes} aoCriar={atualizar} />
            <Agendamentos versao={versao} aoMudar={atualizar} />
          </>
        ) : (
          <div className="cartao estado estado-negado">Seu perfil não pode exportar ou agendar relatórios.</div>
        )}
        <Historico versao={versao} />
      </div>
    </>
  );
}
