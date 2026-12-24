import { z } from 'zod';
import type { Answer, AskInput, Receipt, Report, ReportInput } from './precinct';

const analysis = z.object({
  reply: z.string().trim().min(1),
  flagged: z.boolean(),
  follow_up: z.string().nullish(),
});

async function analyze(key: string | null, body: object, transport: typeof fetch): Promise<Answer> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 65000);
  try {
    const response = await transport(key === null ? '/api/preview-reply' : '/api/analyze', {
      method: 'POST',
      redirect: 'error',
      credentials: 'omit',
      headers: {
        ...(key === null ? { 'X-Habit-Preview': '1' } : { Authorization: 'Bearer ' + key }),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (response.status === 401 || response.status === 403)
      throw new VisitorError(
        'Key rejected. Open Demo & AI in the menu to disconnect and try another key.',
      );
    if (response.status === 429)
      throw new VisitorError('xKiro limit reached. Your draft is still here. Try again later.');
    if (!response.ok) throw new Error();
    const { reply, flagged, follow_up } = analysis.parse(await response.json());
    return { reply, flagged, followUp: follow_up ?? undefined };
  } catch (error) {
    if (error instanceof VisitorError) throw error;
    throw new VisitorError('No reply from xKiro. Your draft is still here.');
  } finally {
    clearTimeout(timer);
  }
}

export async function visitorReport(
  key: string | null,
  { text, mood }: ReportInput,
  previous: Report[],
  transport: typeof fetch = fetch,
): Promise<Receipt> {
  const { reply, flagged, followUp } = await analyze(key, { text, mood }, transport);
  const id = 'visitor-' + Date.now();
  return {
    response: {
      id,
      reply,
      flagged,
      type: 'reply_only',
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
