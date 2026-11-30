-- =====================================================================
-- Painel Gerencial Web com IA - schema PostgreSQL
-- Parte A: tabelas de ORIGEM (vendas, estoque, propostas, produtos...)
--   [PREMISSA] Essas tabelas pertencem aos módulos de outros grupos.
--   Aqui existe apenas uma versão mínima para desenvolvimento e testes.
--   Em produção, substitua por views sobre as tabelas/API de integração,
--   mantendo os mesmos nomes de coluna.
-- Parte B: tabelas NOVAS do Painel (metas, insights_ia, alertas,
--   relatorios_agendados, auditoria_ia) + historico_relatorios.
-- =====================================================================

-- ---------- Parte A: origem ([PREMISSA]) ----------
CREATE TABLE IF NOT EXISTS unidades (
  id          SERIAL PRIMARY KEY,
  nome        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS produtos (
  id              SERIAL PRIMARY KEY,
  nome            TEXT NOT NULL,
  categoria       TEXT NOT NULL,
  preco           NUMERIC(12,2) NOT NULL,
  custo_unitario  NUMERIC(12,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS clientes (
  id    SERIAL PRIMARY KEY,
  nome  TEXT NOT NULL
);

-- Solicitações da força de vendas (antes estavam somente em memória no app mobile).
-- Agora usam o mesmo banco PostgreSQL que alimenta o painel e seus indicadores.
CREATE TABLE IF NOT EXISTS solicitacoes (
  id            SERIAL PRIMARY KEY,
  cliente_id    INT NOT NULL REFERENCES clientes(id),
  vendedor      TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'SOLICITADO'
                CHECK (status IN ('SOLICITADO','EM_COTACAO','APROVADO','RECUSADO','CONCLUIDO','CANCELADO')),
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_solicitacoes_criado_em ON solicitacoes(criado_em);
CREATE INDEX IF NOT EXISTS ix_solicitacoes_status ON solicitacoes(status);

CREATE TABLE IF NOT EXISTS solicitacao_itens (
  id              SERIAL PRIMARY KEY,
  solicitacao_id  INT NOT NULL REFERENCES solicitacoes(id) ON DELETE CASCADE,
  produto_id      INT NOT NULL REFERENCES produtos(id),
  quantidade      INT NOT NULL CHECK (quantidade > 0)
);

CREATE TABLE IF NOT EXISTS vendas (
  id          SERIAL PRIMARY KEY,
  data        DATE NOT NULL,
  cliente_id  INT NOT NULL REFERENCES clientes(id),
  unidade_id  INT NOT NULL REFERENCES unidades(id),
  valor_total NUMERIC(14,2) NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_vendas_data ON vendas(data);

CREATE TABLE IF NOT EXISTS itens_venda (
  id          SERIAL PRIMARY KEY,
  venda_id    INT NOT NULL REFERENCES vendas(id) ON DELETE CASCADE,
  produto_id  INT NOT NULL REFERENCES produtos(id),
  quantidade  INT NOT NULL,
  valor       NUMERIC(14,2) NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_itens_venda_venda ON itens_venda(venda_id);

CREATE TABLE IF NOT EXISTS propostas (
  id            SERIAL PRIMARY KEY,
  data          DATE NOT NULL,
  cliente_id    INT NOT NULL REFERENCES clientes(id),
  unidade_id    INT NOT NULL REFERENCES unidades(id),
  status        TEXT NOT NULL CHECK (status IN ('aberta','em_negociacao','ganha','perdida')),
  valor         NUMERIC(14,2) NOT NULL,
  probabilidade NUMERIC(5,2)          -- 0 a 100; pode ser nulo (RF-V02: "quando disponível")
);

CREATE TABLE IF NOT EXISTS estoque (
  produto_id     INT NOT NULL REFERENCES produtos(id),
  unidade_id     INT NOT NULL REFERENCES unidades(id),
  saldo          INT NOT NULL,
  minimo         INT NOT NULL,
  maximo         INT NOT NULL,
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (produto_id, unidade_id)
);

CREATE TABLE IF NOT EXISTS movimentacoes_estoque (
  id          SERIAL PRIMARY KEY,
  data        DATE NOT NULL,
  produto_id  INT NOT NULL REFERENCES produtos(id),
  unidade_id  INT NOT NULL REFERENCES unidades(id),
  tipo        TEXT NOT NULL CHECK (tipo IN ('entrada','saida')),
  quantidade  INT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_mov_data ON movimentacoes_estoque(data);

-- ---------- Parte B: tabelas novas do Painel ----------
CREATE TABLE IF NOT EXISTS metas (
  id           SERIAL PRIMARY KEY,
  indicador    TEXT NOT NULL DEFAULT 'receita',
  inicio       DATE NOT NULL,
  fim          DATE NOT NULL,
  escopo       TEXT NOT NULL CHECK (escopo IN ('geral','unidade','produto','cliente')),
  escopo_id    INT,                       -- id da unidade/produto/cliente; nulo quando geral
  valor        NUMERIC(14,2) NOT NULL CHECK (valor > 0),
  responsavel  TEXT NOT NULL,
  criado_por   TEXT NOT NULL,
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (fim >= inicio)
);

CREATE TABLE IF NOT EXISTS insights_ia (
  id          SERIAL PRIMARY KEY,
  tipo        TEXT NOT NULL,              -- 'resumo_diario' | 'resumo_semanal'
  periodo_ini DATE NOT NULL,
  periodo_fim DATE NOT NULL,
  conteudo    JSONB NOT NULL,
  gerado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS alertas (
  id          SERIAL PRIMARY KEY,
  indicador   TEXT NOT NULL,
  motivo      TEXT NOT NULL,
  severidade  TEXT NOT NULL CHECK (severidade IN ('baixa','media','alta')),
  periodo_ini DATE NOT NULL,
  periodo_fim DATE NOT NULL,
  evidencia   JSONB NOT NULL,
  acao_sugerida TEXT,
  modulo      TEXT NOT NULL,              -- vendas | estoque | metas (usado no RBAC)
  ativo       BOOLEAN NOT NULL DEFAULT true,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS relatorios_agendados (
  id            SERIAL PRIMARY KEY,
  usuario       TEXT NOT NULL,
  perfil        TEXT NOT NULL,            -- perfil de quem agendou: o relatório respeita essas permissões
  visao         TEXT NOT NULL,            -- vendas | estoque | metas | resumo
  formato       TEXT NOT NULL CHECK (formato IN ('pdf','xlsx')),
  frequencia    TEXT NOT NULL CHECK (frequencia IN ('diaria','semanal','mensal')),
  destinatarios TEXT[] NOT NULL,
  filtros       JSONB NOT NULL DEFAULT '{}',
  ativo         BOOLEAN NOT NULL DEFAULT true,
  ultima_execucao TIMESTAMPTZ,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS auditoria_ia (
  id           SERIAL PRIMARY KEY,
  usuario      TEXT NOT NULL,
  perfil       TEXT NOT NULL,
  pergunta     TEXT NOT NULL,
  intencao     JSONB,                     -- plano gerado (métrica, período, dimensões)
  fonte        TEXT,                      -- métrica do catálogo consultada
  status       TEXT NOT NULL,             -- ok | negado | sem_dados | metrica_inexistente | erro
  duracao_ms   INT NOT NULL,
  provedor     TEXT,
  tokens_entrada INT,
  tokens_saida   INT,
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- [PREMISSA] Tabela não listada no guia, necessária para o histórico do RF-R04.
CREATE TABLE IF NOT EXISTS historico_relatorios (
  id          SERIAL PRIMARY KEY,
  usuario     TEXT NOT NULL,
  visao       TEXT NOT NULL,
  formato     TEXT NOT NULL,
  parametros  JSONB NOT NULL,
  origem      TEXT NOT NULL CHECK (origem IN ('manual','agendado')),
  status      TEXT NOT NULL CHECK (status IN ('gerado','enviado','falhou')),
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Usuário somente leitura para a camada de consultas da IA (guardrail PDF 5.3)
-- Execute como superusuário e ajuste a senha:
-- CREATE ROLE painel_leitura LOGIN PASSWORD 'troque-esta-senha';
-- GRANT SELECT ON ALL TABLES IN SCHEMA public TO painel_leitura;
