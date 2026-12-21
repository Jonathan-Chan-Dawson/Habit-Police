// Wire types mirror backend/app/schemas.py. Keep server state separate from the
// illustrated demo models until the team agrees on artwork, XP and history.
export type ApiCharacter = {
  id: string;
  lead_id: string;
  kind: 'suspect' | 'recruit';
  name: string;
  title: string;
  description: string;
  triggers: string[];
  status: 'investigating' | 'contained' | 'closed' | 'jailbreak' | 'active';
  rank: 'recruit' | 'private' | 'corporal' | 'sergeant' | null;
  streak: number;
  clean_days: number;
  created_at: string;
};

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

export type ApiReport = {
  id: string;
  text: string;
  mood: number;
  response_type: 'reply_only' | 'evidence_added' | 'mission_update';
  ai_reply: string;
  report_date: string;
  safety_flag: boolean;
  created_at: string;
};

export type ApiLead = {
  id: string;
  habit_key: string;
  label: string;
  kind: 'bad' | 'good';
  evidence_count: number;
  distinct_days: number;
  first_seen: string;
  last_seen: string;
  status: 'tracking' | 'ready' | 'promoted' | 'dismissed';
};

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    // Error bodies may contain report text. Do not copy them into error messages.
    super(`Habit Police API returned HTTP ${status}`);
    this.status = status;
  }
}

type Options = {
  baseUrl: string;
  getAccessToken?: () => Promise<string>;
  transport?: typeof fetch;
};

// Explicitly instantiated, read-only and independent of the active demo session.
// Supply the current user's token per request so session refreshes take effect.
export function createApi({ baseUrl, getAccessToken, transport = fetch }: Options) {
  const base = baseUrl.trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^/?#]+(?:\/[^?#]*)?$/i.test(base)) {
    throw new Error('A backend base URL is required');
  }

  async function read<T>(path: string, signal?: AbortSignal): Promise<T> {
    const headers = new Headers({ Accept: 'application/json' });
    if (getAccessToken && path !== '/health') {
      const token = await getAccessToken();
      if (!token.trim()) throw new Error('Missing access token');
      headers.set('Authorization', `Bearer ${token}`);
    }
    const response = await transport(base + path, { headers, signal });
    if (!response.ok) throw new ApiError(response.status);
    return response.json();
  }

  return {
    health: (signal?: AbortSignal) => read<{ status: 'ok' }>('/health', signal),
    jail: (signal?: AbortSignal) => read<ApiCharacter[]>('/jail', signal),
    academy: (signal?: AbortSignal) => read<ApiCharacter[]>('/academy', signal),
    readyLeads: (signal?: AbortSignal) => read<ApiLead[]>('/leads?status=ready', signal),
    reports: (offset = 0, signal?: AbortSignal) =>
      read<ApiReport[]>(`/reports?limit=50&offset=${offset}`, signal),
    character: (id: string, signal?: AbortSignal) =>
      read<ApiCharacterDetail>(`/characters/${encodeURIComponent(id)}`, signal),
  };
}
