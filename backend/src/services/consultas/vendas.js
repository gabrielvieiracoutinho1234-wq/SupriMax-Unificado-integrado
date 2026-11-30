// Consultas SQL do módulo Vendas. Somente leitura, sempre parametrizadas.
// A receita é somada a partir de itens_venda para que o filtro por produto
// funcione e para que telas, relatórios e IA usem exatamente a mesma regra.
const db = require('../../config/db');

const q = (sql, params) => db.consultarSomenteLeitura(sql, params);
const n = (v) => (v === null || v === undefined ? 0 : Number(v));

function clausulas(f, params, { produto = true } = {}) {
  const c = [];
  if (f.unidade) { params.push(f.unidade); c.push(`v.unidade_id = $${params.length}::int`); }
  if (f.cliente) { params.push(f.cliente); c.push(`v.cliente_id = $${params.length}::int`); }
  if (produto && f.produto) { params.push(f.produto); c.push(`i.produto_id = $${params.length}::int`); }
  return c.length ? ' AND ' + c.join(' AND ') : '';
}

async function totais(inicio, fim, f) {
  const p = [inicio, fim];
  const w = clausulas(f, p);
  const [r] = await q(
    `SELECT COALESCE(SUM(i.valor), 0) AS receita, COUNT(DISTINCT v.id) AS vendas
       FROM vendas v JOIN itens_venda i ON i.venda_id = v.id
      WHERE v.data BETWEEN $1::date AND $2::date${w}`, p);
  return { receita: n(r.receita), vendas: n(r.vendas) };
}

/** Série temporal de receita por 'day' ou 'month'. */
async function serie(inicio, fim, f, grao = 'day') {
  const g = grao === 'month' ? 'month' : 'day';
  const p = [inicio, fim];
  const w = clausulas(f, p);
  const linhas = await q(
    `SELECT to_char(date_trunc('${g}', v.data), 'YYYY-MM-DD') AS periodo,
            SUM(i.valor) AS receita, COUNT(DISTINCT v.id) AS vendas
       FROM vendas v JOIN itens_venda i ON i.venda_id = v.id
      WHERE v.data BETWEEN $1::date AND $2::date${w}
      GROUP BY 1 ORDER BY 1`, p);
  return linhas.map((l) => ({ periodo: l.periodo, receita: n(l.receita), vendas: n(l.vendas) }));
}

async function rankingProdutos(f, limite, ordem = 'receita') {
  const p = [f.inicio, f.fim];
  const w = clausulas(f, p);
  p.push(limite);
  const ordemSql = ordem === 'volume' ? 'volume' : 'receita';
  const linhas = await q(
    `SELECT pr.id, pr.nome, pr.categoria, SUM(i.valor) AS receita, SUM(i.quantidade) AS volume
       FROM vendas v JOIN itens_venda i ON i.venda_id = v.id JOIN produtos pr ON pr.id = i.produto_id
      WHERE v.data BETWEEN $1::date AND $2::date${w}
      GROUP BY pr.id, pr.nome, pr.categoria
      ORDER BY ${ordemSql} DESC, pr.id
      LIMIT $${p.length}::int`, p);
  return linhas.map((l) => ({ id: l.id, nome: l.nome, categoria: l.categoria, receita: n(l.receita), volume: n(l.volume) }));
}

async function rankingClientes(f, limite) {
  const p = [f.inicio, f.fim];
  const w = clausulas(f, p);
  p.push(limite);
  const linhas = await q(
    `SELECT c.id, c.nome, SUM(i.valor) AS receita, COUNT(DISTINCT v.id) AS compras
       FROM vendas v JOIN itens_venda i ON i.venda_id = v.id JOIN clientes c ON c.id = v.cliente_id
      WHERE v.data BETWEEN $1::date AND $2::date${w}
      GROUP BY c.id, c.nome
      ORDER BY receita DESC, c.id
      LIMIT $${p.length}::int`, p);
  return linhas.map((l) => ({ id: l.id, nome: l.nome, receita: n(l.receita), compras: n(l.compras) }));
}

