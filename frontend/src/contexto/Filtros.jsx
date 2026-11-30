// Filtros globais compartilhados por todas as páginas e pelo chat.
import { createContext, useContext, useMemo, useState } from 'react';

const FiltrosCtx = createContext(null);

const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

export function FiltrosProvider({ children }) {
  const h = hoje();
  const [filtros, setFiltros] = useState({ inicio: `${h.slice(0, 8)}01`, fim: h, unidade: '', produto: '', cliente: '' });
  const valor = useMemo(() => ({ filtros, setFiltros, hoje: h }), [filtros, h]);
  return <FiltrosCtx.Provider value={valor}>{children}</FiltrosCtx.Provider>;
}

export const useFiltros = () => useContext(FiltrosCtx);
