// Listas para os filtros globais (unidade, produto, cliente).
// Nomes de clientes só para perfis que veem o módulo Vendas.
const express = require('express');
const db = require('../config/db');
const { podeVer } = require('../config/permissoes');
const { rota } = require('../utils/resposta');

const router = express.Router();

router.get('/', rota(async (req, res) => {
  const [unidades, produtos, clientes] = await Promise.all([
    db.consultarSomenteLeitura('SELECT id, nome FROM unidades ORDER BY nome', []),
    db.consultarSomenteLeitura('SELECT id, nome, categoria FROM produtos ORDER BY nome', []),
    podeVer(req.usuario.perfil, 'vendas') ? db.consultarSomenteLeitura('SELECT id, nome FROM clientes ORDER BY nome', []) : [],
  ]);
  res.json({ dados: { unidades, produtos, clientes } });
}));

module.exports = router;