/** Variação de receita por produto ou cliente entre dois períodos (para desvios de meta). */
async function variacaoPorDimensao(dimensao, atual, anterior, f) {
  const col = dimensao === 'cliente' ? 'v.cliente_id' : 'i.produto_id';
  const tabela = dimensao === 'cliente' ? 'clientes' : 'produtos';
  const p = [atual.inicio, atual.fim, anterior.inicio, anterior.fim];
  const w = clausulas(f, p);
  const linhas = await q(
    `SELECT x.id, x.nome,
            SUM(CASE WHEN v.data BETWEEN $1::date AND $2::date THEN i.valor ELSE 0 END) AS atual,
            SUM(CASE WHEN v.data BETWEEN $3::date AND $4::date THEN i.valor ELSE 0 END) AS anterior
       FROM vendas v JOIN itens_venda i ON i.venda_id = v.id JOIN ${tabela} x ON x.id = ${col}
      WHERE (v.data BETWEEN $1::date AND $2::date OR v.data BETWEEN $3::date AND $4::date)${w}
      GROUP BY x.id, x.nome`, p);
  return linhas.map((l) => ({ id: l.id, nome: l.nome, atual: n(l.atual), anterior: n(l.anterior) }));
}

async function propostasPorStatus(f) {
  const p = [f.inicio, f.fim];
  const w = clausulas(f, p, { produto: false }).replace(/v\./g, 'pp.');
  const linhas = await q(
    `SELECT pp.status, COUNT(*) AS quantidade, SUM(pp.valor) AS valor,
            AVG(pp.probabilidade) AS probabilidade_media,
            COUNT(pp.probabilidade) AS com_probabilidade,
            SUM(pp.valor * pp.probabilidade / 100) AS valor_ponderado
       FROM propostas pp
      WHERE pp.data BETWEEN $1::date AND $2::date${w}
      GROUP BY pp.status ORDER BY pp.status`, p);
  return linhas.map((l) => ({
    status: l.status,
    quantidade: n(l.quantidade),
    valor: n(l.valor),
    probabilidadeMedia: l.probabilidade_media === null ? null : Math.round(Number(l.probabilidade_media) * 10) / 10,
    comProbabilidade: n(l.com_probabilidade),
    valorPonderado: l.valor_ponderado === null ? null : Math.round(Number(l.valor_ponderado) * 100) / 100,
  }));
}

/** Receita mensal dos meses COMPLETOS anteriores ao mês de `fim` (até 36 meses). */
async function serieMensalHistorica(fim, f, meses = 36) {
  const p = [fim, meses];
  const w = clausulas(f, p);
  const linhas = await q(
    `WITH meses AS (
       SELECT to_char(m, 'YYYY-MM') AS mes
         FROM generate_series(date_trunc('month', $1::date) - make_interval(months => $2::int),
                              date_trunc('month', $1::date) - interval '1 month', interval '1 month') m
     ), dados AS (
       SELECT to_char(date_trunc('month', v.data), 'YYYY-MM') AS mes, SUM(i.valor) AS valor
         FROM vendas v JOIN itens_venda i ON i.venda_id = v.id
        WHERE v.data <  date_trunc('month', $1::date)
          AND v.data >= date_trunc('month', $1::date) - make_interval(months => $2::int)${w}
        GROUP BY 1
     )
     SELECT meses.mes, COALESCE(dados.valor, 0) AS valor
       FROM meses LEFT JOIN dados USING (mes) ORDER BY meses.mes`, p);
  const serieCompleta = linhas.map((l) => ({ mes: l.mes, valor: n(l.valor) }));
  // Descarta meses vazios ANTES do início do histórico (não são "zero vendas", são "sem dado").
  const primeiro = serieCompleta.findIndex((s) => s.valor > 0);
  return primeiro === -1 ? [] : serieCompleta.slice(primeiro);
}

async function ultimaAtualizacao() {
  const [r] = await q(`SELECT to_char(MAX(data), 'YYYY-MM-DD') AS ultima FROM vendas`, []);
  return r.ultima;
}

module.exports = {
  totais, serie, rankingProdutos, rankingClientes, variacaoPorDimensao,
  propostasPorStatus, serieMensalHistorica, ultimaAtualizacao,
};
