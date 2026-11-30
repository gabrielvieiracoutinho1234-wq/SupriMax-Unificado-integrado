// RF-IA06: alertas com motivo, indicador, período e severidade.
const express = require('express');
const { rota } = require('../utils/resposta');
const alertas = require('../services/alertas');

const router = express.Router();

router.get('/', rota(async (req, res) => {
  res.json({ dados: await alertas.listar(req.usuario.perfil) });
}));

module.exports = router;
