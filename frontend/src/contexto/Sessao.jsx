// Sessão do usuário: token, perfil e permissões (vindas da API).
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, obterToken, salvarToken, limparToken } from '../api/client';

const SessaoCtx = createContext(null);

export function SessaoProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [carregando, setCarregando] = useState(!!obterToken());

  const carregarUsuario = useCallback(async () => {
    if (!obterToken()) { setUsuario(null); setCarregando(false); return; }
    try {
      const r = await api.get('/auth/eu');
      setUsuario(r.data.dados);
    } catch {
      limparToken();
      setUsuario(null);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { carregarUsuario(); }, [carregarUsuario]);

  const entrar = async (token) => {
    salvarToken(token);
    setCarregando(true);
    await carregarUsuario();
  };
  const sair = () => { limparToken(); setUsuario(null); };

  const podeVer = (modulo) => !!usuario?.permissoes.modulos.includes(modulo);
  const pode = (acao) => usuario?.permissoes[acao] === true;
  const podeConfigurar = (item) => !!usuario?.permissoes.configurar.includes(item);

  return (
    <SessaoCtx.Provider value={{ usuario, carregando, entrar, sair, podeVer, pode, podeConfigurar }}>
      {children}
    </SessaoCtx.Provider>
  );
}

export const useSessao = () => useContext(SessaoCtx);
