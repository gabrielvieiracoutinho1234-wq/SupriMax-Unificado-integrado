
-- Tabela de usuários do SupriMax.
-- Não altera nem apaga os dados dos outros módulos.

CREATE TABLE IF NOT EXISTS usuarios (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    email VARCHAR(180) NOT NULL,
    senha_hash TEXT NOT NULL,
    perfil VARCHAR(30) NOT NULL
        CHECK (perfil IN (
            'diretor',
            'gerente_vendas',
            'gestor_estoque',
            'analista'
        )),
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    demonstracao BOOLEAN NOT NULL DEFAULT FALSE,
    administrador BOOLEAN NOT NULL DEFAULT FALSE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_usuarios_email
ON usuarios (LOWER(email));

CREATE INDEX IF NOT EXISTS ix_usuarios_ativo
ON usuarios (ativo);

CREATE INDEX IF NOT EXISTS ix_usuarios_perfil
ON usuarios (perfil);
