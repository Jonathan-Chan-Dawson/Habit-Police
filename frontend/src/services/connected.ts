import { z } from 'zod';
import { ApiError, createApi, NetworkError, type Options } from './api.ts';
import {
  characterSchema,
  chatSchema,
  eventSchema,
  inputSchema,
  guidanceSchema,
  mapAnswer,
  leadSchema,
  mapDetail,
  mapEvent,
  mapLead,
  mapMember,
  mapMission,
  mapReport,
  mapResult,
  mapUpdate,
  missionDoneSchema,
  missionSchema,
  reportSchema,
} from './wire.ts';
import type { PendingWrite, PrecinctService, Receipt, Snapshot } from './precinct';

// Both endpoints order by timestamp and ID. A concurrent insert can repeat the
// boundary row on the next page, so count offsets in raw rows and deduplicate by ID.
export async function readHistory<T extends { id: string }>(
  page: (offset: number) => Promise<T[]>,
): Promise<T[]> {
  const rows = new Map<string, T>();
  for (let offset = 0; ; offset += 50) {
    const batch = await page(offset);
    const before = rows.size;
    for (const item of batch) rows.set(item.id, item);
    if (batch.length < 50) return [...rows.values()];
    if (before === rows.size) throw new Error('History page did not advance');
  }
}

export class Unconfirmed extends Error {
  readonly pending: PendingWrite;
  constructor(pending: PendingWrite, reason: string) {
    super(reason);
    this.pending = pending;
  }
}

