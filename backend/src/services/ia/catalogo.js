// =====================================================================
// Catálogo de métricas autorizadas para o assistente (PDF 5.2).
// A IA só pode escolher uma métrica DESTA lista. Cada métrica chama a
// mesma função de services/indicadores.js usada pelas telas: o número do
// chat é idêntico ao número do dashboard.
// =====================================================================
// require tardio: permite testar o catálogo e os guardrails sem banco de dados.
const I = () => require('../indicadores');

const CATALOGO = {
  receita: {
    modulo: 'vendas', descricao: 'Receita do período, número de vendas, ticket médio, acumulados e variação contra o período anterior.',
    unidade: 'R$', parametros: [],
    grafico: { tipo: 'linha', fonte: 'serie', x: 'periodo', series: ['receita'] },
    vazio: (d) => d.vendas === 0,
    executar: (f) => I().receita(f),
  },
  propostas_por_status: {
    modulo: 'vendas', descricao: 'Propostas comerciais por status (aberta, em negociação, ganha, perdida): quantidade, valor e probabilidade.',
    unidade: 'R$', parametros: [],
    grafico: { tipo: 'barra', fonte: 'porStatus', x: 'status', series: ['valor'] },
    vazio: (d) => d.total === 0,
    executar: (f) => I().propostas(f),
  },
  comparacao_periodos: {
    modulo: 'vendas', descricao: 'Receita do período atual comparada ao período anterior e ao mesmo período do ano anterior.',
    unidade: 'R$', parametros: [],
    grafico: { tipo: 'linha', fonte: 'serie', x: 'periodo', series: ['atual', 'anoAnterior'] },
    vazio: (d) => d.atual.vendas === 0 && d.anterior.vendas === 0 && d.anoAnterior.vendas === 0,
    executar: (f) => I().comparacao(f),
  },
  ranking_produtos: {
    modulo: 'vendas', descricao: 'Produtos mais vendidos por receita ou por volume (quantidade).',
    unidade: 'R$', parametros: ['limite', 'ordem'],
    grafico: { tipo: 'barra', fonte: 'itens', x: 'nome', series: ['receita'] },
    vazio: (d) => d.itens.length === 0,
    executar: (f, p) => I().rankingProdutos(f, { limite: p.limite, ordem: p.ordem }),
  },
  ranking_clientes: {
    modulo: 'vendas', descricao: 'Clientes que mais compraram: receita, número de compras e ticket médio.',
    unidade: 'R$', parametros: ['limite'],
    grafico: { tipo: 'barra', fonte: 'itens', x: 'nome', series: ['receita'] },
    vazio: (d) => d.itens.length === 0,
    executar: (f, p) => I().rankingClientes(f, { limite: p.limite }),
  },
  sazonalidade: {
    modulo: 'vendas', descricao: 'Padrão sazonal da receita por mês do ano e projeção dos próximos meses com faixa de confiança.',
    unidade: 'R$', parametros: [],
    grafico: { tipo: 'linha', fonte: 'projecao', x: 'mes', series: ['previsto', 'faixaMin', 'faixaMax'] },
    semBase: (d) => !d.suficiente,
    executar: (f) => I().sazonalidade(f),
  },
  niveis_estoque: {
    modulo: 'estoque', descricao: 'Saldo atual por produto e unidade, com mínimo, máximo e itens abaixo do mínimo.',
    unidade: 'unidades', parametros: [],
    grafico: { tipo: 'tabela', fonte: 'itens', colunas: ['produto', 'unidade', 'saldo', 'minimo', 'status'] },
    vazio: (d) => d.totalItens === 0,
    executar: (f) => I().niveisEstoque(f),
  },
  baixa_rotatividade: {
    modulo: 'estoque', descricao: 'Itens parados: sem saída há mais de N dias (padrão 90), com valor imobilizado.',
    unidade: 'R$', parametros: ['dias'],
    grafico: { tipo: 'barra', fonte: 'itens', x: 'produto', series: ['valorParado'] },
    vazio: (d) => d.itens.length === 0,
    executar: (f, p) => I().baixaRotatividade(f, p.dias ? { dias: p.dias } : {}),
  },
  previsao_demanda: {
    modulo: 'estoque', descricao: 'Previsão de demanda por produto para 30, 60 ou 90 dias e risco de ruptura.',
    unidade: 'unidades', parametros: ['horizonte'],
    grafico: { tipo: 'barra', fonte: 'itens', x: 'produto', series: ['previsto', 'saldo'] },
    semBase: (d) => d.itens.every((i) => !i.suficiente),
    executar: (f, p) => I().previsaoDemanda(f, { horizonte: p.horizonte }),
  },
  giro_estoque: {
    modulo: 'estoque', descricao: 'Giro de estoque e cobertura em dias por produto, com histórico mensal.',
    unidade: 'vezes', parametros: [],
    grafico: { tipo: 'barra', fonte: 'itens', x: 'produto', series: ['giro'] },
    vazio: (d) => d.itens.every((i) => i.saidasPeriodo === 0),
    executar: (f) => I().giroEstoque(f),
  },
  capital_imobilizado: {
    modulo: 'estoque', descricao: 'Valor financeiro do estoque por categoria e simulação de redução do excedente.',
    unidade: 'R$', parametros: ['reducao'],
    grafico: { tipo: 'barra', fonte: 'porCategoria', x: 'categoria', series: ['valor'] },
    vazio: (d) => d.total === 0,
    executar: (f, p) => I().capitalImobilizado(f, { reducao: p.reducao }),
  },
  atingimento_metas: {
    modulo: 'metas', descricao: 'Meta x realizado, ritmo esperado até hoje, projeção de fechamento e desvios por produto e cliente.',
    unidade: 'R$', parametros: [],
    grafico: { tipo: 'barra', fonte: 'itens', x: 'escopo', series: ['realizado', 'ritmoEsperado', 'meta'] },
    vazio: (d) => d.itens.length === 0,
    executar: (f) => I().atingimentoMetas(f),
  },
};

/** Versão enxuta do catálogo para enviar ao modelo (sem funções). */
function catalogoParaModelo(ids) {
  return ids.map((id) => ({ id, descricao: CATALOGO[id].descricao, parametros: CATALOGO[id].parametros }));
}

module.exports = { CATALOGO, catalogoParaModelo };
