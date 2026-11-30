// Consultas SQL do módulo Estoque. Somente leitura, sempre parametrizadas.
const db = require('../../config/db');

const q = (sql, params) => db.consultarSomenteLeitura(sql, params);
const n = (v) => (v === null || v === undefined ? 0 : Number(v));

function clausulas(f, params, alias = 'e') {
  const c = [];
  if (f.unidade) { params.push(f.unidade); c.push(`${alias}.unidade_id = $${params.length}::int`); }
  if (f.produto) { params.push(f.produto); c.push(`${alias}.produto_id = $${params.length}::int`); }
  return c.length ? ' AND ' + c.join(' AND ') : '';
}

/** Posição atual por produto e unidade. */
async function niveis(f) {
  const p = [];
  const w = clausulas(f, p);
  const linhas = await q(
    `SELECT e.produto_id, pr.nome AS produto, pr.categoria, e.unidade_id, u.nome AS unidade,
            e.saldo, e.minimo, e.maximo, pr.custo_unitario,
            to_char(e.atualizado_em AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD"T"HH24:MI:SS') AS atualizado_em
       FROM estoque e
       JOIN produtos pr ON pr.id = e.produto_id
       JOIN unidades u ON u.id = e.unidade_id
      WHERE true${w}
      ORDER BY pr.nome, u.nome`, p);
  return linhas.map((l) => ({
    ...l,
    saldo: n(l.saldo), minimo: n(l.minimo), maximo: n(l.maximo), custo_unitario: n(l.custo_unitario),
  }));
}

/** Entradas e saídas por produto/unidade no intervalo. */
async function movimentos(desde, ate, f) {
  const p = [desde, ate];
  const w = clausulas(f, p, 'm');
  const linhas = await q(
    `SELECT m.produto_id, m.unidade_id,
            SUM(CASE WHEN m.tipo = 'entrada' THEN m.quantidade ELSE 0 END) AS entradas,
            SUM(CASE WHEN m.tipo = 'saida'   THEN m.quantidade ELSE 0 END) AS saidas
       FROM movimentacoes_estoque m
      WHERE m.data BETWEEN $1::date AND $2::date${w}
      GROUP BY m.produto_id, m.unidade_id`, p);
  return linhas.map((l) => ({ produto_id: l.produto_id, unidade_id: l.unidade_id, entradas: n(l.entradas), saidas: n(l.saidas) }));
}

/** Data da última saída por produto/unidade (até a data de referência). */
async function ultimasSaidas(ate, f) {
  const p = [ate];
  const w = clausulas(f, p, 'm');
  const linhas = await q(
    `SELECT m.produto_id, m.unidade_id, to_char(MAX(m.data), 'YYYY-MM-DD') AS ultima_saida
       FROM movimentacoes_estoque m
      WHERE m.tipo = 'saida' AND m.data <= $1::date${w}
      GROUP BY m.produto_id, m.unidade_id`, p);
  return linhas;
}

/** Saídas mensais por produto nos `meses` meses completos anteriores ao mês de `ref`. */
async function saidasMensais(ref, f, meses = 12) {
  const p = [ref, meses];
  const w = clausulas(f, p, 'm');
  const linhas = await q(
    `SELECT m.produto_id, to_char(date_trunc('month', m.data), 'YYYY-MM') AS mes, SUM(m.quantidade) AS qtd
       FROM movimentacoes_estoque m
      WHERE m.tipo = 'saida'
        AND m.data <  date_trunc('month', $1::date)
        AND m.data >= date_trunc('month', $1::date) - make_interval(months => $2::int)${w}
      GROUP BY 1, 2 ORDER BY 1, 2`, p);
  return linhas.map((l) => ({ produto_id: l.produto_id, mes: l.mes, qtd: n(l.qtd) }));
}

/** Entradas e saídas totais por mês (para reconstruir o histórico de giro). */
async function movimentosMensais(desde, ate, f) {
  const p = [desde, ate];
  const w = clausulas(f, p, 'm');
  const linhas = await q(
    `SELECT to_char(date_trunc('month', m.data), 'YYYY-MM') AS mes,
            SUM(CASE WHEN m.tipo = 'entrada' THEN m.quantidade ELSE 0 END) AS entradas,
            SUM(CASE WHEN m.tipo = 'saida'   THEN m.quantidade ELSE 0 END) AS saidas
       FROM movimentacoes_estoque m
      WHERE m.data BETWEEN $1::date AND $2::date${w}
      GROUP BY 1 ORDER BY 1`, p);
  return linhas.map((l) => ({ mes: l.mes, entradas: n(l.entradas), saidas: n(l.saidas) }));
}

async function ultimaAtualizacao() {
  const [r] = await q(
    `SELECT to_char(MAX(atualizado_em) AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD"T"HH24:MI:SS') AS ultima FROM estoque`, []);
  return r.ultima;
}

module.exports = { niveis, movimentos, ultimasSaidas, saidasMensais, movimentosMensais, ultimaAtualizacao };
