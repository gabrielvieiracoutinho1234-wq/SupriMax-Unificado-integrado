// Rotas e proteção por sessão/perfil.
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SessaoProvider, useSessao } from './contexto/Sessao';
import { FiltrosProvider } from './contexto/Filtros';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Vendas from './pages/Vendas';
import Estoque from './pages/Estoque';
import Metas from './pages/Metas';
import Relatorios from './pages/Relatorios';
import Alertas from './pages/Alertas';
import Solicitacoes from './pages/Solicitacoes';

function Protegida({ children }) {
  const { usuario, carregando } = useSessao();
  if (carregando) return <div className="estado tela-cheia"><span className="spinner" /> Carregando…</div>;
  if (!usuario) return <Navigate to="/login" replace />;
  return children;
}

function SoModulo({ modulo, children }) {
  const { podeVer } = useSessao();
  return podeVer(modulo) ? children : <div className="estado estado-negado">Seu perfil não tem acesso a este módulo.</div>;
}

export default function App() {
  return (
    <SessaoProvider>
      <FiltrosProvider>
        <HashRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<Protegida><Layout /></Protegida>}>
              <Route index element={<Dashboard />} />
              <Route path="vendas" element={<SoModulo modulo="vendas"><Vendas /></SoModulo>} />
              <Route path="estoque" element={<SoModulo modulo="estoque"><Estoque /></SoModulo>} />
              <Route path="solicitacoes" element={<SoModulo modulo="solicitacoes"><Solicitacoes /></SoModulo>} />
              <Route path="metas" element={<SoModulo modulo="metas"><Metas /></SoModulo>} />
              <Route path="alertas" element={<Alertas />} />
              <Route path="relatorios" element={<Relatorios />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </HashRouter>
      </FiltrosProvider>
    </SessaoProvider>
  );
}
