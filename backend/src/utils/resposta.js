// Envelope padrão das respostas: os números vêm sempre acompanhados de
// período, filtros, horário da última atualização e tipo (observado/previsão),
// como exige o PDF (seção 3.2 e RF-IA07).
const { filtrosAplicados } = require('./filtros');
const { atualizacao } = require('../services/indicadores');
const { requisicaoInvalida } = require('./erros');
const env = require('../config/env');

/** Envolve handlers async para que erros cheguem ao middleware de erro. */
const rota = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

async function responder(res, resultado, filtros, modulo) {
  const att = await atualizacao(modulo);
  res.json({
    dados: resultado.dados,
    meta: {
      periodo: { inicio: filtros.inicio, fim: filtros.fim },
      filtros: filtrosAplicados(filtros),
      tipo: resultado.tipo,
      atualizadoEm: att.atualizadoEm,
      desatualizado: att.desatualizado,
      geradoEm: new Date().toISOString(),
    },
  });
}

/** Lê parâmetro inteiro dentro de uma faixa, com padrão. */
function inteiroNaFaixa(valor, { min, max, padrao, nome, permitidos }) {
  if (valor === undefined || valor === '') return padrao;
  const n = Number(valor);
  const ok = Number.isInteger(n) && n >= min && n <= max && (!permitidos || permitidos.includes(n));
  if (!ok) throw requisicaoInvalida(`${nome} inválido.`, [permitidos ? `Use ${permitidos.join(', ')}.` : `Use um inteiro entre ${min} e ${max}.`]);
  return n;
}

const limiteLinhas = (v, padrao = 10) =>
  inteiroNaFaixa(v, { min: 1, max: env.CONSULTA_LIMITE_LINHAS, padrao, nome: 'limite' });

module.exports = { rota, responder, inteiroNaFaixa, limiteLinhas };
