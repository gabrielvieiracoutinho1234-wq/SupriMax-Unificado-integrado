// Solicitações comerciais: módulo unificado do app de vendas e do painel.
// Todas as consultas usam o mesmo PostgreSQL do Painel Gerencial.
const { consultar, transacao } = require('../config/db');

const STATUS = ['SOLICITADO', 'EM_COTACAO', 'APROVADO', 'RECUSADO', 'CONCLUIDO', 'CANCELADO'];

function normalizarPedido(linha) {
  return { ...linha, valor_estimado: Number(linha.valor_estimado || 0), itens: Number(linha.itens || 0) };
}

async function listar({ limite = 50, status } = {}) {
  const params = [];
  let where = '';
  if (status) { params.push(status); where = 'WHERE s.status = $1'; }
  params.push(limite);
  const linhas = await consultar(`
    SELECT s.id, s.status, s.vendedor, s.criado_em, s.atualizado_em, c.nome AS cliente,
           COALESCE(SUM(si.quantidade * p.preco), 0) AS valor_estimado,
           COALESCE(SUM(si.quantidade), 0) AS itens
    FROM solicitacoes s
    JOIN clientes c ON c.id = s.cliente_id
    LEFT JOIN solicitacao_itens si ON si.solicitacao_id = s.id
    LEFT JOIN produtos p ON p.id = si.produto_id
    ${where}
    GROUP BY s.id, c.nome
    ORDER BY s.criado_em DESC
    LIMIT $${params.length}`, params);
  return linhas.map(normalizarPedido);
}

async function detalhe(id) {
  const cabecalho = await consultar(`
    SELECT s.id, s.status, s.vendedor, s.criado_em, s.atualizado_em, c.nome AS cliente
    FROM solicitacoes s JOIN clientes c ON c.id = s.cliente_id WHERE s.id = $1`, [id]);
  if (!cabecalho[0]) return null;
  const itens = await consultar(`
    SELECT p.id AS produto_id, p.nome AS produto, si.quantidade, p.preco,
           ROUND((si.quantidade * p.preco)::numeric, 2) AS total
    FROM solicitacao_itens si JOIN produtos p ON p.id = si.produto_id
    WHERE si.solicitacao_id = $1 ORDER BY p.nome`, [id]);
  return { ...cabecalho[0], itens: itens.map((i) => ({ ...i, preco: Number(i.preco), total: Number(i.total) })) };
}

async function criar({ clienteId, vendedor, itens }) {
  const cliente = await consultar('SELECT id FROM clientes WHERE id = $1', [clienteId]);
  if (!cliente[0]) return { erro: 'cliente' };
  const produtoIds = [...new Set(itens.map((i) => i.produtoId))];
  const produtos = await consultar('SELECT id FROM produtos WHERE id = ANY($1::int[])', [produtoIds]);
  if (produtos.length !== produtoIds.length) return { erro: 'produto' };
  const id = await transacao(async (conexao) => {
    const criada = await conexao.query('INSERT INTO solicitacoes (cliente_id, vendedor) VALUES ($1, $2) RETURNING id', [clienteId, vendedor]);
    for (const item of itens) await conexao.query(
      'INSERT INTO solicitacao_itens (solicitacao_id, produto_id, quantidade) VALUES ($1, $2, $3)',
      [criada.rows[0].id, item.produtoId, item.quantidade]);
    return criada.rows[0].id;
  });
  return detalhe(id);
}

async function atualizarStatus(id, status) {
  const linhas = await consultar(
    'UPDATE solicitacoes SET status = $2, atualizado_em = now() WHERE id = $1 RETURNING id', [id, status]);
  return linhas[0] ? detalhe(id) : null;
}

