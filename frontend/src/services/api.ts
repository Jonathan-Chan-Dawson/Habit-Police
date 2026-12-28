import type {
  ManualCharacter,
  Plan,
  MissionControl,
  BeanQuestion,
  ChatRequest,
  AskInput,
  MissionResult,
  ReportInput,
} from './precinct';
import type { ApiCaseEvent, ApiCharacter, ApiLead, ApiMission, ApiReport } from './wire';
export type { ApiCaseEvent, ApiCharacter, ApiLead, ApiMission, ApiReport } from './wire';
export class ApiError extends Error {
  readonly status: number;
  constructor(status: number) {
    // Never surface FastAPI's validation body, which can include the submitted text.
    super('Habit Police API returned HTTP ' + status);
    this.status = status;
  }
}
export type Options = {
  baseUrl: string;
  getAccessToken?: () => Promise<string>;
  transport?: typeof fetch;
  timeoutMs?: number;
};
const referenceKinds = {
  suspect: 'case',
  recruit: 'recruit',
  report: 'report',
  mission: 'mission',
  Case: 'case',
  Recruit: 'recruit',
  Mission: 'mission',
  'Recent report': 'report',
} as const;
export class NetworkError extends Error {
  readonly uncertain: boolean;
  constructor(reason: 'offline' | 'timeout' | 'invalid', uncertain: boolean) {
    super(reason);
    this.uncertain = uncertain;
  }
}

