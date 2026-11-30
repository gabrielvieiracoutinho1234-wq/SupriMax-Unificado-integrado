// =====================================================================
// Etapa 6 - Resposta: explica o número recebido, sem alterá-lo.
//  - Com modelo: o LLM recebe só o resultado agregado (dados mínimos,
//    nomes de clientes anonimizados) e escreve a explicação. Depois,
//    verificarNumeros() confere se todo número do texto existe no
//    resultado. Se o modelo "inventar" um número, o texto é descartado e
//    usa-se o texto padrão (template).
//  - Sem modelo: texto padrão por métrica.
// =====================================================================
const F = require('../../utils/formato');
const env = require('../../config/env');
const { chamarModelo, usaModelo } = require('./provedor');

const NOMES_ORDEM = { receita: 'receita', volume: 'volume' };
const STATUS_PROPOSTA = { aberta: 'abertas', em_negociacao: 'em negociação', ganha: 'ganhas', perdida: 'perdidas' };
const STATUS_META = {
  atingida: 'meta já atingida',
  acima_do_ritmo: 'acima do ritmo esperado',
  abaixo_do_ritmo: 'abaixo do ritmo esperado',
  sem_base: 'ainda sem dias decorridos para avaliar',
};
const ESCOPO = (i) => (i.escopo === 'geral' ? 'Meta geral' : `Meta por ${i.escopo} #${i.escopo_id}`);

