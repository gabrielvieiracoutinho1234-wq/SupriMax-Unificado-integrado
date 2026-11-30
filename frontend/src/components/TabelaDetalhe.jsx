// Tabela com ordenação (clique no cabeçalho), filtro de texto e paginação.
import { useMemo, useState } from 'react';
import { formatar, ROTULOS_STATUS } from '../utils/formato';

export default function TabelaDetalhe({ colunas, linhas, porPagina = 10, buscavel = true, chave = 'id' }) {
  const [ordem, setOrdem] = useState({ coluna: null, asc: true });
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(1);

  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    let r = termo
      ? linhas.filter((l) => colunas.some((c) => String(l[c.chave] ?? '').toLowerCase().includes(termo)))
      : linhas;
    if (ordem.coluna) {
      r = [...r].sort((a, b) => {
        const va = a[ordem.coluna]; const vb = b[ordem.coluna];
        if (va === vb) return 0;
        if (va === null || va === undefined) return 1;
        if (vb === null || vb === undefined) return -1;
        const cmp = typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb), 'pt-BR');
        return ordem.asc ? cmp : -cmp;
      });
    }
    return r;
  }, [linhas, colunas, busca, ordem]);

  const paginas = Math.max(1, Math.ceil(filtradas.length / porPagina));
  const atual = Math.min(pagina, paginas);
  const visiveis = filtradas.slice((atual - 1) * porPagina, atual * porPagina);

  const ordenar = (c) => setOrdem((o) => ({ coluna: c, asc: o.coluna === c ? !o.asc : false }));

  return (
    <div className="tabela-wrap">
      {buscavel && linhas.length > porPagina && (
        <input className="campo campo-busca" type="search" placeholder="Filtrar…" value={busca}
          onChange={(e) => { setBusca(e.target.value); setPagina(1); }} aria-label="Filtrar tabela" />
      )}
      <div className="tabela-rolagem">
        <table className="tabela">
          <thead>
            <tr>
              {colunas.map((c) => (
                <th key={c.chave} className={c.tipo && c.tipo !== 'texto' && c.tipo !== 'status' ? 'num' : ''}
                  aria-sort={ordem.coluna === c.chave ? (ordem.asc ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" onClick={() => ordenar(c.chave)}>
                    {c.titulo}{ordem.coluna === c.chave ? (ordem.asc ? ' ↑' : ' ↓') : ''}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visiveis.map((l, i) => (
              <tr key={l[chave] ?? i}>
                {colunas.map((c) => (
                  <td key={c.chave} className={c.tipo && c.tipo !== 'texto' && c.tipo !== 'status' ? 'num' : ''}>
                    {c.tipo === 'status'
                      ? <span className={`selo selo-${l[c.chave]}`}>{ROTULOS_STATUS[l[c.chave]] || l[c.chave]}</span>
                      : c.render ? c.render(l) : formatar(l[c.chave], c.tipo)}
                  </td>
                ))}
              </tr>
            ))}
            {!visiveis.length && (
              <tr><td colSpan={colunas.length} className="vazio">Nenhum registro encontrado.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {paginas > 1 && (
        <div className="paginacao">
          <button type="button" className="botao-link" disabled={atual === 1} onClick={() => setPagina(atual - 1)}>Anterior</button>
          <span>Página {atual} de {paginas}</span>
          <button type="button" className="botao-link" disabled={atual === paginas} onClick={() => setPagina(atual + 1)}>Próxima</button>
        </div>
      )}
    </div>
  );
}
