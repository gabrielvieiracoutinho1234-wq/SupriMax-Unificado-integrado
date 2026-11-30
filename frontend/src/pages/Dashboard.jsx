// Dashboard inicial (RF-IA05, RF-IA06): KPIs gerais, resumo do dia e alertas ativos.
import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useFiltros } from '../contexto/Filtros';
import { useSessao } from '../contexto/Sessao';
import { paramsDosFiltros } from '../api/client';
import EstadoTela from '../components/EstadoTela';
import Cartao from '../components/Cartao';
import KpiCard from '../components/KpiCard';
import GraficoLinha from '../components/GraficoLinha';
import AlertasBanner from '../components/AlertasBanner';
import { periodo, ROTULOS_STATUS } from '../utils/formato';

const TIPO_KPI = { 'R$': 'moeda', '%': 'pct', un: 'numero', itens: 'numero' };

function Resumo() {
  const [tipo, setTipo] = useState('diario');
  const r = useApi('/ia/resumo', { tipo });
  const d = r.dados;
  return (
    <Cartao largo titulo={tipo === 'diario' ? 'Resumo do dia' : 'Resumo da semana'}
      subtitulo={d ? `${periodo(d.periodo)} comparado a ${periodo(d.comparadoCom)}` : undefined}
      acoes={(
        <div className="alternador" role="group" aria-label="Tipo de resumo">
          <button type="button" className={tipo === 'diario' ? 'ativo' : ''} onClick={() => setTipo('diario')}>Diário</button>
          <button type="button" className={tipo === 'semanal' ? 'ativo' : ''} onClick={() => setTipo('semanal')}>Semanal</button>
        </div>
      )}>
      <EstadoTela {...r}>
        {d && (
          <>
            <div className="kpis">
              {d.kpis.map((k) => (
                <KpiCard key={k.indicador} titulo={k.indicador} valor={k.valor} tipo={TIPO_KPI[k.unidade] || 'numero'}
                  variacao={k.variacao}
                  detalhe={k.projecao !== undefined ? `Projeção ${k.projecao?.toLocaleString('pt-BR')}% · ${ROTULOS_STATUS[k.status]}` : undefined}
                  destaque={k.status === 'abaixo_do_ritmo' ? 'alerta' : undefined} />
              ))}
            </div>
            <p className="texto-resumo">{d.texto}</p>
            <p className="rodape-dados">{d.observacao}</p>
          </>
        )}
      </EstadoTela>
    </Cartao>
  );
}

function ReceitaPeriodo() {
  const { filtros } = useFiltros();
  const r = useApi('/vendas/receita', paramsDosFiltros(filtros), { ehVazio: (d) => d.vendas === 0 });
  return (
    <Cartao largo titulo="Receita no período" meta={r.meta}>
      <EstadoTela {...r}>
        {r.dados && <GraficoLinha dados={r.dados.serie} x="periodo" series={[{ chave: 'receita', nome: 'Receita' }]} />}
      </EstadoTela>
    </Cartao>
  );
}

export default function Dashboard() {
  const { podeVer } = useSessao();
  return (
    <div className="grade">
      <Resumo />
      <AlertasBanner />
      {podeVer('vendas') && <ReceitaPeriodo />}
    </div>
  );
}
