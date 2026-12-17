import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import { z } from 'zod';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { installShutdown } from './shutdown.js';
import { readProviderConfig, createResearchModel } from './provider.js';
import { readAllowedOrigins, originGuard } from './origins.js';
import { createAiLimiter, readAiRequestLimit } from './rate-limit.js';
import { publicProviderFailure } from './provider-error.js';
import { createProviderGate, readAiConcurrency } from './provider-gate.js';
import { privateAiResponse, requireAiJson } from './http-boundary.js';
import { researchTokenUsage } from './token-usage.js';
import { citationInstruction, contextPassages, verifyContextCitations } from './context-citations.js';

// Invalid explicit configuration fails at startup; never silently switch providers.
const provider = readProviderConfig(process.env);
const allowedOrigins = readAllowedOrigins(process.env);
const providerGate = createProviderGate(readAiConcurrency(process.env));

export const app = express();
app.disable('x-powered-by');
app.disable('etag');
app.use(privateAiResponse);
app.use(originGuard(allowedOrigins));
app.use(cors({ origin: allowedOrigins, methods: ['GET', 'HEAD', 'POST'], allowedHeaders: ['Content-Type'] }));
// Keep proxy trust disabled: untrusted forwarding headers must not select quota keys.
app.set('trust proxy', false);
app.use('/ai', createAiLimiter(readAiRequestLimit(process.env)));
app.use(requireAiJson);
app.use(express.json({ limit: '256kb' }));
const port = Number(process.env.PORT || 4000);

export const ChatRequest = z.object({
  question: z.string().trim().min(3, 'Question must contain at least 3 characters.').max(500, 'Question is too long.'),
  context: z.string().trim().max(12000, 'Context is too large.').optional(),
  citationMode: z.literal('quotes').optional()
}).strict('Unexpected request fields are not supported.');

export const SummariseRequest = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(200, 'Title is too long.')
}).strict('Unexpected request fields are not supported.');

const demoAnswer = (question: string) => `This is a demo response for “${question}”, not an evidence-grounded answer. No sources have been retrieved. Configure an LLM provider and supply source context to enable AI research.`;

app.get('/health', (_req, res) => res.json({
  status: 'ok',
  service: 'signaldesk-node-ai',
  mode: provider.provider
}));

app.post('/ai/chat', async (req, res) => {
  const parsed = ChatRequest.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { question, context, citationMode } = parsed.data;
  if (provider.provider === 'demo') {
    return res.json({ answer: demoAnswer(question), citations: [], grounded: false, mode: 'demo' });
  }

  // Do not spend tokens or generate unsupported claims when evidence is absent.
  if (!context) {
    return res.json({
      answer: 'I cannot answer from evidence yet. Supply source context with your question.',
      citations: [],
      grounded: false,
      mode: provider.provider,
      status: 'insufficient_evidence'
    });
  }

  // Only actual model work occupies slots; demo, validation and missing evidence do not.
  const release = providerGate.tryAcquire();
  if (!release) {
    return res.set('Retry-After', '3').status(503).json({
      error: 'The AI service is busy. Please wait before trying again.', code: 'AI_BUSY'
    });
  }
  try {
    const model = createResearchModel(provider);
    const passages = citationMode === 'quotes' ? contextPassages(context) : [];
    const response = await model.invoke([
      new SystemMessage(citationMode === 'quotes' ? citationInstruction : 'You are SignalDesk, a precise research assistant. Answer only from the supplied context. If evidence is missing, say so. Keep the answer concise.'),
      new HumanMessage(citationMode === 'quotes' ? JSON.stringify({ question, passages }) : `Question: ${question}\nContext:\n${context}`)
    ]);
    const answer = typeof response.content === 'string'
      ? response.content.trim()
      : response.content
        .flatMap(part => part.type === 'text' && 'text' in part && typeof part.text === 'string' ? [part.text] : [])
        .join('\n')
        .trim();
    if (!answer) throw new Error('Provider returned no text');
    const tokenUsage = researchTokenUsage(response, provider.provider);
    const result = citationMode === 'quotes' ? verifyContextCitations(answer, passages) : { answer, citations: [] };

    // Supplying context does not prove that every generated claim is supported.
    // Keep grounding unverified until citation/claim checks are implemented.
    return res.json({
      ...result, grounded: false, groundingStatus: 'unverified',
      contextProvided: true, mode: provider.provider,
      ...(tokenUsage ? { tokenUsage } : {})
    });
  } catch (error) {
    const failure = publicProviderFailure(error);
    return res.status(failure.status).json(failure.body);
  } finally {
    // Do not release on browser disconnect: upstream work may still consume quota.
    release();
  }
});

app.post('/ai/summarise', (req, res) => {
  const parsed = SummariseRequest.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { title } = parsed.data;
  return res.json({
    title,
    summary: `Demo preview for “${title}”. No source content was supplied or summarised.`,
    keyPoints: ['This endpoint accepts a title only.', 'Content fetching, summarisation and indexing are not implemented.'],
    mode: 'demo',
    contentSummarised: false,
    citations: []
  });
});

// Handle unsupported methods after routes so normal responses and CORS preflight
// keep their existing behaviour. HEAD is automatically supported by GET routes.
const allowedMethods = new Map([
  ['/health', 'GET, HEAD'],
  ['/ai/chat', 'POST'],
  ['/ai/summarise', 'POST']
]);
app.use((req, res) => {
  // Match Express's default case-insensitive and optional trailing-slash routes.
  const path = req.path.replace(/\/$/, '').toLowerCase();
  const allowed = allowedMethods.get(path);
  if (allowed) {
    return res.set('Allow', allowed).status(405).json({
      error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED'
    });
  }
  return res.status(404).json({ error: 'Route not found', code: 'NOT_FOUND' });
});

// Keep parser errors machine-readable; never expose stack traces or request bodies.
const handleRequestError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON request body', code: 'INVALID_JSON' });
    return;
  }
  if (error?.type === 'entity.too.large') {
    res.status(413).json({ error: 'Request body exceeds the 256kb limit', code: 'PAYLOAD_TOO_LARGE' });
    return;
  }
  if (error?.status === 415) {
    res.status(415).json({ error: 'Unsupported request encoding', code: 'UNSUPPORTED_ENCODING' });
    return;
  }
  res.status(500).json({ error: 'Internal server error', code: 'INTERNAL_ERROR' });
};
app.use(handleRequestError);

if (process.env.NODE_ENV !== 'test') {
  const server = app.listen(port, () => console.log(`SignalDesk AI listening on ${port}`));
  installShutdown(server);
}







