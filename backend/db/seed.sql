-- =====================================================================
-- Dataset de teste FICTÍCIO ([PREMISSA]: coerente entre telas,
-- relatórios e respostas da IA). As datas são relativas a CURRENT_DATE,
-- então a demonstração sempre mostra dados "recentes".
-- setseed garante que o mesmo dataset seja gerado em toda execução.
-- =====================================================================
BEGIN;
SELECT setseed(0.42);

TRUNCATE solicitacao_itens, solicitacoes, itens_venda, vendas, propostas, movimentacoes_estoque, estoque,
         clientes, produtos, unidades, metas, alertas, insights_ia,
         relatorios_agendados, auditoria_ia, historico_relatorios
         RESTART IDENTITY CASCADE;

INSERT INTO unidades (nome) VALUES ('Matriz - São Paulo'), ('Filial - Campinas');

INSERT INTO produtos (nome, categoria, preco, custo_unitario) VALUES
 ('Luva de procedimento (cx 100)', 'Descartáveis',  45.00,  28.00),
 ('Seringa 10 ml (cx 100)',        'Descartáveis',  89.00,  52.00),
 ('Máscara N95 (cx 20)',           'EPI',          120.00,  70.00),
 ('Avental descartável (pct 10)',  'EPI',           65.00,  38.00),
 ('Oxímetro de pulso',             'Equipamentos', 180.00, 105.00),
 ('Termômetro digital',            'Equipamentos',  75.00,  40.00),
 ('Esfigmomanômetro',              'Equipamentos', 240.00, 150.00),
 ('Cateter venoso (cx 50)',        'Descartáveis', 310.00, 190.00),
 ('Gaze estéril (pct 500)',        'Curativos',     95.00,  55.00),
 ('Atadura crepe (pct 12)',        'Curativos',     58.00,  31.00),
 ('Nebulizador ultrassônico',      'Equipamentos', 890.00, 560.00),
 ('Cadeira de rodas dobrável',     'Equipamentos', 760.00, 480.00);

INSERT INTO clientes (nome)
SELECT 'Cliente ' || lpad(g::text, 2, '0') ||
       (ARRAY[' - Hospital',' - Clínica',' - Laboratório',' - Farmácia'])[1 + (g % 4)]
FROM generate_series(1, 20) g;

-- Solicitações da força de vendas: dados compartilhados com o novo módulo.
-- O histórico de 30 dias sustenta a média móvel e a previsão no dashboard.
INSERT INTO solicitacoes (cliente_id, vendedor, status, criado_em, atualizado_em)
SELECT 1 + floor(random() * 20)::int,
       (ARRAY['Ana Martins', 'Bruno Lima', 'Carla Souza', 'Diego Alves'])[1 + floor(random() * 4)::int],
       (ARRAY['SOLICITADO','EM_COTACAO','APROVADO','RECUSADO','CONCLUIDO'])[1 + floor(random() * 5)::int],
       now() - (floor(random() * 30)::int || ' days')::interval,
       now() - (floor(random() * 5)::int || ' hours')::interval
FROM generate_series(1, 95);

INSERT INTO solicitacao_itens (solicitacao_id, produto_id, quantidade)
SELECT s.id, 1 + floor(random() * 12)::int, 1 + floor(random() * 35)::int
FROM solicitacoes s
CROSS JOIN LATERAL generate_series(1, 1 + floor(random() * 3)::int) quantidade_itens;

-- Vendas: 5 por dia nos últimos 730 dias, com sazonalidade anual leve.
INSERT INTO vendas (data, cliente_id, unidade_id, valor_total)
SELECT d::date,
       1 + floor(random() * 20)::int,
       CASE WHEN random() < 0.65 THEN 1 ELSE 2 END,
       0
FROM generate_series(CURRENT_DATE - 730, CURRENT_DATE - 1, interval '1 day') d,
     generate_series(1, 5) n;

-- Itens: 1 a 3 por venda. Produtos 11 e 12 não vendem nos últimos 120 dias
-- (alimenta RF-E02 baixa rotatividade).
INSERT INTO itens_venda (venda_id, produto_id, quantidade, valor)
SELECT v.id, x.produto_id, x.qtd, x.qtd * p.preco
FROM vendas v
CROSS JOIN LATERAL (
  SELECT CASE WHEN v.data >= CURRENT_DATE - 120
              THEN 1 + floor(random() * 10)::int
              ELSE 1 + floor(random() * 12)::int END AS produto_id,
         -- quantidade com sazonalidade: pico no inverno (jun-ago)
         greatest(1, round((2 + random() * 6) *
           (1 + 0.25 * cos(2 * pi() * (extract(month FROM v.data) - 7) / 12)))::int) AS qtd,
         i
  FROM generate_series(1, 1 + floor(random() * 3)::int + (v.id * 0)) i
) x
JOIN produtos p ON p.id = x.produto_id;

UPDATE vendas v SET valor_total = s.total
FROM (SELECT venda_id, sum(valor) total FROM itens_venda GROUP BY venda_id) s
WHERE s.venda_id = v.id;
DELETE FROM vendas WHERE valor_total = 0;

