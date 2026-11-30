// Layout geral (PDF 8.1): navegação lateral, filtros globais no topo,
// conteúdo analítico e chat em drawer. A navegação não depende do chat.
import { NavLink, Outlet } from 'react-router-dom';
import { useState } from 'react';
import { useSessao } from '../contexto/Sessao';
import FiltrosGlobais from './FiltrosGlobais';
import ChatDrawer from './ChatDrawer';
import { BotaoTema } from '../contexto/Tema';

export default function Layout() {
  const { usuario, sair, podeVer, pode } = useSessao();
  const [menu, setMenu] = useState(false);
  const itens = [
    ['/', 'Início', true],
    ['/vendas', 'Vendas', podeVer('vendas')],
    ['/estoque', 'Estoque', podeVer('estoque')],
    ['/solicitacoes', 'Solicitações', podeVer('solicitacoes')],
    ['/metas', 'Metas', podeVer('metas')],
    ['/alertas', 'Alertas', true],
    ['/relatorios', 'Relatórios', true],
  ].filter(([, , visivel]) => visivel);

  return (
    <div className="app">
      <aside className={`menu${menu ? ' menu-aberto' : ''}`}>
        <div className="marca"><span className="marca-simbolo">S</span><span>SupriMax<small>Painel gerencial</small></span></div>
        <nav onClick={() => setMenu(false)}>
          {itens.map(([para, rotulo]) => (
            <NavLink key={para} to={para} end={para === '/'} className={({ isActive }) => `menu-item${isActive ? ' ativo' : ''}`}>{rotulo}</NavLink>
          ))}
        </nav>
        <div className="menu-usuario">
          <strong>{usuario.nome}</strong>
          <span>{usuario.permissoes.nome}</span>
          <button type="button" className="botao-link" onClick={sair}>Sair</button>
        </div>
      </aside>
      <div className="principal">
        <header className="topo">
          <button type="button" className="botao-menu" onClick={() => setMenu((m) => !m)} aria-label="Abrir menu">☰</button>
          <FiltrosGlobais />
          <BotaoTema />
        </header>
        <main className="conteudo">
          <Outlet />
        </main>
      </div>
      {pode('ia') && <ChatDrawer />}
    </div>
  );
}
