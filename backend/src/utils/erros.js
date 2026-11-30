// Erro padronizado da API: o handler em app.js converte em JSON { erro: { codigo, mensagem } }.
class ErroApi extends Error {
  constructor(status, codigo, mensagem, detalhes) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
    this.detalhes = detalhes;
  }
}

const naoAutenticado = (msg = 'Sessão inválida ou expirada.') => new ErroApi(401, 'nao_autenticado', msg);
const acessoNegado = (msg = 'Seu perfil não tem permissão para este recurso.') => new ErroApi(403, 'acesso_negado', msg);
const requisicaoInvalida = (msg, detalhes) => new ErroApi(400, 'requisicao_invalida', msg, detalhes);
const naoEncontrado = (msg = 'Recurso não encontrado.') => new ErroApi(404, 'nao_encontrado', msg);

module.exports = { ErroApi, naoAutenticado, acessoNegado, requisicaoInvalida, naoEncontrado };
