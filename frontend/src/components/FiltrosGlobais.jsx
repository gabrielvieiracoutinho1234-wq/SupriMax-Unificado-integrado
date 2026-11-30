// Filtros globais no topo: período (com atalhos), unidade, produto e cliente.
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useFiltros } from '../contexto/Filtros';

function somarDias(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function atalhos(hoje) {
  const [a, m] = hoje.split('-').map(Number);
  const iniMesPassado = new Date(Date.UTC(a, m - 2, 1)).toISOString().slice(0, 10);
  const fimMesPassado = new Date(Date.UTC(a, m - 1, 0)).toISOString().slice(0, 10);
  return [
    ['Este mês', `${hoje.slice(0, 8)}01`, hoje],
    ['Mês passado', iniMesPassado, fimMesPassado],
    ['Últimos 30 dias', somarDias(hoje, -30), somarDias(hoje, -1)],
    ['Este ano', `${hoje.slice(0, 4)}-01-01`, hoje],
  ];
}

export default function FiltrosGlobais() {
  const { filtros, setFiltros, hoje } = useFiltros();
  const [dim, setDim] = useState({ unidades: [], produtos: [], clientes: [] });

  useEffect(() => {
    api.get('/dimensoes').then((r) => setDim(r.data.dados)).catch(() => {});
  }, []);

  const mudar = (campo) => (e) => setFiltros((f) => ({ ...f, [campo]: e.target.value }));
  const mudarData = (campo) => (e) => { if (e.target.value) setFiltros((f) => ({ ...f, [campo]: e.target.value })); };

  return (
    <div className="filtros" role="search" aria-label="Filtros globais">
      <div className="filtros-atalhos">
        {atalhos(hoje).map(([rotulo, inicio, fim]) => (
          <button key={rotulo} type="button"
            className={`chip${filtros.inicio === inicio && filtros.fim === fim ? ' chip-ativo' : ''}`}
            onClick={() => setFiltros((f) => ({ ...f, inicio, fim }))}>{rotulo}</button>
        ))}
      </div>
      <label>De <input className="campo" type="date" value={filtros.inicio} max={filtros.fim} onChange={mudarData('inicio')} /></label>
      <label>Até <input className="campo" type="date" value={filtros.fim} min={filtros.inicio} max={hoje} onChange={mudarData('fim')} /></label>
      <label>Unidade
        <select className="campo" value={filtros.unidade} onChange={mudar('unidade')}>
          <option value="">Todas</option>
          {dim.unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
        </select>
      </label>
      <label>Produto
        <select className="campo" value={filtros.produto} onChange={mudar('produto')}>
          <option value="">Todos</option>
          {dim.produtos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
      </label>
      {dim.clientes.length > 0 && (
        <label>Cliente
          <select className="campo" value={filtros.cliente} onChange={mudar('cliente')}>
            <option value="">Todos</option>
            {dim.clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}
