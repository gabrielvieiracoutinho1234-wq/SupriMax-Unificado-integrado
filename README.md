# SupriMax Unificado

Projeto único que integra a Força de Vendas Mobile (Grupo 1) ao Painel Gerencial com IA (Grupo 3).

## O que foi integrado

- Um único banco PostgreSQL para vendas, estoque, metas e solicitações comerciais.
- Solicitações antes armazenadas em memória agora são persistidas em `solicitacoes` e `solicitacao_itens`.
- API Node/Express única: `POST`, listagem, detalhes e atualização de status em `/api/solicitacoes`.
- Novo módulo **Solicitações** no painel web, com funil, lista de pedidos e valores estimados.
- Radar inteligente: histórico diário, média móvel de 7 dias, comparação com a semana anterior, previsão de 7 dias e recomendações automáticas.
- O assistente de IA do painel foi preservado, com os mesmos controles de permissões e consultas seguras.
- Aplicativo Flet adaptado para consumir a API unificada, em vez do backend FastAPI temporário.

## Estrutura

```text
SupriMax-Unificado/
├── backend/        # API Express + PostgreSQL + IA
├── frontend/       # Painel React/Vite
├── mobile/         # Cliente Flet que usa a API do backend
└── requirements.txt
```

## Execução local

Pré-requisitos: Node.js 20+, PostgreSQL 14+ e, opcionalmente, Python 3.11+ para o aplicativo mobile.

```powershell
# Banco
createdb painel
psql -d painel -f backend/db/schema.sql
psql -d painel -f backend/db/seed.sql

# Backend (terminal 1)
cd backend
Copy-Item .env.example .env
# Ajuste DATABASE_URL no .env, se necessário
npm install
npm start

# Painel web (terminal 2)
cd frontend
npm install
npm run dev
```

Abra `http://localhost:5173`, faça login em modo de desenvolvimento como **Diretor**, **Gerente de vendas** ou **Analista** e acesse **Solicitações**.

## Aplicativo mobile

Com o backend em execução:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m mobile.app
```

O app mobile autentica no modo de desenvolvimento como `gerente_vendas` e consome `http://127.0.0.1:3001/api`. Para outro host, defina `SUPRIMAX_API_URL`.

Para cadastrar uma solicitação pelo aplicativo, informe exatamente um cliente e produto existentes no banco de demonstração. A nova solicitação aparecerá imediatamente no painel web e no radar analítico.

Na tela inicial do aplicativo, **Abrir painel gerencial** abre o painel no navegador. O login do painel é separado do login demonstrativo do aplicativo. Em um celular físico, configure `SUPRIMAX_API_URL` e `SUPRIMAX_PAINEL_URL` com endereços acessíveis na rede; `127.0.0.1` no celular aponta para o próprio celular. A tela **Solicitações** no painel também permite criar pedidos diretamente, usando os clientes e produtos do mesmo banco.

## Observações de produção

- `AUTH_MODO=dev` serve somente para demonstração. Em produção, configure OIDC.
- O provedor de IA permanece opcional. Sem chave, `IA_PROVEDOR=regras` responde às perguntas suportadas sem custo.
- A previsão de solicitações usa média móvel de 7 dias, explicitamente identificada no painel; é uma estimativa, não um dado observado.