// --------------------------- Textos padrão ---------------------------
const TEMPLATES = {
  receita: (d, p) => {
    let t = `Receita de ${F.moeda(d.receita)} de ${F.periodo(p.periodo)}, em ${F.numero(d.vendas)} vendas (ticket médio de ${F.moeda(d.ticketMedio)}).`;
    t += d.variacaoPercentual === null
      ? ' Não há base de comparação com o período anterior (sem receita registrada).'
      : ` Comparado a ${F.periodo(d.periodoAnterior)} (${F.moeda(d.periodoAnterior.receita)}), a variação foi de ${F.pct(d.variacaoPercentual)}.`;
    return t;
  },
  propostas_por_status: (d) => {
    const partes = d.porStatus.map((s) => `${F.numero(s.quantidade)} ${STATUS_PROPOSTA[s.status] || s.status} (${F.moeda(s.valor)})`);
    let t = `${F.numero(d.total)} propostas no período, somando ${F.moeda(d.valorTotal)}: ${partes.join('; ')}.`;
    const pond = d.porStatus.filter((s) => ['aberta', 'em_negociacao'].includes(s.status) && s.valorPonderado !== null);
    if (pond.length) t += ` Valor ponderado pela probabilidade das propostas em aberto: ${F.moeda(pond.reduce((s, x) => s + x.valorPonderado, 0))}.`;
    return t;
  },
  comparacao_periodos: (d) =>
    `Receita de ${F.moeda(d.atual.receita)} de ${F.periodo(d.atual)}. ` +
    `Período anterior (${F.periodo(d.anterior)}): ${F.moeda(d.anterior.receita)}, variação de ${F.pct(d.variacaoAnterior)}. ` +
    `Mesmo período do ano anterior (${F.periodo(d.anoAnterior)}): ${F.moeda(d.anoAnterior.receita)}, variação de ${F.pct(d.variacaoAnoAnterior)}.`,
  ranking_produtos: (d) => {
    const top = d.itens.slice(0, 5).map((i) => `${i.posicao}. ${i.nome} — ${F.moeda(i.receita)}, ${F.numero(i.volume)} un. (${F.pct(i.participacao, false)})`);
    return `Produtos com maior ${NOMES_ORDEM[d.ordem]} no período: ${top.join('; ')}.`;
  },
  ranking_clientes: (d) => {
    const top = d.itens.slice(0, 5).map((i) => `${i.posicao}. ${i.nome} — ${F.moeda(i.receita)} em ${F.numero(i.compras)} compras (ticket ${F.moeda(i.ticketMedio)})`);
    return `Clientes com maior receita no período: ${top.join('; ')}.`;
  },
  sazonalidade: (d) => {
    const ord = [...d.indices].sort((a, b) => b.indice - a.indice);
    const nomeMes = (m) => ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][m - 1];
    const proj = d.projecao.map((p) => `${p.mes}: ${F.moeda(p.previsto)} (faixa de ${F.moeda(p.faixaMin)} a ${F.moeda(p.faixaMax)})`);
    return `Previsão (não é dado observado), com base em ${F.numero(d.mesesUsados)} meses de histórico. ` +
      `Mês historicamente mais forte: ${nomeMes(ord[0].mes)} (índice ${F.numero(ord[0].indice, 2)}); mais fraco: ${nomeMes(ord[ord.length - 1].mes)} (índice ${F.numero(ord[ord.length - 1].indice, 2)}). ` +
      `Projeção: ${proj.join('; ')}.`;
  },
  niveis_estoque: (d) => {
    const baixo = d.itens.filter((i) => i.status === 'abaixo_minimo').map((i) => `${i.produto} em ${i.unidade} (${F.numero(i.saldo)} de mínimo ${F.numero(i.minimo)})`);
    return `${F.numero(d.totalItens)} posições de estoque monitoradas; ${F.numero(d.abaixoMinimo)} abaixo do mínimo` +
      (baixo.length ? `: ${baixo.join('; ')}.` : '.');
  },
  baixa_rotatividade: (d) => {
    const top = d.itens.slice(0, 5).map((i) => `${i.produto} em ${i.unidade} (${F.moeda(i.valorParado)}, ${i.diasSemSaida === null ? 'nunca teve saída' : `${F.numero(i.diasSemSaida)} dias sem saída`})`);
    return `${F.numero(d.itens.length)} itens sem saída há mais de ${F.numero(d.regraDias)} dias, somando ${F.moeda(d.valorParadoTotal)} parados: ${top.join('; ')}.`;
  },
  previsao_demanda: (d) => {
    const com = d.itens.filter((i) => i.suficiente);
    const risco = com.filter((i) => i.riscoRuptura).map((i) => `${i.produto} (previsto ${F.numero(i.previsto, 1)}, saldo ${F.numero(i.saldo)})`);
    const sem = d.itens.length - com.length;
    return `Previsão de demanda para ${F.numero(d.horizonteDias)} dias (previsão, não é dado observado; média móvel de 6 meses, faixa de 95%). ` +
      (risco.length ? `Produtos cuja demanda prevista supera o saldo atual: ${risco.join('; ')}.` : 'Nenhum produto com demanda prevista acima do saldo atual.') +
      (sem ? ` ${F.numero(sem)} produtos sem histórico suficiente para projeção.` : '');
  },
  giro_estoque: (d) => {
    const v = d.itens.filter((i) => i.giro !== null);
    if (!v.length) return 'Não houve saídas no período para calcular o giro.';
    const maior = v[0];
    const menor = v[v.length - 1];
    return `Em ${F.numero(d.diasPeriodo)} dias, maior giro: ${maior.produto} (${F.numero(maior.giro, 2)} vezes, cobertura de ${F.numero(maior.coberturaDias)} dias). ` +
      `Menor giro: ${menor.produto} (${F.numero(menor.giro, 2)} vezes${menor.coberturaDias === null ? ', sem consumo no período' : `, cobertura de ${F.numero(menor.coberturaDias)} dias`}).`;
  },
  capital_imobilizado: (d) => {
    const cat = d.porCategoria[0];
    return `Capital imobilizado em estoque: ${F.moeda(d.total)}. Maior categoria: ${cat.categoria} (${F.moeda(cat.valor)}). ` +
      `Simulação: reduzir ${F.numero(d.simulacao.percentual)}% do excedente acima do mínimo liberaria ${F.moeda(d.simulacao.capitalLiberado)}.`;
  },
  atingimento_metas: (d) => d.itens.map((i) =>
    `${ESCOPO(i)}: realizado de ${F.moeda(i.realizado)} de ${F.moeda(i.meta)} (${F.pct(i.percentualAtingido, false)}) até ${F.data(i.dadosAte)}. ` +
    `Ritmo esperado: ${F.moeda(i.ritmoEsperado)}, ${STATUS_META[i.status]}. Projeção de fechamento: ${F.moeda(i.projecaoFechamento)} (${F.pct(i.percentualProjetado, false)} da meta).`,
  ).join(' '),
};

function explicarPorTemplate(metrica, dados, plano) {
  const fn = TEMPLATES[metrica];
  return fn ? fn(dados, plano) : 'Resultado disponível no gráfico e na tabela.';
}

// --------------------- Minimização de dados ---------------------
function resumirSerie(serie, campo) {
  if (!Array.isArray(serie) || serie.length <= 12) return serie;
  const valores = serie.map((p) => p[campo]).filter((v) => typeof v === 'number');
  return { pontos: serie.length, primeiro: serie[0], ultimo: serie[serie.length - 1], maior: Math.max(...valores), menor: Math.min(...valores) };
}

