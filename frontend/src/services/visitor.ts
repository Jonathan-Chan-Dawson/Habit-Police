import { z } from 'zod';
import type { Receipt, Report, ReportInput } from './precinct';

const analysis = z.object({ reply: z.string().trim().min(1), flagged: z.boolean() });

export async function visitorReport(
  key: string | null,
  { text, mood }: ReportInput,
  previous: Report[],
  transport: typeof fetch = fetch,
): Promise<Receipt> {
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
      body: JSON.stringify({ text, mood }),
      signal: controller.signal,
    });
    if (response.status === 401 || response.status === 403)
      throw new VisitorError(
        'Key rejected. Open Demo & AI in the menu to disconnect and try another key.',
      );
    if (response.status === 429) throw new VisitorError('xKiro limit reached. Try again later.');
    if (!response.ok) throw new Error();
    const { reply, flagged } = analysis.parse(await response.json());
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
      },
      reports: [
        { id, text, mood, reply, flagged, visitor: true, createdAt: new Date().toISOString() },
        ...previous,
      ],
    };
  } catch (error) {
    if (error instanceof VisitorError) throw error;
    throw new VisitorError('No reply from xKiro. Your draft is still here.');
  } finally {
    clearTimeout(timer);
  }
}

export class VisitorError extends Error {}
