// =====================================================================
// Etapa 3 - Planejamento: converte a pergunta em um plano JSON
//   { metrica, periodo: { inicio, fim }, limite, parametros }
// O plano é validado com zod (formato) e depois por guardrails.validarPlano
// (regras de negócio) ANTES de qualquer consulta.
//
// Dois modos:
//  - modelo: o LLM recebe só o catálogo autorizado e devolve o JSON
//  - regras: interpretação local por palavras-chave (funciona sem chave
//            de API; também é o plano B se o provedor falhar)
// =====================================================================
const { catalogoParaModelo } = require('./catalogo');
const { chamarModelo, usaModelo } = require('./provedor');
const D = require('../../utils/datas');

// ------------------------- Contrato do plano -------------------------
// Criado sob demanda para que o modo regras possa ser testado sem dependências.
let _esquema;
function esquemaPlano() {
  if (_esquema) return _esquema;
  const { z } = require('zod');
  _esquema = z.object({
    metrica: z.string().max(60).nullable(),
    periodo: z.object({ inicio: z.string(), fim: z.string() }).strict().optional(),
    dimensoes: z.array(z.string().max(30)).max(3).optional(),
    limite: z.number().int().optional(),
    parametros: z.object({
      ordem: z.enum(['receita', 'volume']).optional(),
      horizonte: z.number().int().optional(),
      dias: z.number().int().optional(),
      reducao: z.number().int().optional(),
    }).strict().optional(),
  }).strict(); // .strict(): campos extras (ex.: "sql") invalidam o plano
  return _esquema;
}

// --------------------------- Modo regras ---------------------------
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const normalizar = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Interpreta expressões de período em português. Retorna undefined se não houver. */
function interpretarPeriodo(texto, hoje) {
  const t = normalizar(texto);
  const ontem = D.somarDias(hoje, -1);
  let m;
  if (/\bontem\b/.test(t)) return { inicio: ontem, fim: ontem };
  if (/\bhoje\b/.test(t)) return { inicio: hoje, fim: hoje };
  if ((m = t.match(/ultim[oa]s?\s+(\d{1,3})\s+dias/))) return { inicio: D.somarDias(hoje, -Number(m[1])), fim: ontem };
  if (/semana passada|ultima semana/.test(t)) {
    const dow = (D.paraData(hoje).getUTCDay() + 6) % 7; // segunda = 0
    const seg = D.somarDias(hoje, -dow - 7);
    return { inicio: seg, fim: D.somarDias(seg, 6) };
  }
  if (/(esta|essa|nesta|nessa) semana/.test(t)) {
    const dow = (D.paraData(hoje).getUTCDay() + 6) % 7;
    return { inicio: D.somarDias(hoje, -dow), fim: hoje };
  }
  if (/mes passado|ultimo mes|mes anterior/.test(t)) {
    const ini = D.somarMeses(D.inicioDoMes(hoje), -1);
    return { inicio: ini, fim: D.fimDoMes(ini) };
  }
  if (/(este|esse|neste|nesse) mes|mes atual/.test(t)) return { inicio: D.inicioDoMes(hoje), fim: hoje };
  if (/ano passado|ultimo ano|ano anterior/.test(t) && !/compar|versus|\bx\b/.test(t)) {
    const a = Number(hoje.slice(0, 4)) - 1;
    return { inicio: `${a}-01-01`, fim: `${a}-12-31` };
  }
  if (/(este|esse|neste|nesse) ano|ano atual/.test(t)) return { inicio: `${hoje.slice(0, 4)}-01-01`, fim: hoje };
  const idx = MESES.findIndex((nome) => new RegExp(`\\b${nome}\\b`).test(t));
  if (idx >= 0) {
    const anoInformado = t.match(new RegExp(`${MESES[idx]}\\s+(?:de\\s+)?(20\\d{2})`));
    let ano = anoInformado ? Number(anoInformado[1]) : Number(hoje.slice(0, 4));
    const mes = String(idx + 1).padStart(2, '0');
    if (!anoInformado && `${ano}-${mes}-01` > hoje) ano -= 1; // "setembro" = o último setembro
    const ini = `${ano}-${mes}-01`;
    return { inicio: ini, fim: D.fimDoMes(ini) };
  }
  return undefined;
}

// Ordem importa: regras mais específicas primeiro.
const REGRAS = [
  [/\b(lucro|margem|inadimpl\w*|salari\w*|funcionari\w*|folha|imposto\w*|fluxo de caixa)\b/, (t) => `nao_catalogada:${t.match(/\b(lucro|margem|inadimpl\w*|salari\w*|funcionari\w*|folha|imposto\w*|fluxo de caixa)\b/)[1]}`],
  [/\b(meta|metas|atingimento|ritmo)\b/, 'atingimento_metas'],
  [/(sazonal|proximos meses|projecao de (vendas|receita)|tendencia)/, 'sazonalidade'],
  [/(previs|demanda|ruptura|vai faltar|repor)/, 'previsao_demanda'],
  [/(parad|baixa rotatividade|sem (saida|movimenta)|encalhad)/, 'baixa_rotatividade'],
  [/\b(giro|cobertura)\b/, 'giro_estoque'],
  [/(capital|imobilizad|valor (do|em|de) estoque|quanto (tenho|temos) em estoque)/, 'capital_imobilizado'],
  [/(estoque|abaixo do minimo|saldo)/, 'niveis_estoque'],
  [/(proposta|pipeline|funil|negociac)/, 'propostas_por_status'],
  [/\bclientes?\b/, 'ranking_clientes'],
  [/(produtos?|mais vendid|itens? mais)/, 'ranking_produtos'],
  [/(compar|ano anterior|mesmo periodo|versus|\bvs\b|\bx\b)/, 'comparacao_periodos'],
  [/(receita|faturamento|faturei|faturamos|vend|ticket)/, 'receita'],
];

