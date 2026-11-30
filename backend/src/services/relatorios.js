// =====================================================================
// Relatórios (RF-R01 a RF-R04): exporta a visão atual em PDF ou Excel,
// com os filtros, o período, o usuário e o horário de atualização no
// cabeçalho. Os números vêm da mesma camada analítica das telas.
// =====================================================================
const I = require('./indicadores');
const { gerarResumo } = require('./ia/resumo');
const { podeVer } = require('../config/permissoes');
const F = require('../utils/formato');
const { acessoNegado, requisicaoInvalida } = require('../utils/erros');

const VISOES = { vendas: 'vendas', estoque: 'estoque', metas: 'metas', resumo: null };
const TITULOS = { vendas: 'Vendas', estoque: 'Estoque', metas: 'Metas', resumo: 'Resumo gerencial' };

function verificarAcesso(visao, perfil) {
  if (!(visao in VISOES)) throw requisicaoInvalida('Visão inválida.', ['Use vendas, estoque, metas ou resumo.']);
  const modulo = VISOES[visao];
  if (modulo && !podeVer(perfil, modulo)) throw acessoNegado(`Seu perfil não tem acesso ao módulo ${modulo}.`);
}

const col = (chave, titulo, tipo = 'texto') => ({ chave, titulo, tipo });

/** Monta a visão como blocos de KPIs e tabelas, independente do formato. */
async function montarVisao(visao, f, perfil) {
  verificarAcesso(visao, perfil);
  if (visao === 'vendas') {
    const [r, pp, pr, cl] = await Promise.all([I.receita(f), I.propostas(f), I.rankingProdutos(f, { limite: 10 }), I.rankingClientes(f, { limite: 10 })]);
    return {
      kpis: [
        ['Receita', F.moeda(r.dados.receita)], ['Vendas', F.numero(r.dados.vendas)], ['Ticket médio', F.moeda(r.dados.ticketMedio)],
        ['Variação x período anterior', F.pct(r.dados.variacaoPercentual)], ['Acumulado no ano', F.moeda(r.dados.acumuladoAno)],
      ],
      tabelas: [
        { titulo: 'Top 10 produtos por receita', colunas: [col('posicao', '#', 'numero'), col('nome', 'Produto'), col('receita', 'Receita', 'moeda'), col('volume', 'Volume', 'numero'), col('participacao', 'Part. %', 'pct')], linhas: pr.dados.itens },
        { titulo: 'Top 10 clientes', colunas: [col('posicao', '#', 'numero'), col('nome', 'Cliente'), col('receita', 'Receita', 'moeda'), col('compras', 'Compras', 'numero'), col('ticketMedio', 'Ticket médio', 'moeda')], linhas: cl.dados.itens },
        { titulo: 'Propostas por status', colunas: [col('status', 'Status'), col('quantidade', 'Qtde', 'numero'), col('valor', 'Valor', 'moeda'), col('probabilidadeMedia', 'Prob. média %', 'pct')], linhas: pp.dados.porStatus },
      ],
    };
  }
  if (visao === 'estoque') {
    const [n, b, c] = await Promise.all([I.niveisEstoque(f), I.baixaRotatividade(f), I.capitalImobilizado(f)]);
    return {
      kpis: [['Capital imobilizado', F.moeda(c.dados.total)], ['Posições abaixo do mínimo', F.numero(n.dados.abaixoMinimo)], ['Valor parado (baixa rotatividade)', F.moeda(b.dados.valorParadoTotal)]],
      tabelas: [
        { titulo: 'Níveis de estoque', colunas: [col('produto', 'Produto'), col('unidade', 'Unidade'), col('saldo', 'Saldo', 'numero'), col('minimo', 'Mínimo', 'numero'), col('maximo', 'Máximo', 'numero'), col('status', 'Status')], linhas: n.dados.itens },
        { titulo: `Baixa rotatividade (> ${b.dados.regraDias} dias sem saída)`, colunas: [col('produto', 'Produto'), col('unidade', 'Unidade'), col('ultimaSaida', 'Última saída'), col('valorParado', 'Valor parado', 'moeda')], linhas: b.dados.itens },
        { titulo: 'Capital por categoria', colunas: [col('categoria', 'Categoria'), col('valor', 'Valor', 'moeda')], linhas: c.dados.porCategoria },
      ],
    };
  }
  if (visao === 'metas') {
    const a = await I.atingimentoMetas(f);
    return {
      kpis: [['Data de referência', F.data(a.dados.dataReferencia)]],
      tabelas: [{
        titulo: 'Atingimento de metas',
        colunas: [col('escopo', 'Escopo'), col('responsavel', 'Responsável'), col('meta', 'Meta', 'moeda'), col('realizado', 'Realizado', 'moeda'), col('ritmoEsperado', 'Ritmo esperado', 'moeda'), col('projecaoFechamento', 'Projeção', 'moeda'), col('percentualProjetado', 'Proj. %', 'pct'), col('status', 'Status')],
        linhas: a.dados.itens,
      }],
    };
  }
  const r = await gerarResumo('diario', perfil);
  return {
    kpis: r.kpis.map((k) => [k.indicador, k.unidade === 'R$' ? F.moeda(k.valor) : `${F.numero(k.valor, k.unidade === '%' ? 1 : 0)} ${k.unidade === 'R$' ? '' : k.unidade}`.trim()]),
    tabelas: [{ titulo: 'Pontos de atenção', colunas: [col('severidade', 'Severidade'), col('indicador', 'Indicador'), col('motivo', 'Motivo')], linhas: r.pontosDeAtencao }],
    texto: r.texto,
  };
}

