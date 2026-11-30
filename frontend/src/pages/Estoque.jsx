// Estoque: RF-E01 a RF-E05.
import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useFiltros } from '../contexto/Filtros';
import { paramsDosFiltros } from '../api/client';
import EstadoTela from '../components/EstadoTela';
import Cartao from '../components/Cartao';
import KpiCard from '../components/KpiCard';
import GraficoBarra from '../components/GraficoBarra';
import GraficoLinha from '../components/GraficoLinha';
import TabelaDetalhe from '../components/TabelaDetalhe';
import BotaoExportar from '../components/BotaoExportar';
import { numero, data } from '../utils/formato';

function Niveis({ p }) {
  const r = useApi('/estoque/niveis', p, { ehVazio: (d) => d.totalItens === 0 });
  const d = r.dados;
  return (
    <Cartao largo titulo="Níveis de estoque (RF-E01)" meta={r.meta}
      subtitulo={d ? `${numero(d.abaixoMinimo)} de ${numero(d.totalItens)} posições abaixo do mínimo` : undefined}>
      <EstadoTela {...r}>
        {d && (
          <TabelaDetalhe linhas={d.itens.map((i) => ({ ...i, chaveLinha: `${i.produto_id}-${i.unidade_id}` }))} chave="chaveLinha" colunas={[
            { chave: 'produto', titulo: 'Produto' },
            { chave: 'unidade', titulo: 'Unidade' },
            { chave: 'saldo', titulo: 'Saldo', tipo: 'numero' },
            { chave: 'minimo', titulo: 'Mínimo', tipo: 'numero' },
            { chave: 'maximo', titulo: 'Máximo', tipo: 'numero' },
            { chave: 'valor', titulo: 'Valor', tipo: 'moeda' },
            { chave: 'status', titulo: 'Situação', tipo: 'status' },
          ]} />
        )}
      </EstadoTela>
    </Cartao>
  );
}

function BaixaRotatividade({ p }) {
  const [dias, setDias] = useState(90);
  const r = useApi('/estoque/baixa-rotatividade', { ...p, dias }, { ehVazio: (d) => d.itens.length === 0 });
  return (
    <Cartao titulo="Baixa rotatividade (RF-E02)" meta={r.meta} acoes={(
      <label className="rotulo-inline">Sem saída há mais de
        <select className="campo" value={dias} onChange={(e) => setDias(Number(e.target.value))}>
          {[30, 60, 90, 120, 180].map((n) => <option key={n} value={n}>{n} dias</option>)}
        </select>
      </label>
    )}>
      <EstadoTela {...r} mensagemVazio="Nenhum item parado com essa regra.">
        {r.dados && (
          <>
            <KpiCard titulo="Valor parado" valor={r.dados.valorParadoTotal} />
            <TabelaDetalhe linhas={r.dados.itens.map((i) => ({ ...i, k: `${i.produto_id}-${i.unidade_id}` }))} chave="k" colunas={[
              { chave: 'produto', titulo: 'Produto' },
              { chave: 'unidade', titulo: 'Unidade' },
              { chave: 'ultimaSaida', titulo: 'Última saída', tipo: 'data' },
              { chave: 'diasSemSaida', titulo: 'Dias', tipo: 'numero' },
              { chave: 'valorParado', titulo: 'Valor parado', tipo: 'moeda' },
            ]} />
          </>
        )}
      </EstadoTela>
    </Cartao>
  );
}

