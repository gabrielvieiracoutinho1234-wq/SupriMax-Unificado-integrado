// Vendas: RF-V01 a RF-V06.
import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useFiltros } from '../contexto/Filtros';
import { paramsDosFiltros } from '../api/client';
import EstadoTela from '../components/EstadoTela';
import Cartao from '../components/Cartao';
import KpiCard from '../components/KpiCard';
import GraficoLinha from '../components/GraficoLinha';
import GraficoBarra from '../components/GraficoBarra';
import TabelaDetalhe from '../components/TabelaDetalhe';
import BotaoExportar from '../components/BotaoExportar';
import { periodo, ROTULOS_STATUS } from '../utils/formato';

function Receita({ p }) {
  const r = useApi('/vendas/receita', p, { ehVazio: (d) => d.vendas === 0 });
  const d = r.dados;
  return (
    <Cartao largo titulo="Receita (RF-V01)" meta={r.meta}>
      <EstadoTela {...r}>
        {d && (
          <>
            <div className="kpis">
              <KpiCard titulo="Receita" valor={d.receita} variacao={d.variacaoPercentual} detalhe={`vs ${periodo(d.periodoAnterior)}`} />
              <KpiCard titulo="Vendas" valor={d.vendas} tipo="numero" />
              <KpiCard titulo="Ticket médio" valor={d.ticketMedio} />
              <KpiCard titulo="Acumulado no mês" valor={d.acumuladoMes} />
              <KpiCard titulo="Acumulado no ano" valor={d.acumuladoAno} />
            </div>
            <GraficoLinha dados={d.serie} x="periodo" series={[{ chave: 'receita', nome: 'Receita' }]} />
          </>
        )}
      </EstadoTela>
    </Cartao>
  );
}

function Comparacao({ p }) {
  const r = useApi('/vendas/comparacao', p);
  const d = r.dados;
  return (
    <Cartao largo titulo="Comparação de períodos (RF-V03)" meta={r.meta}
      subtitulo={d ? `Anterior: ${periodo(d.anterior)} · Ano anterior: ${periodo(d.anoAnterior)}` : undefined}>
      <EstadoTela {...r}>
        {d && (
          <>
            <div className="kpis">
              <KpiCard titulo="Período atual" valor={d.atual.receita} />
              <KpiCard titulo="Período anterior" valor={d.anterior.receita} variacao={d.variacaoAnterior} detalhe="variação do atual" />
              <KpiCard titulo="Mesmo período do ano anterior" valor={d.anoAnterior.receita} variacao={d.variacaoAnoAnterior} detalhe="variação do atual" />
            </div>
            <GraficoLinha dados={d.serie} x="periodo"
              series={[{ chave: 'atual', nome: 'Atual' }, { chave: 'anoAnterior', nome: 'Ano anterior', tracejado: true }]} />
          </>
        )}
      </EstadoTela>
    </Cartao>
  );
}

function RankingProdutos({ p }) {
  const [ordem, setOrdem] = useState('receita');
  const r = useApi('/vendas/ranking-produtos', { ...p, ordem, limite: 10 }, { ehVazio: (d) => d.itens.length === 0 });
  return (
    <Cartao titulo="Top produtos (RF-V04)" meta={r.meta} acoes={(
      <div className="alternador" role="group" aria-label="Ordenar por">
        <button type="button" className={ordem === 'receita' ? 'ativo' : ''} onClick={() => setOrdem('receita')}>Receita</button>
        <button type="button" className={ordem === 'volume' ? 'ativo' : ''} onClick={() => setOrdem('volume')}>Volume</button>
      </div>
    )}>
      <EstadoTela {...r}>
        {r.dados && (
          <GraficoBarra dados={r.dados.itens} x="nome" tipo={ordem === 'receita' ? 'moeda' : 'numero'}
            series={[{ chave: ordem, nome: ordem === 'receita' ? 'Receita' : 'Volume' }]} />
        )}
      </EstadoTela>
    </Cartao>
  );
}

