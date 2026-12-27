import { readTokenUsage } from './token-usage.mjs';
import { readContextCitations } from './context-citations.mjs';
import { readJsonWithin } from './bounded-json-response.mjs';

// Render only local, reviewed guidance; never display an upstream error string.
const providerGuidance = {
  AI_BUSY: [503, 'The AI service is handling other requests. Wait a few seconds before trying again.'],
  AI_PROVIDER_ACCESS_DENIED: [502, 'The AI provider denied access. Ask the app administrator to check its credentials and permissions.'],
  AI_PROVIDER_REQUEST_REJECTED: [502, 'The AI provider rejected the request. Ask the app administrator to check its model settings.'],
  AI_PROVIDER_QUOTA_EXHAUSTED: [503, 'The AI provider allowance has been reached or is unavailable. Wait for quota to reset; no paid upgrade is required to keep using other workspace features.'],
  AI_PROVIDER_TIMEOUT: [504, 'The AI provider timed out. Please try again later.'],
  AI_PROVIDER_OUTPUT_UNUSABLE: [502, 'The AI returned no usable complete answer. Try a shorter question or clearer source context.']
};

/** Shared request boundary: never turn transport failures into AI answers. */
export async function requestResearch(question, baseUrl, fetcher = fetch, context = '', signal, citationMode = false) {
  if (typeof question !== 'string' || question.length > 500) throw new Error('Enter a question between 3 and 500 characters.');
  if (typeof citationMode !== 'boolean') throw new Error('Choose a valid quoted-excerpt option.');
  const trimmed = question.trim();
  if (trimmed.length < 3 || trimmed.length > 500) {
    throw new Error('Enter a question between 3 and 500 characters.');
  }
  if (typeof context !== 'string' || context.length > 12000) {
    throw new Error('Source context must be text up to 12,000 characters.');
  }
  const cleanContext = context.trim();
  const deadline = AbortSignal.timeout(20000);
  const requestSignal = signal ? AbortSignal.any([deadline, signal]) : deadline;
  const checkInterruption = error => {
    if (signal?.aborted) throw new Error('Research cancelled. The provider may still finish processing.');
    if (deadline.aborted || error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new Error('Research timed out. Please try again.');
    }
  };
  checkInterruption();
  let response;
  try {
    response = await fetcher(`${baseUrl.replace(/\/$/, '')}/ai/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question: trimmed, ...(cleanContext ? { context: cleanContext } : {}), ...(citationMode ? { citationMode: 'quotes' } : {}) }),
      signal: requestSignal
    });
  } catch (error) {
    checkInterruption(error);
    throw new Error('Cannot reach the AI service. Check that it is running and try again.');
  }
  if (response.status !== 200) {
    let failure;
    try { failure = await readJsonWithin(response,requestSignal,4096); } catch (error) { checkInterruption(error); }
    checkInterruption();
    const guidance = failure && typeof failure.code === 'string'
      && Object.hasOwn(providerGuidance, failure.code) ? providerGuidance[failure.code] : undefined;
    if (guidance && guidance[0] === response.status) throw new Error(guidance[1]);
    throw new Error(response.status === 429
      ? 'Too many requests. Please wait a moment and try again.'
      : 'The AI service could not complete this request. Please try again.');
  }
  let data;
  try { data = await readJsonWithin(response,requestSignal,64*1024); } catch (error) {
    checkInterruption(error);
    throw new Error('The AI service returned an unreadable response. Please try again.');
  }
  checkInterruption();
  if (!data || typeof data.answer !== 'string' || !data.answer.trim()) {
    throw new Error('The AI service returned no answer. Please try again.');
  }
  if (Array.isArray(data) || data.answer.length > 16000 || !['demo','openai','gemini'].includes(data.mode)
    || (data.status !== undefined && data.status !== 'insufficient_evidence')
    || (data.contextProvided !== undefined && typeof data.contextProvided !== 'boolean')) {
    throw new Error('The AI service returned an invalid response. Please try again.');
  }
  let citations;
  if (citationMode && ['openai', 'gemini'].includes(data.mode) && data.status !== 'insufficient_evidence') {
    citations = data.citationVerification === 'verbatim_only' && data.contextProvided === true
      ? readContextCitations(data.citations, cleanContext) : null;
    if (!citations?.length) throw new Error('The AI service returned invalid context citations. Try again or turn off quoted excerpts.');
  }
  const label = data.mode === 'demo' ? 'Demo response — not evidence-backed'
    : citationMode && data.status === 'insufficient_evidence' ? 'Insufficient evidence — no cited answer from this context'
    : data.status === 'insufficient_evidence' ? 'Insufficient evidence — source context is needed'
    : citations?.length ? 'AI response — quotes matched; claim support unverified'
    : 'AI response — evidence has not been verified';
  // A provider can consume/report tokens even when its cited answer abstains.
  const tokenUsage = ['openai', 'gemini'].includes(data.mode) && data.contextProvided === true
    ? readTokenUsage(data.tokenUsage) : null;
  return { answer: data.answer.trim(), label, ...(tokenUsage ? { tokenUsage } : {}), ...(citations?.length ? { citations } : {}) };
}