// O gráfico combina histórico diário, média móvel de 7 dias e previsão simples.
// A tendência é identificada pela comparação da média recente com a anterior.
async function analise() {
  const [porStatus, serie, total] = await Promise.all([
    consultar(`SELECT s.status, count(DISTINCT s.id)::int AS quantidade,
      COALESCE(SUM(si.quantidade * p.preco), 0) AS valor
      FROM solicitacoes s
      LEFT JOIN solicitacao_itens si ON si.solicitacao_id = s.id
      LEFT JOIN produtos p ON p.id = si.produto_id
      WHERE s.criado_em >= CURRENT_DATE - INTERVAL '29 days' AND s.criado_em < CURRENT_DATE + INTERVAL '1 day'
      GROUP BY s.status ORDER BY quantidade DESC`),
    consultar(`SELECT to_char(criado_em::date, 'YYYY-MM-DD') AS periodo, count(*)::int AS solicitacoes
      FROM solicitacoes WHERE criado_em >= CURRENT_DATE - INTERVAL '29 days' AND criado_em < CURRENT_DATE + INTERVAL '1 day'
      GROUP BY criado_em::date ORDER BY periodo`),
    consultar(`SELECT count(DISTINCT s.id)::int AS solicitacoes,
      COALESCE(SUM(si.quantidade * p.preco), 0) AS valor
      FROM solicitacoes s
      LEFT JOIN solicitacao_itens si ON si.solicitacao_id = s.id
      LEFT JOIN produtos p ON p.id = si.produto_id
      WHERE s.criado_em >= CURRENT_DATE - INTERVAL '29 days' AND s.criado_em < CURRENT_DATE + INTERVAL '1 day'`),
  ]);
  const mapa = new Map(serie.map((x) => [String(x.periodo).slice(0, 10), Number(x.solicitacoes)]));
  const serieCompleta = [];
  for (let i = 29; i >= 0; i -= 1) {
    const d = new Date(); d.setUTCDate(d.getUTCDate() - i);
    const periodo = d.toISOString().slice(0, 10);
    const solicitacoes = mapa.get(periodo) || 0;
    const janela = [...serieCompleta.slice(-6).map((x) => x.solicitacoes), solicitacoes];
    serieCompleta.push({ periodo, solicitacoes, mediaMovel: Number((janela.reduce((a, b) => a + b, 0) / janela.length).toFixed(1)) });
  }
  const ultimos7 = serieCompleta.slice(-7).reduce((s, x) => s + x.solicitacoes, 0);
  const anteriores7 = serieCompleta.slice(-14, -7).reduce((s, x) => s + x.solicitacoes, 0);
  const variacao = anteriores7 ? Number((((ultimos7 - anteriores7) / anteriores7) * 100).toFixed(1)) : null;
  const previsaoDiaria = Number((ultimos7 / 7).toFixed(1));
  const hoje = new Date();
  for (let i = 1; i <= 7; i += 1) {
    const d = new Date(hoje); d.setUTCDate(d.getUTCDate() + i);
    serieCompleta.push({ periodo: d.toISOString().slice(0, 10), previsao: previsaoDiaria });
  }
  const gargalo = porStatus.find((x) => ['SOLICITADO', 'EM_COTACAO'].includes(x.status));
  const insights = [
    variacao === null ? 'Ainda não há histórico comparável de 7 dias.' :
      `O volume dos últimos 7 dias está ${variacao >= 0 ? 'acima' : 'abaixo'} em ${Math.abs(variacao)}% do período anterior.`,
    `A previsão para os próximos 7 dias é de aproximadamente ${Math.round(previsaoDiaria * 7)} novas solicitações.`,
    gargalo ? `${gargalo.quantidade} solicitações estão em ${gargalo.status.replace('_', ' ').toLowerCase()}; priorize este estágio.` : 'Não há solicitações pendentes nos estágios iniciais.',
  ];
  return {
    tipo: 'previsao',
    dados: {
      total: Number(total[0].solicitacoes), valorEstimado: Number(total[0].valor), variacaoSeteDias: variacao,
      porStatus: porStatus.map((x) => ({ ...x, valor: Number(x.valor) })), serie: serieCompleta,
      previsaoDiaria, insights,
    },
  };
}

module.exports = { STATUS, listar, detalhe, criar, atualizarStatus, analise };
