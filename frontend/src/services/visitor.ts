import { z } from 'zod';
import { chatSchema, guidanceSchema } from './wire.ts';
import type { BeanQuestion, ChatRequest, Answer, AskInput, Receipt, Report, ReportInput } from './precinct';

const analysis = z.object({
  reply: z.string().trim().min(1),
  flagged: z.boolean(),
  offers: z.array(z.object({
    kind: z.enum(['good', 'bad']), habit: z.string().max(40), quote: z.string().max(160),
  })).max(4).optional(),
  follow_up: z.string().nullish(),
});

// The private invitation is read from the fragment and exchanged for an HttpOnly session.
// Never send it as a query parameter or put the provider key in browser storage.
export async function openJudge(pass: string, transport = fetch, signal?: AbortSignal) {
  const response = await transport('/api/analyze', {
    method: 'POST', credentials: 'same-origin', redirect: 'error',
    signal,
    headers: { 'X-Judge': 'open', 'X-Judge-Pass': pass },
  });
  return response.ok && (await response.json()).ready === true;
}

type Budget = (left: number) => void;
async function send(key: string | null, body: object, transport: typeof fetch, signal?: AbortSignal, budget?: Budget) {
  const judge = key === 'judge';
  const controller = new AbortController();
  const stop = () => controller.abort();
  if (signal?.aborted) stop();
  signal?.addEventListener('abort', stop);
  const timer = setTimeout(stop, 60000);
  try {
    const response = await transport(key === null ? '/api/preview-reply' : '/api/analyze', {
      method: 'POST', redirect: 'error', credentials: 'same-origin',
      headers: {
        ...(judge ? { 'X-Judge': 'ask' } : key === null
          ? { 'X-Habit-Preview': '1' } : { Authorization: 'Bearer ' + key }),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body), signal: controller.signal,
    });
    if (response.status === 413)
      throw new VisitorError('Shorten your note to 1,500 characters or remove a reference.');
    if (judge && response.status === 429) {
      const code = (await response.json().catch(() => ({}))).detail;
      if (code === 'busy') throw new VisitorError('Bean is still handling the last request.');
      if (code === 'slow') throw new VisitorError('Radio traffic is heavy. Try again in a minute.');
      budget?.(0);
      throw new VisitorError('Live preview limit reached. Switch to demo in Demo & AI.');
    }
    if (response.status === 401 || response.status === 403)
      throw new VisitorError(judge ? 'Judge access expired. Reopen the invitation or switch to demo.' :
        'Key rejected. Open Demo & AI to disconnect and try another key.');
    if (response.status === 429) throw new VisitorError('xKiro limit reached. Try again later.');
    if (!response.ok) throw new VisitorError('Bean could not finish that reply. Try again or switch to demo.');
    const left = response.headers.get('X-Judge-Remaining');
    if (judge && left !== null) budget?.(Number(left));
    return await response.json();
  } catch (error) {
    if (error instanceof VisitorError) throw error;
    throw new VisitorError('Bean is offline. Retry or switch to demo.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

export async function visitorGuide(key: string, input: BeanQuestion, signal: AbortSignal, budget?: Budget) {
  const data = await send(key, { ...input, history: input.history?.slice(-6), choice_limit: 4 }, fetch, signal, budget);
  const result = guidanceSchema.safeParse(data);
  if (!result.success) throw new VisitorError('Bean missed that. Please try again.');
  return result.data;
}

export async function visitorChat(key: string, input: ChatRequest, signal: AbortSignal, budget?: Budget, transport: typeof fetch = fetch) {
  const result = chatSchema.safeParse(await send(key, input, transport, signal, budget));
  if (!result.success) throw new VisitorError('Bean missed that. Please try again.');
  return result.data;
}

async function analyze(key: string | null, body: object, transport: typeof fetch, budget?: Budget) {
  const result = analysis.safeParse(await send(key, body, transport, undefined, budget));
  if (!result.success) throw new VisitorError('Bean missed that. Please try again.');
  const { reply, flagged, follow_up, offers } = result.data;
  return { reply, flagged, followUp: follow_up ?? undefined, offers: flagged ? [] : offers };
}

export async function visitorReport(
  key: string | null,
  { text, mood }: ReportInput,
  previous: Report[],
  transport: typeof fetch = fetch,
  budget?: Budget,
): Promise<Receipt> {
  const { reply, flagged, followUp, offers } = await analyze(key, { text, mood }, transport, budget);
  const id = 'visitor-' + Date.now();
  return {
    response: {
      id,
      reply,
      flagged,
      type: 'reply_only',
      offers,
      habits: [],
      updates: [],
      leads: [],
      missionsDone: [],
      counted: true,
      followUp,
    },
    reports: [
      { id, text, mood, reply, flagged, visitor: true, createdAt: new Date().toISOString() },
      ...previous,
    ],
  };
}

/** The attached reference stays out: the demo's cases are samples, not this visitor's. */
export function visitorAsk(
  key: string | null,
  { intent, text, mood, followUpTo }: AskInput,
  transport: typeof fetch = fetch,
): Promise<Answer> {
  const body = { intent: intent.toLowerCase(), text, mood, follow_up_to: followUpTo };
  return analyze(key, body, transport);
}

export class VisitorError extends Error {}
