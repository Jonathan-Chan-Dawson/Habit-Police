import type { ReportInput } from './precinct';
import type { ApiCharacter, ApiLead, ApiReport } from './wire';
export type { ApiCharacter, ApiLead, ApiReport } from './wire';
export type ApiCharacterDetail = ApiCharacter & {
  evidence: {
    id: string;
    report_id: string;
    quote: string;
    note: string | null;
    report_date: string;
    created_at: string;
  }[];
  missions: {
    id: string;
    character_id: string;
    text: string;
    status: 'open' | 'done';
    result: 'worked' | 'partly' | 'didnt' | null;
    created_at: string;
  }[];
};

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
export class NetworkError extends Error {
  readonly uncertain: boolean;
  constructor(reason: 'offline' | 'timeout' | 'invalid', uncertain: boolean) {
    super(reason);
    this.uncertain = uncertain;
  }
}

export function createApi({ baseUrl, getAccessToken, transport = fetch, timeoutMs = 60000 }: Options) {
  const base = baseUrl.trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^/?#]+(?:\/[^?#]*)?$/i.test(base))
    throw new Error('A backend base URL is required');

  async function request<T>(path: string, signal?: AbortSignal, body?: ReportInput): Promise<T> {
    const headers = new Headers({ Accept: 'application/json' });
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
    const timer = setTimeout(abort, timeoutMs);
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
        controller.signal.aborted ? 'timeout' : error instanceof SyntaxError ? 'invalid' : 'offline',
        !!body,
      );
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }
  }
  return {
    health: (signal?: AbortSignal) => request<{ status: 'ok' }>('/health', signal),
    jail: (signal?: AbortSignal) => request<ApiCharacter[]>('/jail', signal),
    academy: (signal?: AbortSignal) => request<ApiCharacter[]>('/academy', signal),
    readyLeads: (signal?: AbortSignal) => request<ApiLead[]>('/leads?status=ready', signal),
    reports: (offset = 0, signal?: AbortSignal) =>
      request<ApiReport[]>('/reports?limit=50&offset=' + offset, signal),
    character: (id: string, signal?: AbortSignal) =>
      request<ApiCharacterDetail>('/characters/' + encodeURIComponent(id), signal),
    submit: (input: ReportInput) => request<unknown>('/reports', undefined, input),
  };
}
