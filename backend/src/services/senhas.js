
const crypto = require('node:crypto');
const { promisify } = require('node:util');

const scrypt = promisify(crypto.scrypt);

async function gerarHash(senha) {
  if (typeof senha !== 'string' || senha.length < 10) {
    throw new Error('A senha deve ter pelo menos 10 caracteres.');
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const chave = await scrypt(senha, salt, 64);

  return `${salt}:${chave.toString('hex')}`;
}

async function verificarSenha(senha, hashArmazenado) {
  if (typeof senha !== 'string' || typeof hashArmazenado !== 'string') {
    return false;
  }

  const partes = hashArmazenado.split(':');

  if (partes.length !== 2) return false;

  const [salt, hashHex] = partes;

  if (!/^[a-f0-9]{32}$/i.test(salt) ||
      !/^[a-f0-9]{128}$/i.test(hashHex)) {
    return false;
  }

  const hashOriginal = Buffer.from(hashHex, 'hex');
  const hashTentativa = await scrypt(senha, salt, 64);

  return crypto.timingSafeEqual(hashOriginal, hashTentativa);
}

module.exports = { gerarHash, verificarSenha };
