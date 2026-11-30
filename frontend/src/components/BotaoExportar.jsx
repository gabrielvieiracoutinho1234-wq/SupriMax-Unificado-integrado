// Exporta a visão atual (com os filtros da tela) em PDF ou Excel.
import { useState } from 'react';
import { api, mensagemDeErro, paramsDosFiltros } from '../api/client';
import { useFiltros } from '../contexto/Filtros';
import { useSessao } from '../contexto/Sessao';

export async function baixar(visao, formato, filtros) {
  const r = await api.post('/relatorios/exportar', { visao, formato, filtros: paramsDosFiltros(filtros) }, { responseType: 'blob' });
  const nome = /filename="([^"]+)"/.exec(r.headers['content-disposition'] || '')?.[1] || `painel_${visao}.${formato}`;
  const url = URL.createObjectURL(r.data);
  const a = document.createElement('a');
  a.href = url; a.download = nome; a.click();
  URL.revokeObjectURL(url);
}

export default function BotaoExportar({ visao }) {
  const { filtros } = useFiltros();
  const { pode } = useSessao();
  const [ocupado, setOcupado] = useState(null);
  const [erro, setErro] = useState(null);
  if (!pode('exportar')) return null;

  const exportar = async (formato) => {
    setOcupado(formato); setErro(null);
    try { await baixar(visao, formato, filtros); } catch (e) {
      // resposta de erro vem como blob; extrai a mensagem
      try { setErro(JSON.parse(await e.response.data.text()).erro.mensagem); } catch { setErro(mensagemDeErro(e)); }
    } finally { setOcupado(null); }
  };

  return (
    <div className="exportar">
      <button type="button" className="botao botao-secundario" disabled={!!ocupado} onClick={() => exportar('pdf')}>{ocupado === 'pdf' ? 'Gerando…' : 'PDF'}</button>
      <button type="button" className="botao botao-secundario" disabled={!!ocupado} onClick={() => exportar('xlsx')}>{ocupado === 'xlsx' ? 'Gerando…' : 'Excel'}</button>
      {erro && <span className="erro-inline">{erro}</span>}
    </div>
  );
}
