// Camada de orquestração desacoplada do provedor de LLM ([PREMISSA]: escolha do grupo).
// Trocar de provedor = mudar IA_PROVEDOR no .env. Nenhuma outra parte do código muda.
const env = require('../../config/env');

async function postJson(url, headers, corpo) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(corpo),
    signal: AbortSignal.timeout(env.IA_TIMEOUT_MS),
  });
  if (!r.ok) throw new Error(`Provedor de IA respondeu ${r.status}`);
  return r.json();
}

/**
 * Chama o modelo com um prompt de sistema e uma mensagem do usuário.
 * Retorna { texto, tokensEntrada, tokensSaida }.
 */
async function chamarModelo({ sistema, usuario, maxTokens = 600 }) {
  if (!env.IA_CHAVE_API || !env.IA_MODELO) throw new Error('IA_CHAVE_API e IA_MODELO precisam estar configurados.');

  if (env.IA_PROVEDOR === 'anthropic') {
    const base = env.IA_URL_BASE || 'https://api.anthropic.com';
    const d = await postJson(`${base}/v1/messages`, { 'x-api-key': env.IA_CHAVE_API, 'anthropic-version': '2023-06-01' }, {
      model: env.IA_MODELO, max_tokens: maxTokens, temperature: 0, system: sistema,
      messages: [{ role: 'user', content: usuario }],
    });
    return {
      texto: (d.content || []).filter((c) => c.type === 'text').map((c) => c.text).join(''),
      tokensEntrada: d.usage?.input_tokens ?? null,
      tokensSaida: d.usage?.output_tokens ?? null,
    };
  }

  if (env.IA_PROVEDOR === 'openai') {
    const base = env.IA_URL_BASE || 'https://api.openai.com';
    const d = await postJson(`${base}/v1/chat/completions`, { authorization: `Bearer ${env.IA_CHAVE_API}` }, {
      model: env.IA_MODELO, max_tokens: maxTokens, temperature: 0,
      messages: [{ role: 'system', content: sistema }, { role: 'user', content: usuario }],
    });
    return {
      texto: d.choices?.[0]?.message?.content ?? '',
      tokensEntrada: d.usage?.prompt_tokens ?? null,
      tokensSaida: d.usage?.completion_tokens ?? null,
    };
  }

  throw new Error(`IA_PROVEDOR desconhecido: ${env.IA_PROVEDOR}`);
}

const usaModelo = () => env.IA_PROVEDOR !== 'regras';

module.exports = { chamarModelo, usaModelo };
