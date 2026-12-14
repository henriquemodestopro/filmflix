import 'server-only';
import { serverEnv } from '@/lib/env.server';
import { logger } from '@/lib/logger';

/**
 * Cliente mínimo de LLM gratuito para gerar JSON (rascunhos de artigos no admin).
 * Ordem: Groq (rápido, cabe no tempo de função da hospedagem) → Gemini (reserva).
 * Sem SDK: fetch direto. As chaves ficam só no servidor e nunca são registradas em log.
 */
export interface LlmPrompt {
  system: string;
  user: string;
  /** Tempo máximo por chamada. */
  timeoutMs?: number;
}

export interface LlmResult {
  model: string;
  json: unknown;
}

export type LlmClient = (p: LlmPrompt) => Promise<LlmResult>;

export function isAiConfigured(): boolean {
  return Boolean(serverEnv.groqKey || serverEnv.geminiKey);
}

/** Extrai JSON de respostas que às vezes vêm com cercas ``` ou texto ao redor. */
export function parseJsonLoose(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(t);
  } catch {
    const a = t.indexOf('{');
    const b = t.lastIndexOf('}');
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw new Error('A IA não devolveu um JSON válido.');
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Groq com uma nova tentativa quando o limite por minuto do plano gratuito (8.000 tokens)
 * pede para esperar poucos segundos — melhor esperar do que cair na reserva, mais lenta.
 */
async function callGroq(p: LlmPrompt): Promise<LlmResult> {
  const started = Date.now();
  try {
    return await callGroqOnce(p);
  } catch (e) {
    const wait = (e as { retryAfterMs?: number }).retryAfterMs;
    const left = (p.timeoutMs ?? 25_000) - (Date.now() - started);
    if (wait == null || wait > 30_000 || wait + 10_000 > left) throw e;
    await sleep(wait + 500);
    return callGroqOnce({ ...p, timeoutMs: left - wait });
  }
}

/** Espaço de resposta que ainda cabe no limite de 8.000 tokens por pedido do plano gratuito. */
export function groqMaxTokens(p: Pick<LlmPrompt, 'system' | 'user'>): number {
  const input = Math.ceil((p.system.length + p.user.length) / 3);
  return Math.max(1000, Math.min(6000, 7600 - input));
}

async function callGroqOnce(p: LlmPrompt): Promise<LlmResult> {
  const model = serverEnv.groqModel;
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${serverEnv.groqKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: p.system },
        { role: 'user', content: p.user },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.7,
      // Plano gratuito: entrada + max_completion_tokens precisam caber em 8.000 tokens/min, senão a Groq
      // recusa com 413 (pedido grande demais). Estimativa conservadora: ~3 caracteres por token.
      max_completion_tokens: groqMaxTokens(p),
      // Modelos de raciocínio (gpt-oss): raciocínio curto = resposta bem mais rápida, sobra tempo para o texto.
      ...(model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
    }),
    signal: AbortSignal.timeout(p.timeoutMs ?? 25_000),
  });
  if (!res.ok) {
    const err = new Error(`Groq ${res.status}`) as Error & { retryAfterMs?: number };
    if (res.status === 429) {
      const ra = Number(res.headers.get('retry-after'));
      err.retryAfterMs = Number.isFinite(ra) && ra > 0 ? ra * 1000 : 15_000;
    }
    throw err;
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return { model: `groq/${model}`, json: parseJsonLoose(data.choices?.[0]?.message?.content ?? '') };
}

async function callGemini(model: string, p: LlmPrompt): Promise<LlmResult> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': serverEnv.geminiKey ?? '', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: p.system }] },
      contents: [{ role: 'user', parts: [{ text: p.user }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.7 },
    }),
    signal: AbortSignal.timeout(p.timeoutMs ?? 25_000),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = (data.candidates?.[0]?.content?.parts ?? []).map((x) => x.text ?? '').join('');
  return { model: `gemini/${model}`, json: parseJsonLoose(text) };
}

/** Tenta cada provedor configurado, em ordem, até um responder. */
export const generateJson: LlmClient = async (p) => {
  const attempts: (() => Promise<LlmResult>)[] = [];
  if (serverEnv.groqKey) attempts.push(() => callGroq(p));
  if (serverEnv.geminiKey) for (const m of serverEnv.geminiModels) attempts.push(() => callGemini(m, p));
  if (!attempts.length) throw new Error('IA não configurada: defina GROQ_API_KEY ou GEMINI_API_KEY.');
  let last: unknown;
  for (const run of attempts) {
    try {
      return await run();
    } catch (e) {
      last = e;
      logger.warn('ai.provider_failed', { error: e instanceof Error ? e.message : 'unknown' });
    }
  }
  throw new Error(`Nenhuma IA respondeu (${last instanceof Error ? last.message : 'erro'}). Tente de novo em instantes.`);
};
