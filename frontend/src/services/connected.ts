import { ApiError, createApi, NetworkError, type Options } from './api.ts';
import { characterSchema, inputSchema, mapMember, mapReport, mapResult, reportSchema } from './wire.ts';
import type { PendingWrite, PrecinctService, Receipt, Snapshot } from './precinct';

export class Unconfirmed extends Error {
  readonly pending: PendingWrite;
  constructor(pending: PendingWrite, reason: string) {
    super(reason);
    this.pending = pending;
  }
}

export function explain(error: unknown) {
  if (error instanceof Error && error.message === 'Missing API configuration')
    return 'Check the API mode, server URL and user session.';
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) return 'Sign in again to access your reports.';
    if (error.status === 422) return 'Check the report, mood and time zone. Nothing was saved.';
    if (error.status === 503) return 'The service is unavailable. Try again shortly.';
  }
  if (error instanceof NetworkError) {
    if (error.message === 'offline') return 'Can’t reach HQ. Check your connection and try again.';
    if (error.message === 'timeout') return 'HQ took too long to respond.';
  }
  if (error instanceof Error && error.message === 'Missing access token')
    return 'Sign in again to access your reports.';
  return 'Couldn’t verify the server response. Try again.';
}

type ConnectedOptions = Options & { mode: 'local' | 'test' | 'shared'; development: boolean };

// A local dev account is never an authorization fallback in a shared build.
export function connectedService(options: ConnectedOptions): PrecinctService {
  const { mode, development, baseUrl, getAccessToken } = options;
  const url = new URL(baseUrl);
  if (url.username || url.password) throw new Error('Credentials cannot be part of the API URL');
  if (mode === 'shared') {
    if (url.protocol !== 'https:' || !getAccessToken)
      throw new Error('HTTPS and a user session are required');
  } else if (!development || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('Local accounts require a loopback development server');
  }
  const api = createApi(options);
  async function history() {
    return reportSchema
      .array()
      .parse(await api.reports())
      .map(mapReport);
  }
  async function roster() {
    const [suspects, recruits] = await Promise.all([api.jail(), api.academy()]);
    const jail = characterSchema.array().parse(suspects);
    const academy = characterSchema.array().parse(recruits);
    if (jail.some((m) => m.kind !== 'suspect') || academy.some((m) => m.kind !== 'recruit'))
      throw new Error('Roster mismatch');
    return [...jail, ...academy].map(mapMember);
  }

  // An acknowledged POST has no timestamp. Only a matching history row can supply it.
  async function reconcile({ input, knownIds, response }: PendingWrite): Promise<Receipt | null> {
    const reports = await history();
    const matches = reports.filter((r) =>
      response
        ? r.id === response.id
        : !knownIds.includes(r.id) && r.text === input.text && r.mood === input.mood,
    );
    if (!matches.length) return null;
    if (matches.length !== 1) throw new Error('Multiple candidates');
    const found = matches[0];
    if (found.text !== input.text || found.mood !== input.mood) throw new Error('Report mismatch');
    // Refresh streaks even when a report produces no rank-up event. A failed roster read must not repeat a saved write.
    return {
      reports,
      members: await roster().catch(() => undefined),
      response: response ?? {
        id: found.id,
        reply: found.reply,
        type: 'reply_only',
        flagged: found.flagged,
        habits: [],
        leads: [],
        updates: [],
      },
    };
  }
  return {
    mode,
    async load(): Promise<Snapshot> {
      const health = await api.health();
      if (health?.status !== 'ok') throw new Error('Health check failed');
      const [reports, members] = await Promise.all([history(), roster()]);
      return { reports, members, history: [], missions: [], detective: 'Detective' };
    },
    async submit(raw, previous) {
      const validation = inputSchema.safeParse(raw);
      if (!validation.success) throw new ApiError(422);
      const input = validation.data;
      const pending: PendingWrite = { input, knownIds: previous.map((r) => r.id) };
      let result: unknown;
      try {
        result = await api.submit(input);
      } catch (error) {
        if (error instanceof NetworkError && error.uncertain)
          throw new Unconfirmed(pending, error.message);
        if (error instanceof ApiError && error.status >= 500 && error.status !== 503)
          throw new Unconfirmed(pending, 'server');
        throw error;
      }
      try {
        pending.response = mapResult(result);
        const receipt = await reconcile(pending);
        if (receipt) return receipt;
      } catch {
        // A second POST after a failed history read would create a duplicate.
      }
      throw new Unconfirmed(pending, 'history');
    },
    reconcile,
  };
}
