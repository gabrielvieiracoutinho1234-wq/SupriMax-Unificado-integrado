// Execução dos relatórios agendados (RF-R02).
// [PREMISSA] O envio por e-mail depende do servidor SMTP da organização.
// Aqui o arquivo é gerado na pasta ./saida e o histórico registra "gerado".
// Para enviar de fato, implemente enviarEmail() com o serviço escolhido.
const fs = require('fs/promises');
const path = require('path');
const db = require('../config/db');
const logger = require('../config/logger');
const { exportar } = require('./relatorios');
const { registrarRelatorio } = require('./auditoria');
const D = require('../utils/datas');

const INTERVALO_MS = 60 * 60 * 1000; // verifica a cada hora
const PASTA = path.join(__dirname, '..', '..', 'saida');

/** Período coberto por cada frequência, terminando ontem. */
function periodoDaFrequencia(freq, hoje = D.hojeISO()) {
  const ontem = D.somarDias(hoje, -1);
  if (freq === 'diaria') return { inicio: ontem, fim: ontem };
  if (freq === 'semanal') return { inicio: D.somarDias(ontem, -6), fim: ontem };
  const ini = D.somarMeses(D.inicioDoMes(hoje), -1);
  return { inicio: ini, fim: D.fimDoMes(ini) };
}

async function enviarEmail(destinatarios, arquivo) {
  logger.info({ destinatarios, arquivo }, 'Envio por e-mail não configurado: arquivo apenas gerado');
  return false;
}

async function executarPendentes() {
  const pendentes = await db.consultar(
    `SELECT id, usuario, perfil, visao, formato, frequencia, destinatarios, filtros FROM relatorios_agendados
      WHERE ativo AND (ultima_execucao IS NULL OR ultima_execucao <
        now() - CASE frequencia WHEN 'diaria' THEN interval '1 day' WHEN 'semanal' THEN interval '7 days' ELSE interval '1 month' END)`, []);
  for (const a of pendentes) {
    const filtros = { ...a.filtros, ...periodoDaFrequencia(a.frequencia) };
    let status = 'falhou';
    try {
      const arq = await exportar({ visao: a.visao, formato: a.formato, filtros, usuario: a.usuario, perfil: a.perfil });
      await fs.mkdir(PASTA, { recursive: true });
      const caminho = path.join(PASTA, arq.nomeArquivo);
      await fs.writeFile(caminho, arq.buffer);
      status = (await enviarEmail(a.destinatarios, caminho)) ? 'enviado' : 'gerado';
    } catch (e) {
      logger.error({ err: e, agendamento: a.id }, 'Falha ao executar relatório agendado');
    }
    await registrarRelatorio({ usuario: a.usuario, visao: a.visao, formato: a.formato, parametros: { agendamento: a.id, ...filtros }, origem: 'agendado', status });
    await db.consultar('UPDATE relatorios_agendados SET ultima_execucao = now() WHERE id = $1::int', [a.id]);
  }
  return pendentes.length;
}

function iniciar() {
  const ciclo = () => executarPendentes().catch((e) => logger.error({ err: e }, 'Agendador falhou'));
  setTimeout(ciclo, 10_000);
  return setInterval(ciclo, INTERVALO_MS);
}

module.exports = { iniciar, executarPendentes, periodoDaFrequencia };