-- Propostas: ~1,5 por dia nos últimos 180 dias.
INSERT INTO propostas (data, cliente_id, unidade_id, status, valor, probabilidade)
SELECT d::date,
       1 + floor(random() * 20)::int,
       CASE WHEN random() < 0.65 THEN 1 ELSE 2 END,
       s.status,
       round((1500 + random() * 18000)::numeric, 2),
       CASE s.status WHEN 'ganha' THEN 100 WHEN 'perdida' THEN 0
                     ELSE CASE WHEN random() < 0.8 THEN round((20 + random() * 60)::numeric, 0) END END
FROM generate_series(CURRENT_DATE - 180, CURRENT_DATE - 1, interval '1 day') d
CROSS JOIN LATERAL (
  SELECT (ARRAY['aberta','em_negociacao','ganha','perdida'])[1 + floor(random() * 4)::int] AS status,
         g FROM generate_series(1, 1 + floor(random() * 2)::int + (extract(day FROM d)::int * 0)) g
) s;

-- Movimentações: saídas = itens vendidos.
INSERT INTO movimentacoes_estoque (data, produto_id, unidade_id, tipo, quantidade)
SELECT v.data, i.produto_id, v.unidade_id, 'saida', sum(i.quantidade)
FROM itens_venda i JOIN vendas v ON v.id = i.venda_id
GROUP BY v.data, i.produto_id, v.unidade_id;

-- Entradas: reposição semanal igual às saídas da semana anterior.
-- Produtos 3 e 8 recebem só metade nas últimas 5 semanas (ficam abaixo do mínimo).
INSERT INTO movimentacoes_estoque (data, produto_id, unidade_id, tipo, quantidade)
SELECT s.semana, s.produto_id, s.unidade_id, 'entrada', s.qtd
FROM (
  SELECT (date_trunc('week', data) + interval '7 days')::date AS semana, produto_id, unidade_id,
         ceil(sum(quantidade * CASE WHEN produto_id IN (3, 8) AND data >= CURRENT_DATE - 35 THEN 0.5 ELSE 1.0 END))::int AS qtd
  FROM movimentacoes_estoque WHERE tipo = 'saida'
  GROUP BY 1, 2, 3
) s
WHERE s.semana < CURRENT_DATE AND s.qtd > 0;

-- Saldo atual com alguns itens abaixo do mínimo (RF-E01) e itens parados (RF-E02).
INSERT INTO estoque (produto_id, unidade_id, saldo, minimo, maximo, atualizado_em)
SELECT p.id, u.id,
       CASE WHEN p.id IN (3, 8) THEN 6 + u.id
            WHEN p.id IN (11, 12) THEN 35 + 5 * u.id
            ELSE 40 + floor(random() * 120)::int END,
       20, 200,
       now() - interval '2 hours'
FROM produtos p, unidades u;

-- Estoque inicial: entrada de abertura que torna o saldo atual coerente com
-- todas as movimentações (saldo = abertura + entradas - saídas).
INSERT INTO movimentacoes_estoque (data, produto_id, unidade_id, tipo, quantidade)
SELECT CURRENT_DATE - 731, e.produto_id, e.unidade_id, 'entrada',
       e.saldo - COALESCE(sum(CASE WHEN m.tipo = 'entrada' THEN m.quantidade ELSE -m.quantidade END), 0)
FROM estoque e
LEFT JOIN movimentacoes_estoque m ON m.produto_id = e.produto_id AND m.unidade_id = e.unidade_id
GROUP BY e.produto_id, e.unidade_id, e.saldo
HAVING e.saldo - COALESCE(sum(CASE WHEN m.tipo = 'entrada' THEN m.quantidade ELSE -m.quantidade END), 0) > 0;

-- Metas: receita mensal geral. Mês corrente = R$ 220.000 (mesmo número do guia).
INSERT INTO metas (indicador, inicio, fim, escopo, escopo_id, valor, responsavel, criado_por)
SELECT 'receita', m::date, (m + interval '1 month - 1 day')::date, 'geral', NULL,
       CASE WHEN m = date_trunc('month', CURRENT_DATE) THEN 220000 ELSE 210000 END,
       'Diretoria Comercial', 'seed'
FROM generate_series(date_trunc('month', CURRENT_DATE) - interval '5 months',
                     date_trunc('month', CURRENT_DATE), interval '1 month') m;

-- Meta por unidade no mês corrente
INSERT INTO metas (indicador, inicio, fim, escopo, escopo_id, valor, responsavel, criado_por) VALUES
 ('receita', date_trunc('month', CURRENT_DATE)::date,
  (date_trunc('month', CURRENT_DATE) + interval '1 month - 1 day')::date, 'unidade', 1, 145000, 'Gerente Matriz', 'seed'),
 ('receita', date_trunc('month', CURRENT_DATE)::date,
  (date_trunc('month', CURRENT_DATE) + interval '1 month - 1 day')::date, 'unidade', 2,  85000, 'Gerente Campinas', 'seed');

COMMIT;
