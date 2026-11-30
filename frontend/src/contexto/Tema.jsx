import { createContext, useContext, useEffect, useState } from 'react';

const TemaCtx = createContext(null);
const CHAVE = 'suprimax_tema';

export function TemaProvider({ children }) {
  const [escuro, setEscuro] = useState(() => {
    try { return localStorage.getItem(CHAVE) === 'escuro'; } catch { return false; }
  });
  useEffect(() => {
    document.documentElement.dataset.tema = escuro ? 'escuro' : 'claro';
    try { localStorage.setItem(CHAVE, escuro ? 'escuro' : 'claro'); } catch { /* Navegação privada pode bloquear armazenamento. */ }
  }, [escuro]);
  return <TemaCtx.Provider value={{ escuro, alternar: () => setEscuro((v) => !v) }}>{children}</TemaCtx.Provider>;
}

export function BotaoTema() {
  const { escuro, alternar } = useContext(TemaCtx);
  return <button type="button" className="botao-tema" onClick={alternar} aria-pressed={escuro}>
    <span aria-hidden="true">{escuro ? '☀' : '☾'}</span> {escuro ? 'Modo claro' : 'Modo noturno'}
  </button>;
}