const formatarCelula = (v, tipo) => {
  if (v === null || v === undefined) return '—';
  if (tipo === 'moeda') return F.moeda(v);
  if (tipo === 'pct') return F.pct(v, false);
  if (tipo === 'numero') return F.numero(v);
  return String(v);
};

function cabecalho(visao, f, usuario, atualizadoEm) {
  const filtros = ['unidade', 'produto', 'cliente'].filter((k) => f[k]).map((k) => `${k}: ${f[k]}`).join(', ') || 'nenhum';
  return [
    ['Relatório', TITULOS[visao]],
    ['Período', F.periodo(f)],
    ['Filtros', filtros],
    ['Gerado por', usuario],
    ['Gerado em', new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })],
    ['Dados atualizados até', atualizadoEm || '—'],
  ];
}

async function gerarXlsx(visao, conteudo, cab) {
  const ExcelJS = require('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Painel Gerencial';
  const ws = wb.addWorksheet(TITULOS[visao]);
  cab.forEach(([k, v]) => ws.addRow([k, v]).getCell(1).font = { bold: true });
  ws.addRow([]);
  conteudo.kpis.forEach(([k, v]) => ws.addRow([k, v]));
  if (conteudo.texto) { ws.addRow([]); ws.addRow([conteudo.texto]); }
  for (const t of conteudo.tabelas) {
    ws.addRow([]);
    ws.addRow([t.titulo]).font = { bold: true, size: 12 };
    const h = ws.addRow(t.colunas.map((c) => c.titulo));
    h.font = { bold: true };
    h.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5E7EB' } }; });
    for (const l of t.linhas) {
      const row = ws.addRow(t.colunas.map((c) => (c.tipo === 'texto' ? l[c.chave] ?? '' : l[c.chave] ?? null)));
      t.colunas.forEach((c, i) => {
        if (c.tipo === 'moeda') row.getCell(i + 1).numFmt = '"R$" #,##0.00';
        if (c.tipo === 'pct') row.getCell(i + 1).numFmt = '0.0"%"';
      });
    }
  }
  ws.columns.forEach((c, i) => { c.width = i === 0 ? 34 : 18; });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

function gerarPdf(visao, conteudo, cab) {
  const PDFDocument = require('pdfkit');
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const partes = [];
    doc.on('data', (b) => partes.push(b));
    doc.on('end', () => resolve(Buffer.concat(partes)));
    doc.on('error', reject);

    doc.fontSize(16).text(`Painel Gerencial — ${TITULOS[visao]}`);
    doc.moveDown(0.5).fontSize(9).fillColor('#555');
    cab.slice(1).forEach(([k, v]) => doc.text(`${k}: ${v}`));
    doc.fillColor('#000').moveDown();
    doc.fontSize(11);
    conteudo.kpis.forEach(([k, v]) => doc.text(`${k}: ${v}`));
    if (conteudo.texto) doc.moveDown(0.5).fontSize(10).text(conteudo.texto);

    const largura = doc.page.width - 80;
    for (const t of conteudo.tabelas) {
      doc.moveDown().fontSize(12).text(t.titulo, 40);
      const w = largura / t.colunas.length;
      const linha = (valores, negrito) => {
        if (doc.y > doc.page.height - 60) doc.addPage();
        const y = doc.y;
        doc.font(negrito ? 'Helvetica-Bold' : 'Helvetica').fontSize(8);
        valores.forEach((v, i) => doc.text(v, 40 + i * w, y, { width: w - 4, ellipsis: true, lineBreak: false }));
        doc.moveDown(0.6);
      };
      linha(t.colunas.map((c) => c.titulo), true);
      if (!t.linhas.length) linha(['Sem dados para os filtros selecionados.'], false);
      t.linhas.forEach((l) => linha(t.colunas.map((c) => formatarCelula(l[c.chave], c.tipo)), false));
      doc.font('Helvetica');
    }
    doc.end();
  });
}

/** Gera o arquivo. Retorna { buffer, nomeArquivo, contentType }. */
async function exportar({ visao, formato, filtros, usuario, perfil }) {
  const conteudo = await montarVisao(visao, filtros, perfil);
  const modulo = visao === 'estoque' ? 'estoque' : 'vendas';
  const cab = cabecalho(visao, filtros, usuario, (await I.atualizacao(modulo)).atualizadoEm);
  const base = `painel_${visao}_${filtros.inicio}_${filtros.fim}`;
  if (formato === 'xlsx') {
    return { buffer: await gerarXlsx(visao, conteudo, cab), nomeArquivo: `${base}.xlsx`, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
  }
  return { buffer: await gerarPdf(visao, conteudo, cab), nomeArquivo: `${base}.pdf`, contentType: 'application/pdf' };
}

module.exports = { exportar, montarVisao, verificarAcesso, VISOES };
