// Filtros globais (período, unidade e dimensões) aceitos por todos os endpoints.
const { ehDataValida, hojeISO, inicioDoMes, diasEntre } = require('./datas');
const { requisicaoInvalida } = require('./erros');

const MAX_DIAS_PERIODO = 3 * 366;

function inteiroOpcional(valor, nome, erros) {
  if (valor === undefined || valor === '' || valor === null) return undefined;
  const n = Number(valor);
  if (!Number.isInteger(n) || n <= 0) {
    erros.push(`${nome} deve ser um número inteiro positivo.`);
    return undefined;
  }
  return n;
}

/**
 * Lê e valida os filtros globais. Padrão: do dia 1 do mês atual até hoje.
 * Lança 400 com a lista de problemas encontrados.
 */
function lerFiltros(query = {}, hoje = hojeISO()) {
  const erros = [];
  const inicio = query.inicio || inicioDoMes(hoje);
  const fim = query.fim || hoje;

  if (!ehDataValida(inicio)) erros.push('inicio deve estar no formato AAAA-MM-DD.');
  if (!ehDataValida(fim)) erros.push('fim deve estar no formato AAAA-MM-DD.');
  if (erros.length === 0) {
    if (fim < inicio) erros.push('fim não pode ser anterior a inicio.');
    else if (diasEntre(inicio, fim) > MAX_DIAS_PERIODO) erros.push('O período máximo é de 3 anos.');
  }

  const filtros = {
    inicio,
    fim,
    unidade: inteiroOpcional(query.unidade, 'unidade', erros),
    produto: inteiroOpcional(query.produto, 'produto', erros),
    cliente: inteiroOpcional(query.cliente, 'cliente', erros),
  };

  if (erros.length) throw requisicaoInvalida('Filtros inválidos.', erros);
  return filtros;
}

/** Remove chaves vazias para devolver nos metadados da resposta. */
function filtrosAplicados(f) {
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined));
}

module.exports = { lerFiltros, filtrosAplicados, MAX_DIAS_PERIODO };
