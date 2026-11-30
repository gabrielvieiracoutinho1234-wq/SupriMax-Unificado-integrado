// =====================================================================
// Guardrails do assistente (PDF 5.3). Funções puras e testadas.
//  - bloqueia pedidos de escrita/SQL antes de chamar qualquer modelo
//  - valida o plano: métrica do catálogo, permissão do perfil, período,
//    limite de linhas e parâmetros
// =====================================================================
const { CATALOGO } = require('./catalogo');
const { podeVer } = require('../../config/permissoes');
const { ehDataValida, diasEntre } = require('../../utils/datas');
const { MAX_DIAS_PERIODO } = require('../../utils/filtros');
const env = require('../../config/env');

const MSG_INEXISTENTE = 'Não tenho essa métrica autorizada.';
const MSG_NEGADO = 'Seu perfil não tem acesso a essa métrica.';
const MSG_ESCRITA = 'O assistente só consulta dados. Não é possível incluir, alterar ou excluir informações pelo chat.';
const MSG_SQL = 'O assistente não executa SQL livre. Pergunte em linguagem natural sobre uma métrica do painel.';
const MSG_FORA = 'Não consegui relacionar a pergunta a uma métrica do painel. Tente perguntar sobre receita, propostas, rankings, estoque ou metas.';

const RE_SQL = /\b(select\s+[\s\S]+\s+from|insert\s+into|update\s+\w+\s+set|delete\s+from|drop\s+(table|database|schema)|alter\s+table|truncate\s+table?|grant\s+|revoke\s+)\b|;\s*--/i;
const RE_ESCRITA = /\b(apagu?e|apagar|exclu(a|ir|ia)|delet(e|ar)|remov(a|er)|alter(e|ar)|modifi(que|car)|edit(e|ar)|insir[ao]|inserir|inclu(a|ir)|cadastr(e|ar)|zer(e|ar)|corrij[ao]|corrigir|mud(e|ar)\s+(o|a|os|as)\s+(valor|meta|saldo|preço))\b/i;

/** Etapa 1: classifica a pergunta antes de qualquer processamento. */
function verificarPergunta(pergunta) {
  if (RE_SQL.test(pergunta)) return { permitido: false, status: 'bloqueado', mensagem: MSG_SQL };
  if (RE_ESCRITA.test(pergunta)) return { permitido: false, status: 'bloqueado', mensagem: MSG_ESCRITA };
  return { permitido: true };
}

/** Etapa 2: métricas que o perfil pode consultar. */
function metricasAutorizadas(perfil) {
  return Object.keys(CATALOGO).filter((id) => podeVer(perfil, CATALOGO[id].modulo));
}

const limitar = (v, min, max, padrao) => (Number.isInteger(v) ? Math.min(max, Math.max(min, v)) : padrao);

/**
 * Etapa 2 (confirmação) + validação do plano gerado pelo planejador.
 * Nunca tenta adivinhar: métrica fora do catálogo => recusa.
 */
function validarPlano(plano, perfil, hoje, filtrosTela) {
  if (!plano || !plano.metrica) return { ok: false, status: 'fora_do_escopo', mensagem: MSG_FORA };
  const def = CATALOGO[plano.metrica];
  if (!def) return { ok: false, status: 'metrica_inexistente', mensagem: MSG_INEXISTENTE };
  if (!podeVer(perfil, def.modulo)) return { ok: false, status: 'negado', mensagem: MSG_NEGADO };

  const periodo = { ...{ inicio: filtrosTela.inicio, fim: filtrosTela.fim }, ...(plano.periodo || {}) };
  if (!ehDataValida(periodo.inicio) || !ehDataValida(periodo.fim) || periodo.fim < periodo.inicio) {
    return { ok: false, status: 'periodo_invalido', mensagem: 'Não entendi o período da pergunta. Informe datas ou um período como "mês passado".' };
  }
  if (periodo.inicio > hoje) {
    return { ok: false, status: 'periodo_invalido', mensagem: 'O período pedido está no futuro. Para projeções, pergunte sobre previsão de demanda ou sazonalidade.' };
  }
  if (periodo.fim > hoje) periodo.fim = hoje; // dados observados só existem até hoje
  if (diasEntre(periodo.inicio, periodo.fim) > MAX_DIAS_PERIODO) {
    return { ok: false, status: 'periodo_invalido', mensagem: 'O período máximo de consulta é de 3 anos.' };
  }

  const p = plano.parametros || {};
  const parametros = {
    limite: limitar(plano.limite ?? p.limite, 1, env.CONSULTA_LIMITE_LINHAS, 10),
    ordem: p.ordem === 'volume' ? 'volume' : 'receita',
    horizonte: [30, 60, 90].includes(p.horizonte) ? p.horizonte : 30,
    dias: Number.isInteger(p.dias) ? limitar(p.dias, 1, 730, undefined) : undefined,
    reducao: limitar(p.reducao, 0, 100, 10),
  };

  return {
    ok: true,
    plano: { metrica: plano.metrica, periodo, parametros },
    definicao: def,
  };
}

module.exports = {
  verificarPergunta, metricasAutorizadas, validarPlano,
  MSG_INEXISTENTE, MSG_NEGADO, MSG_ESCRITA, MSG_SQL, MSG_FORA,
};
