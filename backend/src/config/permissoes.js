// Matriz de permissões (guia, seção 5.4).
// [PREMISSA] Perfis de exemplo: validar com o professor / organização simulada.
//   modulos:    módulos que o perfil pode VER (telas, endpoints e métricas da IA)
//   exportar:   pode gerar PDF/Excel e agendar envios
//   ia:         pode usar o assistente
//   configurar: o que o perfil pode cadastrar/alterar
const MATRIZ = {
  diretor:        { nome: 'Diretor',          modulos: ['vendas', 'estoque', 'metas', 'solicitacoes'], exportar: true,  ia: true, configurar: [] },
  gerente_vendas: { nome: 'Gerente de vendas', modulos: ['vendas', 'metas', 'solicitacoes'],           exportar: true,  ia: true, configurar: ['metas'] },
  gestor_estoque: { nome: 'Gestor de estoque', modulos: ['estoque'],                   exportar: true,  ia: true, configurar: ['estoque'] },
  analista:       { nome: 'Analista',          modulos: ['vendas', 'estoque', 'solicitacoes'],         exportar: false, ia: true, configurar: [] },
};

const PERFIS = Object.keys(MATRIZ);

function permissoes(perfil) {
  return MATRIZ[perfil] || null;
}

function podeVer(perfil, modulo) {
  const p = permissoes(perfil);
  return !!p && p.modulos.includes(modulo);
}

function podeAcao(perfil, acao) {
  const p = permissoes(perfil);
  return !!p && p[acao] === true;
}

function podeConfigurar(perfil, item) {
  const p = permissoes(perfil);
  return !!p && p.configurar.includes(item);
}

module.exports = { MATRIZ, PERFIS, permissoes, podeVer, podeAcao, podeConfigurar };
