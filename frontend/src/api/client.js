// Cliente HTTP: envia o token do usuário em toda requisição.
import axios from 'axios';

const CHAVE_TOKEN = 'painel_token';

export const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || ''}/api`,
  timeout: 30000,
});

export const obterToken = () => sessionStorage.getItem(CHAVE_TOKEN);
export const salvarToken = (t) => sessionStorage.setItem(CHAVE_TOKEN, t);
export const limparToken = () => sessionStorage.removeItem(CHAVE_TOKEN);

api.interceptors.request.use((config) => {
  const token = obterToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Sessão expirada: limpa o token e volta para o login.
api.interceptors.response.use(
  (r) => r,
  (erro) => {
    if (erro.response?.status === 401 && !erro.config.url.includes('/auth/')) {
      limparToken();
      window.location.assign('/login');
    }
    return Promise.reject(erro);
  },
);

/** Converte filtros globais em query string, sem campos vazios. */
export function paramsDosFiltros(filtros, extra = {}) {
  return Object.fromEntries(Object.entries({ ...filtros, ...extra }).filter(([, v]) => v !== '' && v !== undefined && v !== null));
}

/** Mensagem amigável a partir de um erro do axios. */
export function mensagemDeErro(erro) {
  return erro.response?.data?.erro?.mensagem || (erro.code === 'ECONNABORTED' ? 'A consulta demorou demais.' : 'Não foi possível falar com o servidor.');
}
