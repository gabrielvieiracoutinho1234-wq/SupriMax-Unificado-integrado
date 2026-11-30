
const fs = require('node:fs');
const path = require('node:path');
const db = require('./db');

async function inicializarBanco() {
  const caminho = path.join(__dirname, '../../db/schema.sql');
  const schema = fs.readFileSync(caminho, 'utf8');

  await db.consultar(schema);

  console.log('Estrutura do banco verificada com sucesso.');
}

module.exports = inicializarBanco;