/** Reduz o payload e anonimiza nomes de clientes. Retorna { dados, mapaNomes }. */
function prepararParaModelo(metrica, dados) {
  const copia = JSON.parse(JSON.stringify(dados));
  const mapaNomes = {};
  if (copia.serie) copia.serie = resumirSerie(copia.serie, metrica === 'comparacao_periodos' ? 'atual' : 'receita');
  if (copia.historico) copia.historico = resumirSerie(copia.historico, 'valor');
  if (env.IA_ANONIMIZAR_CLIENTES) {
    const anon = (lista) => (lista || []).forEach((c) => { const cod = `Cliente#${c.id}`; mapaNomes[cod] = c.nome; c.nome = cod; });
    if (metrica === 'ranking_clientes') anon(copia.itens);
    if (copia.desvios) anon(copia.desvios.clientes);
  }
  return { dados: copia, mapaNomes };
}

function restaurarNomes(texto, mapa) {
  return Object.entries(mapa).reduce((t, [cod, nome]) => t.split(cod).join(nome), texto);
}

// ---------------------- Verificação de números ----------------------
function coletarNumeros(obj, saida = []) {
  if (typeof obj === 'number') saida.push(obj);
  else if (typeof obj === 'string') {
    const m = obj.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
    if (m) saida.push(...m.slice(1).filter(Boolean).map(Number));
    const n = obj.match(/\d+/g);
    if (n && !m) saida.push(...n.map(Number)); // números dentro de nomes ("Cliente 19", "cx 100")
  } else if (Array.isArray(obj)) obj.forEach((x) => coletarNumeros(x, saida));
  else if (obj && typeof obj === 'object') Object.values(obj).forEach((x) => coletarNumeros(x, saida));
  return saida;
}

/** Extrai números escritos em pt-BR ("R$ 203.930,00", "-6,5%", "1,2 milhão", "203 mil"). */
function extrairNumerosTexto(texto) {
  const re = /(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?)(\s*(?:mil\b|milh(?:ão|ões|ao|oes)\b))?/gi;
  const nums = [];
  let m;
  while ((m = re.exec(texto))) {
    let v = Number(m[1].replace(/\./g, '').replace(',', '.'));
    const escala = (m[2] || '').trim().toLowerCase();
    if (escala.startsWith('mil') && escala !== 'mil') v *= 1e6;
    else if (escala === 'mil') v *= 1e3;
    nums.push(v);
  }
  return nums;
}

/**
 * true se TODO número do texto existe (com tolerância de arredondamento)
 * nos dados enviados. Inteiros até 12 são aceitos (posições, "top 5", meses).
 */
function verificarNumeros(texto, ...fontes) {
  const permitidos = fontes.flatMap((f) => coletarNumeros(f)).map(Math.abs);
  return extrairNumerosTexto(texto).every((x) => {
    if (Number.isInteger(x) && x <= 12) return true;
    return permitidos.some((a) => Math.abs(a - x) <= Math.max(0.051, Math.abs(a) * 0.001));
  });
}

// ------------------------------ Principal ------------------------------
async function explicar({ metrica, definicao, resultado, plano }) {
  const padrao = explicarPorTemplate(metrica, resultado.dados, plano);
  if (!usaModelo()) return { texto: padrao, origem: 'regras' };

  const { dados, mapaNomes } = prepararParaModelo(metrica, resultado.dados);
  const sistema = [
    'Você explica resultados de um painel de BI para gestores, em português do Brasil.',
    'Regras obrigatórias:',
    '- Use SOMENTE os números presentes no JSON. Não calcule, não estime e não arredonde números novos.',
    '- Não altere valores. Escreva moeda como R$ 1.234,56 e percentuais com uma casa decimal.',
    `- O resultado é do tipo "${resultado.tipo}". Se for "previsao", diga explicitamente que é uma previsão.`,
    '- Se fizer uma recomendação, comece a frase com "Recomendação:".',
    '- No máximo 4 frases. Sem emojis.',
  ].join('\n');
  const usuario = JSON.stringify({ metrica, descricao: definicao.descricao, periodo: plano.periodo, tipo: resultado.tipo, dados });

  try {
    const r = await chamarModelo({ sistema, usuario, maxTokens: 400 });
    const texto = restaurarNomes(r.texto.trim(), mapaNomes);
    if (!texto || !verificarNumeros(r.texto, dados, plano)) {
      return { texto: padrao, origem: 'modelo_rejeitado', tokensEntrada: r.tokensEntrada, tokensSaida: r.tokensSaida };
    }
    return { texto, origem: 'modelo', tokensEntrada: r.tokensEntrada, tokensSaida: r.tokensSaida };
  } catch (e) {
    return { texto: padrao, origem: 'regras (fallback)', erroProvedor: e.message };
  }
}

module.exports = {
  explicar, explicarPorTemplate, prepararParaModelo, restaurarNomes,
  verificarNumeros, extrairNumerosTexto, TEMPLATES,
};