function planejarPorRegras(pergunta, { hoje, ultimoPlano } = {}) {
  const t = normalizar(pergunta);
  let metrica = null;
  for (const [re, alvo] of REGRAS) {
    if (re.test(t)) { metrica = typeof alvo === 'function' ? alvo(t) : alvo; break; }
  }
  // Pergunta de continuação ("e no mês passado?") reaproveita a métrica anterior.
  if (!metrica && ultimoPlano?.metrica && /^\s*e\b/.test(t)) metrica = ultimoPlano.metrica;

  const plano = { metrica };
  const periodo = interpretarPeriodo(pergunta, hoje);
  if (periodo) plano.periodo = periodo;

  const parametros = {};
  // "top 5", "10 maiores clientes", "os 5 produtos mais vendidos"
  const top = t.match(/\btop\s*(\d{1,2})\b|\b(\d{1,2})\s+(?:[a-z]+\s+)?(?:maiores|melhores|principais|mais)\b/);
  if (top) plano.limite = Number(top[1] || top[2]) || undefined;
  if (/(volume|quantidade|unidades vendidas)/.test(t)) parametros.ordem = 'volume';
  const h = t.match(/\b(30|60|90)\s*dias\b/);
  if (h && metrica === 'previsao_demanda') parametros.horizonte = Number(h[1]);
  const dias = t.match(/\b(\d{2,3})\s*dias\b/);
  if (dias && metrica === 'baixa_rotatividade') parametros.dias = Number(dias[1]);
  const red = t.match(/\b(\d{1,2})\s*%/);
  if (red && metrica === 'capital_imobilizado') parametros.reducao = Number(red[1]);
  if (Object.keys(parametros).length) plano.parametros = parametros;
  if (plano.limite === undefined) delete plano.limite;
  return plano;
}

// --------------------------- Modo modelo ---------------------------
function promptSistema(idsAutorizados, hoje, filtros) {
  return [
    'Você converte perguntas de gestores em um plano de consulta JSON para um painel de BI.',
    'Responda SOMENTE com um objeto JSON, sem texto extra, no formato:',
    '{"metrica": "<id do catálogo ou null>", "periodo": {"inicio": "AAAA-MM-DD", "fim": "AAAA-MM-DD"}, "limite": <inteiro opcional>, "parametros": {"ordem": "receita|volume", "horizonte": 30|60|90, "dias": <inteiro>, "reducao": <0-100>}}',
    'Regras:',
    '- Use apenas ids do catálogo abaixo. Se nenhuma métrica atende, use "metrica": null. Nunca invente ids.',
    '- Nunca gere SQL. Você não acessa o banco; apenas escolhe a métrica.',
    '- Omita "periodo" se a pergunta não mencionar período (o painel usará os filtros atuais).',
    '- Inclua em "parametros" apenas os que a métrica aceita.',
    `Data de hoje: ${hoje}. Filtros atuais da tela: ${filtros.inicio} a ${filtros.fim}.`,
    `Catálogo: ${JSON.stringify(catalogoParaModelo(idsAutorizados))}`,
  ].join('\n');
}

function extrairJson(texto) {
  const ini = texto.indexOf('{');
  const fim = texto.lastIndexOf('}');
  if (ini < 0 || fim < ini) throw new Error('Resposta do modelo sem JSON.');
  return JSON.parse(texto.slice(ini, fim + 1));
}

/**
 * Gera o plano. Retorna { plano, provedor, tokensEntrada, tokensSaida, erroFormato }.
 */
async function planejar(pergunta, { hoje, filtros, idsAutorizados, ultimoPlano }) {
  if (!usaModelo()) {
    return { plano: planejarPorRegras(pergunta, { hoje, ultimoPlano }), provedor: 'regras' };
  }
  let r;
  try {
    const contexto = ultimoPlano ? `\nPlano da pergunta anterior (para perguntas de continuação): ${JSON.stringify(ultimoPlano)}` : '';
    r = await chamarModelo({ sistema: promptSistema(idsAutorizados, hoje, filtros), usuario: pergunta + contexto, maxTokens: 300 });
  } catch (e) {
    // Provedor indisponível: o painel continua funcionando com o modo regras.
    return { plano: planejarPorRegras(pergunta, { hoje, ultimoPlano }), provedor: 'regras (fallback)', erroProvedor: e.message };
  }
  const base = { provedor: 'modelo', tokensEntrada: r.tokensEntrada, tokensSaida: r.tokensSaida };
  try {
    const parsed = esquemaPlano().safeParse(extrairJson(r.texto));
    if (!parsed.success) return { ...base, plano: null, erroFormato: 'Plano fora do contrato.' };
    return { ...base, plano: parsed.data };
  } catch {
    return { ...base, plano: null, erroFormato: 'Resposta do modelo não é JSON válido.' };
  }
}

module.exports = { planejar, planejarPorRegras, interpretarPeriodo, esquemaPlano };
