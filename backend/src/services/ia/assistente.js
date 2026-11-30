// =====================================================================
// Orquestra o fluxo seguro do assistente em 8 etapas (guia 3.5 / PDF 5.2):
// 1 pergunta -> 2 autorização -> 3 planejamento -> 4 consulta segura ->
// 5 validação -> 6 resposta -> 7 evidência -> 8 auditoria
// =====================================================================
const { verificarPergunta, metricasAutorizadas, validarPlano } = require('./guardrails');
const { planejar } = require('./planejador');
const { validarResultado } = require('./validador');
const { explicar } = require('./explicador');
const auditoria = require('../auditoria');
const { hojeISO } = require('../../utils/datas');
const { filtrosAplicados } = require('../../utils/filtros');
const logger = require('../../config/logger');

/** Monta os dados do gráfico a partir da definição da métrica no catálogo. */
function montarGrafico(def, dados) {
  const linhas = dados[def.grafico.fonte];
  if (!Array.isArray(linhas) || !linhas.length) return null;
  return { ...def.grafico, unidade: def.unidade, dados: linhas };
}

async function responder({ pergunta, usuario, filtros, ultimoPlano }) {
  const t0 = Date.now();
  const hoje = hojeISO();
  const aud = { usuario: usuario.id, perfil: usuario.perfil, pergunta };
  const finalizar = async (resposta, extra = {}) => {
    await auditoria.registrarIA({ ...aud, ...extra, status: resposta.status, duracaoMs: Date.now() - t0 }); // 8
    return resposta;
  };

  // 1. Pergunta: bloqueia pedidos de escrita ou SQL antes de chamar o modelo
  const check = verificarPergunta(pergunta);
  if (!check.permitido) return finalizar({ status: check.status, resposta: check.mensagem });

  // 2. Autorização: métricas que este perfil pode consultar
  const idsAutorizados = metricasAutorizadas(usuario.perfil);

  // 3. Planejamento
  const pl = await planejar(pergunta, { hoje, filtros, idsAutorizados, ultimoPlano });
  const extraAud = { intencao: pl.plano, provedor: pl.provedor, tokensEntrada: pl.tokensEntrada, tokensSaida: pl.tokensSaida };
  if (pl.erroProvedor) logger.warn({ erro: pl.erroProvedor }, 'Provedor de IA indisponível; usando modo regras');

  const v = validarPlano(pl.plano, usuario.perfil, hoje, filtros);
  if (!v.ok) return finalizar({ status: v.status, resposta: v.mensagem }, extraAud);

  // 4. Consulta segura: só a função do catálogo, com pool somente leitura e timeout
  const filtrosConsulta = { ...filtros, ...v.plano.periodo };
  const bruto = await v.definicao.executar(filtrosConsulta, v.plano.parametros);

  // 5. Validação do resultado
  const val = validarResultado(v.definicao, bruto, v.plano);
  const evidencia = { // 7. Evidência
    metrica: v.plano.metrica,
    descricao: v.definicao.descricao,
    periodo: v.plano.periodo,
    filtros: filtrosAplicados({ unidade: filtros.unidade, produto: filtros.produto, cliente: filtros.cliente }),
    tipo: bruto.tipo, // observado | previsao
    fonte: 'Camada analítica do Painel (mesmo cálculo das telas)',
  };
  const { atualizacao } = require('../indicadores');
  evidencia.atualizadoEm = (await atualizacao(v.definicao.modulo === 'estoque' ? 'estoque' : 'vendas')).atualizadoEm;

  if (val.status !== 'ok') {
    return finalizar({ status: val.status, resposta: val.mensagem, evidencia, plano: v.plano }, { ...extraAud, fonte: v.plano.metrica });
  }

  // 6. Resposta: explicação do número, sem alterá-lo
  const exp = await explicar({ metrica: v.plano.metrica, definicao: v.definicao, resultado: val.resultado, plano: v.plano });

  return finalizar({
    status: 'ok',
    resposta: exp.texto,
    tipo: bruto.tipo,
    origemTexto: exp.origem,
    grafico: montarGrafico(v.definicao, val.resultado.dados),
    dados: val.resultado.dados,
    evidencia,
    plano: v.plano,
  }, {
    ...extraAud,
    fonte: v.plano.metrica,
    tokensEntrada: (pl.tokensEntrada || 0) + (exp.tokensEntrada || 0) || null,
    tokensSaida: (pl.tokensSaida || 0) + (exp.tokensSaida || 0) || null,
  });
}

module.exports = { responder, montarGrafico };