function Previsao({ p }) {
  const [horizonte, setHorizonte] = useState(30);
  const r = useApi('/estoque/previsao', { ...p, horizonte }, { ehVazio: (d) => d.itens.length === 0 });
  const com = r.dados?.itens.filter((i) => i.suficiente) || [];
  const sem = r.dados?.itens.filter((i) => !i.suficiente) || [];
  return (
    <Cartao largo titulo="Previsão de demanda (RF-E03)" meta={r.meta}
      subtitulo="Previsão por média móvel de 6 meses. Não é dado observado." acoes={(
        <div className="alternador" role="group" aria-label="Horizonte">
          {[30, 60, 90].map((h) => (
            <button key={h} type="button" className={horizonte === h ? 'ativo' : ''} onClick={() => setHorizonte(h)}>{h} dias</button>
          ))}
        </div>
      )}>
      <EstadoTela {...r}>
        {r.dados && (
          <>
            {!com.length && <p className="aviso aviso-atencao">Sem histórico suficiente para projeção.</p>}
            {com.length > 0 && (
              <GraficoBarra dados={com} x="produto" tipo="numero"
                series={[{ chave: 'previsto', nome: `Demanda prevista (${horizonte} dias)` }, { chave: 'saldo', nome: 'Saldo atual', cor: '#94a3b8' }]} />
            )}
            <TabelaDetalhe linhas={com} chave="produto_id" colunas={[
              { chave: 'produto', titulo: 'Produto' },
              { chave: 'previsto', titulo: 'Previsto', tipo: 'numero' },
              { chave: 'faixaMin', titulo: 'Faixa mín.', tipo: 'numero' },
              { chave: 'faixaMax', titulo: 'Faixa máx.', tipo: 'numero' },
              { chave: 'saldo', titulo: 'Saldo', tipo: 'numero' },
              { chave: 'riscoRuptura', titulo: 'Risco de ruptura', render: (l) => (l.riscoRuptura ? <span className="selo selo-abaixo_minimo">Sim</span> : 'Não') },
            ]} />
            {sem.length > 0 && <p className="rodape-dados">{sem.length} produtos sem histórico suficiente: {sem.map((s) => s.produto).join(', ')}.</p>}
          </>
        )}
      </EstadoTela>
    </Cartao>
  );
}

function Giro({ p }) {
  const r = useApi('/estoque/giro', p, { ehVazio: (d) => d.itens.length === 0 });
  return (
    <Cartao largo titulo="Giro e cobertura (RF-E04)" meta={r.meta}>
      <EstadoTela {...r}>
        {r.dados && (
          <div className="duas-colunas">
            <TabelaDetalhe linhas={r.dados.itens} chave="produto_id" colunas={[
              { chave: 'produto', titulo: 'Produto' },
              { chave: 'saidasPeriodo', titulo: 'Saídas', tipo: 'numero' },
              { chave: 'estoqueMedio', titulo: 'Estoque médio', tipo: 'numero' },
              { chave: 'giro', titulo: 'Giro', tipo: 'decimal' },
              { chave: 'coberturaDias', titulo: 'Cobertura (dias)', tipo: 'numero' },
            ]} />
            <div>
              <h3 className="titulo-secundario">Histórico mensal do giro</h3>
              <GraficoLinha dados={r.dados.historico} x="mes" tipo="decimal" series={[{ chave: 'giro', nome: 'Giro' }]} altura={240} />
            </div>
          </div>
        )}
      </EstadoTela>
    </Cartao>
  );
}

function Capital({ p }) {
  const [reducao, setReducao] = useState(10);
  const r = useApi('/estoque/capital-imobilizado', { ...p, reducao }, { ehVazio: (d) => d.total === 0 });
  const s = r.dados?.simulacao;
  return (
    <Cartao titulo="Capital imobilizado (RF-E05)" meta={r.meta}>
      <EstadoTela {...r}>
        {r.dados && (
          <>
            <div className="kpis">
              <KpiCard titulo="Capital em estoque" valor={r.dados.total} />
              <KpiCard titulo={`Liberado com ${s.percentual}% de redução`} valor={s.capitalLiberado} destaque="positivo" />
            </div>
            <label className="rotulo-inline">Simular redução do excedente:
              <input type="range" min={0} max={50} step={5} value={reducao} onChange={(e) => setReducao(Number(e.target.value))} /> {reducao}%
            </label>
            <p className="rodape-dados">{r.dados.regraSimulacao}</p>
            <GraficoBarra dados={r.dados.porCategoria} x="categoria" series={[{ chave: 'valor', nome: 'Valor' }]} />
          </>
        )}
      </EstadoTela>
    </Cartao>
  );
}

export default function Estoque() {
  const { filtros } = useFiltros();
  const p = paramsDosFiltros(filtros);
  return (
    <>
      <div className="pagina-topo">
        <h1>Estoque</h1>
        <span className="subtitulo">Posição atual em {data(filtros.fim)}; giro e previsão usam o período filtrado.</span>
        <BotaoExportar visao="estoque" />
      </div>
      <div className="grade">
        <Niveis p={p} />
        <BaixaRotatividade p={p} />
        <Capital p={p} />
        <Previsao p={p} />
        <Giro p={p} />
      </div>
    </>
  );
}
