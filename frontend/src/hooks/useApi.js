// Busca dados da API e devolve o estado da tela (seção 8.2 do PDF):
// carregando | ok | vazio | erro | negado. `recarregar` atende o botão "Tentar novamente".
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, mensagemDeErro } from '../api/client';

export function useApi(url, params = {}, { ehVazio, ativo = true } = {}) {
  const [estado, setEstado] = useState('carregando');
  const [resposta, setResposta] = useState({ dados: null, meta: null });
  const [erro, setErro] = useState(null);
  const chave = JSON.stringify(params);
  const ultimo = useRef(0);

  const carregar = useCallback(async () => {
    if (!ativo || !url) return;
    const id = ++ultimo.current; // ignora respostas de requisições antigas
    setEstado('carregando');
    try {
      const r = await api.get(url, { params: JSON.parse(chave) });
      if (id !== ultimo.current) return;
      setResposta({ dados: r.data.dados, meta: r.data.meta || null });
      setEstado(ehVazio && ehVazio(r.data.dados) ? 'vazio' : 'ok');
    } catch (e) {
      if (id !== ultimo.current) return;
      setErro(mensagemDeErro(e));
      setEstado(e.response?.status === 403 ? 'negado' : 'erro');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, chave, ativo]);

  useEffect(() => { carregar(); }, [carregar]);

  return { ...resposta, estado, erro, recarregar: carregar };
}
