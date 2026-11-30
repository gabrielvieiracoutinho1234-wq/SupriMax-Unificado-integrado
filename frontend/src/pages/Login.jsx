// Login. Em produção: SSO corporativo (OIDC). Em desenvolvimento: escolha de perfil.
import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api, mensagemDeErro } from '../api/client';
import { useSessao } from '../contexto/Sessao';
import { BotaoTema } from '../contexto/Tema';

export default function Login() {
  const { usuario, entrar } = useSessao();
  const [config, setConfig] = useState(null);
  const [nome, setNome] = useState('');
  const [perfil, setPerfil] = useState('diretor');
  const [erro, setErro] = useState(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    api.get('/auth/config').then((r) => setConfig(r.data)).catch((e) => setErro(mensagemDeErro(e)));
  }, []);

  if (usuario) return <Navigate to="/" replace />;

  async function enviar(e) {
    e.preventDefault();
    setEnviando(true); setErro(null);
    try {
      const r = await api.post('/auth/dev-login', { usuario: nome, perfil });
      await entrar(r.data.token);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="login">
      <div className="login-caixa">
        <div className="login-tema"><BotaoTema /></div>
        <h1>SupriMax</h1>
        <p className="subtitulo">Indicadores de vendas, estoque e metas</p>
        {!config && !erro && <p><span className="spinner" /> Carregando…</p>}
        {config?.modo === 'oidc' && (
          <a className="botao botao-bloco" href={import.meta.env.VITE_OIDC_LOGIN_URL || '#'}>Entrar com login corporativo</a>
        )}
        {config?.modo === 'dev' && (
          <form onSubmit={enviar} className="form">
            <p className="aviso aviso-info">Modo de desenvolvimento: escolha um perfil para testar as permissões.</p>
            <label>Nome <input className="campo" value={nome} onChange={(e) => setNome(e.target.value)} required minLength={2} autoFocus /></label>
            <label>Perfil
              <select className="campo" value={perfil} onChange={(e) => setPerfil(e.target.value)}>
                {config.perfis.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
            </label>
            <button type="submit" className="botao botao-bloco" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
          </form>
        )}
        {erro && <p className="aviso aviso-erro" role="alert">{erro}</p>}
      </div>
    </div>
  );
}