export function explain(error: unknown, action: 'report' | 'case' | 'ask' | 'accept' = 'report') {
  if (action === 'case' && error instanceof NetworkError && error.uncertain)
    return 'Couldn’t confirm the save. Check your records after reconnecting before trying again.';
  if (error instanceof ApiError && error.status === 429)
    return 'Bean is swamped right now. Nothing was saved. Try again in a minute.';
  if (action === 'ask' && error instanceof ApiError) {
    if (error.status === 404)
      return 'That reference is no longer on file. Remove it and try again.';
    if (error.status === 422) return 'HQ could not read that. Try again.';
  }
  if (action === 'accept' && error instanceof ApiError && error.status === 409)
    return 'Finish the mission you already started, then take this one.';
  if ((action === 'case' || action === 'accept') && error instanceof ApiError) {
    if (error.status === 404 || error.status === 409)
      return 'This case changed somewhere else. Reload to see the latest.';
    if (error.status === 422) return 'HQ could not read that. Try again.';
  }
  if (error instanceof Error && error.message === 'Missing API configuration')
    return 'Check the API mode, server URL and user session.';
  if (error instanceof ApiError) {
    if (error.status === 409) return 'That report key was already used. Write the report again.';
    if (error.status === 401 || error.status === 403)
      return 'Sign in again to access your reports.';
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
    return readHistory(async (offset) =>
      reportSchema.array().parse(await api.reports(offset)).map(mapReport),
    );
  }
  async function roster() {
    const [suspects, recruits] = await Promise.all([api.jail(), api.academy()]);
    const jail = characterSchema.array().parse(suspects);
    const academy = characterSchema.array().parse(recruits);
    if (jail.some((m) => m.kind !== 'suspect') || academy.some((m) => m.kind !== 'recruit'))
      throw new Error('Roster mismatch');
    return [...jail, ...academy].map(mapMember);
  }
  async function missions() {
    return missionSchema
      .array()
      .parse(await api.missions())
      .map(mapMission);
  }
  async function timeline() {
    return readHistory(async (offset) =>
      eventSchema.array().parse(await api.events(offset)).map(mapEvent),
    );
  }
  async function leads() {
    return leadSchema
      .array()
      .parse(await api.leads())
      .filter((l) => l.status === 'ready' || (l.status === 'tracking' && l.evidence_count > 0))
      .map(mapLead);
  }
  // A failed read after a saved write must not lose the write, so these fall back to undefined.
  async function extras() {
    const [members, open, history, ready] = await Promise.all([
      roster().catch(() => undefined),
      missions().catch(() => undefined),
      timeline().catch(() => undefined),
      leads().catch(() => undefined),
    ]);
    return { members, missions: open, history, leads: ready };
  }
  async function send(pending: PendingWrite) {
    try {
      return await api.submit(pending.input, pending.key);
    } catch (error) {
      if (error instanceof NetworkError && error.uncertain)
        throw new Unconfirmed(pending, error.message);
      if (error instanceof ApiError && error.status >= 500 && error.status !== 503)
        throw new Unconfirmed(pending, 'server');
      throw error;
    }
  }

  // An acknowledged POST has no timestamp. Only a matching history row can supply it.
  async function reconcile(pending: PendingWrite): Promise<Receipt | null> {
    const { input, knownIds, key } = pending;
    let { response } = pending;
    let reports = await history();
    const saved = (r: { id: string; text: string; mood: number | null }) =>
      response
        ? r.id === response.id
        : !knownIds.includes(r.id) && r.text === input.text && r.mood === input.mood;
    if (!reports.some(saved) && key && !response) {
      // Not in history yet. With the same key the server saves it at most once, even if the
      // first send is still running, so resending is safe.
      response = mapResult(await send(pending));
      pending.response = response;
      reports = await history();
    }
    const matches = reports.filter(saved);
    if (!matches.length) return null;
    if (matches.length !== 1) throw new Error('Multiple candidates');
    const found = matches[0];
    if (found.text !== input.text || found.mood !== input.mood) throw new Error('Report mismatch');
    // Refresh streaks even when a report produces no rank-up event. A failed roster read must not repeat a saved write.
    return {
      reports,
      ...(await extras()),
      response: response ?? {
        id: found.id,
        reply: found.reply,
        type: 'reply_only',
        flagged: found.flagged,
        habits: [],
        leads: [],
        updates: [],
        missionsDone: [],
        counted: true,
      },
    };
  }
  return {
    mode,
    planner: api.planner,
    async guide(question, signal) {
      return guidanceSchema.parse(await api.guide(question, signal));
    },
    async chat(request, signal) {
      return chatSchema.parse(await api.chat(request, signal));
    },
    async load(): Promise<Snapshot> {
      const health = await api.health();
      if (health?.status !== 'ok') throw new Error('Health check failed');
      const [reports, members, open, events, ready] = await Promise.all([
        history(),
        roster(),
        missions(),
        timeline(),
        leads(),
      ]);
      return {
        reports,
        members,
        history: events,
        missions: open,
        leads: ready,
        detective: 'Detective',
      };
    },
    async submit(raw, previous) {
      const validation = inputSchema.safeParse(raw);
      if (!validation.success) throw new ApiError(422);
      const input = validation.data;
      const pending: PendingWrite = { input, key: newKey(), knownIds: previous.map((r) => r.id) };
      const result = await send(pending);
      try {
        pending.response = mapResult(result);
        const receipt = await reconcile(pending);
        if (receipt) return receipt;
      } catch {
        // A second POST after a failed history read would create a duplicate.
      }
      throw new Unconfirmed(pending, 'history');
    },
    async count(id, previous) {
      const response = mapResult(await api.countReport(id));
      // It is saved by now, so a failed refresh must not look like a failed request.
      const [reports, rest] = await Promise.all([history().catch(() => previous), extras()]);
      return { ...rest, reports, response };
    },
    ask: async (input) => mapAnswer(await api.ask(input)),
    reconcile,
    cases: {
      confirmPattern: async (id) => mapLead(leadSchema.parse(await api.confirmPattern(id))),
      async practice(id, previous, incident) {
        const key = newKey();
        const submit = () => api.practice(id, incident, key);
        const response = mapResult(await submit().catch((error) => {
          // Never retry a rejected check-in. An interrupted POST can be replayed once.
          if (error instanceof NetworkError && error.uncertain) return submit();
          throw error;
        }));
        const [reports, rest] = await Promise.all([history().catch(() => previous), extras()]);
        return { ...rest, reports, response };
      },
      dossier: async (id) => mapDetail(await api.character(id)),
      archiveCharacter: async (id, archived) =>
        mapMember(characterSchema.parse(await api.archiveCharacter(id, archived))),
      createCharacter: async (body) => mapDetail(await api.createCharacter(body)).member,
      suggestCharacter: async (body) =>
        z
          .object({
            name: z.string().trim().min(1).max(30),
            check_in_label: z.string().max(12).nullish().catch(undefined),
            portrait_key: z.enum([
              'later',
              'snooze',
              'scroll',
              'cloud',
              'focus',
              'books',
              'riff',
              'strong',
            ]),
          })
          .parse(await api.suggestCharacter(body)),
      async promote(id) {
        const { member, missions: assigned } = mapDetail(await api.promote(id));
        return { ...(await extras()), member, assigned };
      },
      async dismiss(id) {
        await api.dismiss(id);
        return extras();
      },
      approve: async (plan, start, key) =>
        mapMission(missionSchema.parse(await api.approveMission(plan, start, key))),
      async control(id, action) {
        const mission = mapMission(missionSchema.parse(await api.controlMission(id, action)));
        const history = action === 'skip' && mission.memberId
          ? await timeline().catch(() => undefined)
          : undefined;
        return { mission, history };
      },
      start: async (id) => mapMission(missionSchema.parse(await api.startMission(id))),
      async accept({ memberId, title, minutes }) {
        const mission = mapMission(
          missionSchema.parse(await api.acceptMission(memberId, title, minutes)),
        );
        return { ...(await extras()), mission };
      },
      async finish(id, result) {
        const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
        const done = missionDoneSchema.parse(await api.finishMission(id, result, timeZone));
        return {
          ...(await extras()),
          next: done.next_mission ? mapMission(done.next_mission) : undefined,
          updates: done.character_updates.map(mapUpdate),
        };
      },
    },
  };
}

export function newKey() {
  const random = globalThis.crypto?.randomUUID?.();
  if (random) return random;
  // Hermes may lack randomUUID. The key only has to be unique among one user's reports.
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 14);
}