export function createApi({ baseUrl, getAccessToken, transport = fetch, timeoutMs }: Options) {
  const base = baseUrl.trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^/?#]+(?:\/[^?#]*)?$/i.test(base))
    throw new Error('A backend base URL is required');

  async function request<T>(
    path: string,
    signal?: AbortSignal,
    body?: object,
    idempotencyKey?: string,
    // The server waits up to 90 seconds for the AI. Giving up sooner would lose its answer.
    wait = 30000,
  ): Promise<T> {
    const headers = new Headers({ Accept: 'application/json' });
    if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey);
    if (getAccessToken && path !== '/health') {
      const token = await getAccessToken();
      if (!token.trim()) throw new Error('Missing access token');
      headers.set('Authorization', 'Bearer ' + token);
    }
    if (body) headers.set('Content-Type', 'application/json');
    if (typeof navigator !== 'undefined' && navigator.onLine === false)
      throw new NetworkError('offline', false);
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal?.aborted) abort();
    signal?.addEventListener('abort', abort);
    const timer = setTimeout(abort, timeoutMs ?? wait);
    try {
      const response = await transport(base + path, {
        headers,
        signal: controller.signal,
        ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
      });
      if (!response.ok) throw new ApiError(response.status);
      return await response.json();
    } catch (error) {
      if (signal?.aborted || error instanceof ApiError) throw error;
      throw new NetworkError(
        controller.signal.aborted
          ? 'timeout'
          : error instanceof SyntaxError
            ? 'invalid'
            : 'offline',
        !!body,
      );
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }
  }
  return {
    planner: (body?: object) => request<unknown>('/planner', undefined, body),
    guide: (question: BeanQuestion, signal: AbortSignal) =>
      request<unknown>('/ask', signal, { ...question, choice_limit: 4 }, undefined, 100000),
    chat: (body: ChatRequest, signal: AbortSignal) =>
      request<unknown>('/chat', signal, body, undefined, 100000),
    health: (signal?: AbortSignal) => request<{ status: 'ok' }>('/health', signal),
    jail: (signal?: AbortSignal) => request<ApiCharacter[]>('/jail', signal),
    academy: (signal?: AbortSignal) => request<ApiCharacter[]>('/academy', signal),
    leads: () => request<ApiLead[]>('/leads'),
    confirmPattern: (id: string) =>
      request<unknown>('/leads/' + encodeURIComponent(id) + '/confirm', undefined, {}),
    practice: (id: string, incident = false, key?: string) =>
      request<unknown>(
        (incident ? '/reports/incident/' : '/reports/practice/') +
          encodeURIComponent(id) +
          '?timezone=' +
          encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone),
        undefined,
        {},
        key,
      ),
    readyLeads: (signal?: AbortSignal) => request<ApiLead[]>('/leads?status=ready', signal),
    reports: (offset = 0, signal?: AbortSignal) =>
      request<ApiReport[]>('/reports?limit=50&offset=' + offset, signal),
    archiveCharacter: (id: string, archived: boolean) =>
      request<unknown>(
        '/characters/' + encodeURIComponent(id) + (archived ? '/archive' : '/restore'),
        undefined,
        {},
      ),
    createCharacter: (body: ManualCharacter) => request<unknown>('/characters', undefined, body),
    suggestCharacter: (body: Pick<ManualCharacter, 'kind' | 'habit'>) =>
      request<unknown>('/characters/suggest', undefined, body, undefined, 100000),
    character: (id: string, signal?: AbortSignal) =>
      request<unknown>('/characters/' + encodeURIComponent(id), signal),
    missions: (status?: 'open' | 'done', signal?: AbortSignal) =>
      request<ApiMission[]>('/missions' + (status ? '?status=' + status : ''), signal),
    events: (offset = 0, signal?: AbortSignal) =>
      request<ApiCaseEvent[]>('/events?limit=50&offset=' + offset, signal),
    // The same key on a resend makes the server return the first result instead of saving again.
    submit: (input: ReportInput, idempotencyKey?: string) =>
      request<unknown>('/reports', undefined, input, idempotencyKey, 100000),
    countReport: (id: string) =>
      request<unknown>(
        `/reports/${encodeURIComponent(id)}/count`,
        undefined,
        {},
        undefined,
        100000,
      ),
    // Saves nothing, so a lost answer can simply be asked for again.
    ask: ({ intent, reference, followUpTo, ...rest }: AskInput) =>
      request<unknown>(
        '/ask',
        undefined,
        {
          ...rest,
          intent: intent.toLowerCase(),
          reference: reference && { id: reference.id, kind: referenceKinds[reference.kind] },
          follow_up_to: followUpTo,
        },
        undefined,
        100000,
      ),
    acceptMission: (memberId: string, text: string, minutes: number) =>
      request<unknown>(`/characters/${encodeURIComponent(memberId)}/missions`, undefined, {
        text,
        minutes,
      }),
    // The server treats a repeat of any of these as the same action.
    promote: (id: string) =>
      request<unknown>(
        `/leads/${encodeURIComponent(id)}/promote`,
        undefined,
        {},
        undefined,
        100000,
      ),
    dismiss: (id: string) =>
      request<unknown>(`/leads/${encodeURIComponent(id)}/dismiss`, undefined, {}),
    approveMission: (p: Plan, start: boolean, key: string) =>
      request<unknown>(
        '/missions',
        undefined,
        {
          text: p.objective.trim(),
          minutes: p.minutes,
          start,
          plan: {
            name: p.name,
            purpose: p.purpose,
            effort: p.effort,
            resource: p.resource,
            zone: p.zone,
            when: p.when,
            people: p.people.map((person) => person.id),
            steps: p.steps.map((s) => s.trim()).filter(Boolean),
          },
        },
        key,
      ),
    controlMission: (id: string, action: MissionControl) =>
      request<unknown>(`/missions/${encodeURIComponent(id)}/control/${action}`, undefined, action === "skip" ? { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } : {}),
    startMission: (id: string) =>
      request<unknown>(`/missions/${encodeURIComponent(id)}/start`, undefined, {}),
    finishMission: (id: string, result: MissionResult, timezone: string) =>
      request<unknown>(`/missions/${encodeURIComponent(id)}/result`, undefined, {
        result,
        timezone,
      }),
  };
}