function RankingClientes({ p }) {
  const r = useApi('/vendas/ranking-clientes', { ...p, limite: 20 }, { ehVazio: (d) => d.itens.length === 0 });
  return (
    <Cartao titulo="Ranking de clientes (RF-V05)" meta={r.meta}>
      <EstadoTela {...r}>
        {r.dados && (
          <TabelaDetalhe linhas={r.dados.itens} colunas={[
            { chave: 'posicao', titulo: '#', tipo: 'numero' },
            { chave: 'nome', titulo: 'Cliente' },
            { chave: 'receita', titulo: 'Receita', tipo: 'moeda' },
            { chave: 'compras', titulo: 'Compras', tipo: 'numero' },
            { chave: 'ticketMedio', titulo: 'Ticket médio', tipo: 'moeda' },
            { chave: 'participacao', titulo: 'Part.', tipo: 'pct' },
          ]} />
        )}
      </EstadoTela>
    </Cartao>
  );
}

function Propostas({ p }) {
  const r = useApi('/vendas/propostas', p, { ehVazio: (d) => d.total === 0 });
  const d = r.dados;
  return (
    <Cartao titulo="Propostas por status (RF-V02)" meta={r.meta}>
      <EstadoTela {...r}>
        {d && (
          <>
            {d.observacao && <p className="aviso aviso-info">{d.observacao}</p>}
            <GraficoBarra horizontal={false} dados={d.porStatus.map((s) => ({ ...s, status: ROTULOS_STATUS[s.status] }))}
              x="status" series={[{ chave: 'valor', nome: 'Valor' }]} altura={220} />
            <TabelaDetalhe buscavel={false} chave="status" linhas={d.porStatus} colunas={[
              { chave: 'status', titulo: 'Status', tipo: 'status' },
              { chave: 'quantidade', titulo: 'Qtde', tipo: 'numero' },
              { chave: 'valor', titulo: 'Valor', tipo: 'moeda' },
              { chave: 'probabilidadeMedia', titulo: 'Prob. média', tipo: 'pct' },
              { chave: 'valorPonderado', titulo: 'Valor ponderado', tipo: 'moeda' },
            ]} />
          </>
        )}
      </EstadoTela>
    </Cartao>
  );
}

function Sazonalidade({ p }) {
  const r = useApi('/vendas/sazonalidade', p, { ehVazio: (d) => d.historico.length === 0 });
  const d = r.dados;
  let serie = [];
  if (d) {
    serie = d.historico.map((h) => ({ mes: h.mes, valor: h.valor }));
    if (d.suficiente && serie.length) {
      serie[serie.length - 1] = { ...serie[serie.length - 1], previsto: serie[serie.length - 1].valor };
      serie = serie.concat(d.projecao.map((x) => ({ mes: x.mes, previsto: x.previsto, faixaMin: x.faixaMin, faixaMax: x.faixaMax })));
    }
  }
  return (
    <Cartao largo titulo="Sazonalidade e projeção (RF-V06)" meta={r.meta}
      subtitulo="A linha tracejada é previsão, com faixa de confiança de 95%.">
      <EstadoTela {...r}>
        {d && (
          <>
            {!d.suficiente && <p className="aviso aviso-atencao">Sem base para projeção: {d.motivo}</p>}
            <GraficoLinha dados={serie} x="mes" faixa={d.suficiente ? { min: 'faixaMin', max: 'faixaMax' } : null}
              series={[{ chave: 'valor', nome: 'Receita mensal' }, { chave: 'previsto', nome: 'Previsão', tracejado: true, cor: '#8b5cf6' }]} />
          </>
        )}
      </EstadoTela>
    </Cartao>
  );
}

export default function Vendas() {
  const { filtros } = useFiltros();
  const p = paramsDosFiltros(filtros);
  return (
    <>
      <div className="pagina-topo">
        <h1>Vendas</h1>
        <BotaoExportar visao="vendas" />
      </div>
      <div className="grade">
        <Receita p={p} />
        <Comparacao p={p} />
        <RankingProdutos p={p} />
        <Propostas p={p} />
        <RankingClientes p={p} />
        <Sazonalidade p={p} />
      </div>
    </>
  );
}
