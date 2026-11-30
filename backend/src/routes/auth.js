
const express = require('express');
const crypto = require('node:crypto');

const env = require('../config/env');
const db = require('../config/db');

const {
  autenticar,
  emitirTokenDev,
  emitirTokenApp,
} = require('../middleware/auth');

const {
  PERFIS,
  MATRIZ,
  permissoes,
} = require('../config/permissoes');

const {
  ErroApi,
  naoAutenticado,
  acessoNegado,
  requisicaoInvalida,
} = require('../utils/erros');

const {
  gerarHash,
  verificarSenha,
} = require('../services/senhas');

const router = express.Router();

function validarDados(nome, email, senha, perfil) {
  if (
    typeof nome !== 'string' ||
    nome.trim().length < 2 ||
    nome.trim().length > 120
  ) {
    throw requisicaoInvalida('Informe um nome válido.');
  }

  if (
    typeof email !== 'string' ||
    email.length > 180 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw requisicaoInvalida('Informe um e-mail válido.');
  }

  if (typeof senha !== 'string' || senha.length < 10) {
    throw requisicaoInvalida('A senha deve ter pelo menos 10 caracteres.');
  }

  if (!PERFIS.includes(perfil)) {
    throw requisicaoInvalida('Perfil inválido.');
  }
}

function compararToken(recebido, esperado) {
  if (typeof recebido !== 'string' || typeof esperado !== 'string') {
    return false;
  }

  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);

  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function exigirAdministrador(req, _res, next) {
  try {
    const usuarios = await db.consultar(
      `SELECT administrador
       FROM usuarios
       WHERE id = $1 AND ativo = TRUE`,
      [req.usuario.id]
    );

    if (!usuarios.length || !usuarios[0].administrador) {
      return next(acessoNegado('Somente administradores podem gerenciar usuários.'));
    }

    return next();
  } catch (erro) {
    return next(erro);
  }
}

// Configuração pública do login.
router.get('/config', (_req, res) => {
  res.json({
    modo: env.AUTH_MODO,
    perfis: env.AUTH_MODO === 'dev'
      ? PERFIS.map((p) => ({
          id: p,
          nome: MATRIZ[p].nome,
        }))
      : [],
  });
});

// Criação única do primeiro administrador.
router.post('/setup-admin', async (req, res, next) => {
  try {
    if (env.AUTH_MODO !== 'local') {
      return next(acessoNegado('Inicialização não disponível.'));
    }

    const token = req.headers['x-setup-token'];

    if (!compararToken(token, env.ADMIN_SETUP_TOKEN)) {
      return next(naoAutenticado('Chave de inicialização inválida.'));
    }

    const { nome, email, senha } = req.body || {};

    validarDados(nome, email, senha, 'diretor');

    const senhaHash = await gerarHash(senha);

    const usuario = await db.transacao(async (cliente) => {
      // Impede duas inicializações simultâneas.
      await cliente.query('SELECT pg_advisory_xact_lock(87439201)');

      const existentes = await cliente.query(
        'SELECT COUNT(*)::int AS total FROM usuarios'
      );

      if (existentes.rows[0].total > 0) {
        throw acessoNegado('O administrador inicial já foi criado.');
      }

      const resultado = await cliente.query(
        `INSERT INTO usuarios
          (nome, email, senha_hash, perfil, ativo, administrador)
         VALUES ($1, $2, $3, 'diretor', TRUE, TRUE)
         RETURNING id, nome, email, perfil`,
        [nome.trim(), email.trim().toLowerCase(), senhaHash]
      );

      return resultado.rows[0];
    });

    return res.status(201).json({
      mensagem: 'Administrador inicial criado com sucesso.',
      usuario,
    });
  } catch (erro) {
    if (erro.code === '23505') {
      return next(requisicaoInvalida('E-mail já cadastrado.'));
    }

    return next(erro);
  }
});

// Login com e-mail e senha.
router.post('/login', async (req, res, next) => {
  try {
    if (env.AUTH_MODO !== 'local') {
      return next(acessoNegado('Login local não está habilitado.'));
    }

    const { email, senha } = req.body || {};

    if (typeof email !== 'string' || typeof senha !== 'string') {
      return next(requisicaoInvalida('Informe e-mail e senha.'));
    }

    const usuarios = await db.consultar(
      `SELECT id, nome, email, senha_hash, perfil, ativo
       FROM usuarios
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [email.trim()]
    );

    if (
      !usuarios.length ||
      !usuarios[0].ativo ||
      !(await verificarSenha(senha, usuarios[0].senha_hash))
    ) {
      return next(naoAutenticado('E-mail ou senha incorretos.'));
    }

    const usuario = usuarios[0];

    const token = emitirTokenApp(usuario);

    return res.json({
      token,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil: usuario.perfil,
      },
    });
  } catch (erro) {
    return next(erro);
  }
});

// Login exclusivo de desenvolvimento.
if (env.AUTH_MODO === 'dev') {
  router.post('/dev-login', (req, res, next) => {
    try {
      const { usuario, perfil } = req.body || {};

      if (
        typeof usuario !== 'string' ||
        usuario.trim().length < 2 ||
        !PERFIS.includes(perfil)
      ) {
        return next(requisicaoInvalida('Informe usuário e perfil válido.'));
      }

      return res.json({
        token: emitirTokenDev(usuario.trim(), perfil),
      });
    } catch (erro) {
      return next(erro);
    }
  });
}

// Cadastro de novos usuários: somente administrador.
router.post(
  '/usuarios',
  autenticar,
  exigirAdministrador,
  async (req, res, next) => {
    try {
      if (env.AUTH_MODO !== 'local') {
        return next(acessoNegado());
      }

      const { nome, email, senha, perfil } = req.body || {};

      validarDados(nome, email, senha, perfil);

      const senhaHash = await gerarHash(senha);

      const resultado = await db.consultar(
        `INSERT INTO usuarios
          (nome, email, senha_hash, perfil, ativo, demonstracao, administrador)
         VALUES ($1, $2, $3, $4, TRUE, FALSE, FALSE)
         RETURNING id, nome, email, perfil, ativo, demonstracao`,
        [
          nome.trim(),
          email.trim().toLowerCase(),
          senhaHash,
          perfil,
        ]
      );

      return res.status(201).json({
        mensagem: 'Usuário cadastrado com sucesso.',
        usuario: resultado[0],
      });
    } catch (erro) {
      if (erro.code === '23505') {
        return next(requisicaoInvalida('Este e-mail já está cadastrado.'));
      }

      return next(erro);
    }
  }
);

// Dados do usuário autenticado.
router.get('/eu', autenticar, async (req, res, next) => {
  try {
    if (env.AUTH_MODO === 'local') {
      const usuarios = await db.consultar(
        `SELECT id, nome, email, perfil, administrador, ativo
         FROM usuarios
         WHERE id = $1 AND ativo = TRUE`,
        [req.usuario.id]
      );

      if (!usuarios.length) {
        return next(naoAutenticado());
      }

      const usuario = usuarios[0];

      return res.json({
        dados: {
          ...usuario,
          permissoes: permissoes(usuario.perfil),
        },
      });
    }

    return res.json({
      dados: {
        ...req.usuario,
        permissoes: permissoes(req.usuario.perfil),
      },
    });
  } catch (erro) {
    return next(erro);
  }
});

module.exports = router;
