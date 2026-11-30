// Etapa 5 - Validação do resultado antes de qualquer explicação.
// Resultado vazio ou sem base para projeção => resposta fixa, sem chamar
// o modelo (nunca inventar valor). Também aplica o limite de linhas.
const MSG_SEM_DADOS = 'Não há dados para o período e os filtros selecionados. Não vou estimar um valor.';
const MSG_SEM_BASE = 'Não há histórico suficiente para fazer essa projeção.';

function validarResultado(definicao, resultado, plano) {
  const dados = resultado.dados;
  if (definicao.vazio && definicao.vazio(dados)) {
    return { status: 'sem_dados', mensagem: MSG_SEM_DADOS, resultado };
  }
  if (definicao.semBase && definicao.semBase(dados)) {
    return { status: 'sem_base', mensagem: `${MSG_SEM_BASE} ${dados.motivo || ''}`.trim(), resultado };
  }
  // Limite de volume: listas nunca passam do limite do plano.
  const limite = plano.parametros.limite;
  const limitado = { ...dados };
  for (const chave of ['itens', 'porStatus', 'porCategoria']) {
    if (Array.isArray(limitado[chave]) && limitado[chave].length > limite) {
      limitado[chave] = limitado[chave].slice(0, limite);
      limitado.truncado = true;
    }
  }
  return { status: 'ok', resultado: { ...resultado, dados: limitado } };
}

module.exports = { validarResultado, MSG_SEM_DADOS, MSG_SEM_BASE };
