import { AIMessage, type BaseMessage } from '@langchain/core/messages';
import { RunnableLambda } from '@langchain/core/runnables';
import { z } from 'zod';
import { ProviderFailure, failureKindForStatus } from './provider-error.js';
import { readBoundedJson } from './bounded-json.js';
import { geminiTokenUsage } from './token-usage.js';

const completion = z.object({
  usageMetadata: z.unknown().optional(),
  promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
  candidates: z.array(z.object({
    finishReason: z.literal('STOP'),
    content: z.object({
      parts: z.array(z.object({ text: z.string().optional(), thought: z.boolean().optional() }))
    })
  })).min(1).max(1)
});

/** Text-only native Gemini transport, composed through the existing LangChain runtime. */
export function createGeminiResearchModel(config: { apiKey: string; model: string }) {
  return RunnableLambda.from<BaseMessage[], AIMessage>(async (messages, options) => {
    const system: { text: string }[] = [];
    const contents: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
    for (const message of messages) {
      if (typeof message.content !== 'string') throw new Error('Gemini accepts text messages only.');
      const type = message.getType();
      if (type === 'system') system.push({ text: message.content });
      else if (type === 'human' || type === 'ai') {
        contents.push({ role: type === 'human' ? 'user' : 'model', parts: [{ text: message.content }] });
      } else throw new Error('Unsupported Gemini message type.');
    }
    if (!contents.length) throw new Error('Gemini requires a conversation message.');

    // Fixed host, no key in URL, and no redirects that could forward credentials.
    const signal = options?.signal
      ? AbortSignal.any([AbortSignal.timeout(15000), options.signal])
      : AbortSignal.timeout(15000);
    signal.throwIfAborted();
    let response: Response;
    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`,
        {
          method: 'POST', redirect: 'error', signal,
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.apiKey },
          body: JSON.stringify({
            contents,
            ...(system.length ? { systemInstruction: { parts: system } } : {}),
            generationConfig: { temperature: 0.1, maxOutputTokens: 1024, candidateCount: 1 }
          })
        }
      );
    } catch {
      // Never reflect request headers, private passages or upstream exception text.
      throw new ProviderFailure(signal.aborted ? 'timeout' : 'unavailable', 'Gemini request failed or timed out.');
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new ProviderFailure(failureKindForStatus(response.status), `Gemini request failed (HTTP ${response.status}).`);
    }
    let data: unknown;
    try { data = await readBoundedJson(response, signal); }
    catch { throw new ProviderFailure(signal.aborted ? 'timeout' : 'output', 'Gemini returned an invalid response.'); }
    const parsed = completion.safeParse(data);
    if (!parsed.success || parsed.data.promptFeedback?.blockReason) {
      throw new ProviderFailure('output', 'Gemini returned no complete usable answer.');
    }
    const text = parsed.data.candidates[0].content.parts
      .filter(part => part.thought !== true)
      .flatMap(part => typeof part.text === 'string' ? [part.text] : [])
      .join('').trim();
    if (!text) throw new ProviderFailure('output', 'Gemini returned no complete usable answer.');
    const usage = geminiTokenUsage(parsed.data.usageMetadata);
    // Keep native counts separate: Gemini totals can include thought/tool tokens,
    // so candidatesTokenCount is not necessarily totalTokenCount - promptTokenCount.
    return new AIMessage({
      content: text, response_metadata: usage ? { signaldeskTokenUsage: usage } : {}
    });
  });
}



