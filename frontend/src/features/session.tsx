import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';
import { available, savePlan, changeAttempt, type Change } from '@/services/attempt';
import { getJailCaseStage, completeJailMission, useJailEvents } from './jail/mission-state';
import { useCustomRecruits } from './academy/custom-recruits';
import { configuredService } from '@/services/config';
import type { Account } from '@/services/auth';
import { explain, Unconfirmed } from '@/services/connected';
import { visitorReport, VisitorError } from '@/services/visitor';
import {
  defaults,
  loadPreferences,
  savePreferences,
  type Preferences,
} from '@/services/preferences';
import type {
  Member,
  CaseEvent,
  Suspect,
  Mission,
  Plan,
  Intent,
  DraftReference,
  MissionResult,
  Mood,
  OfficerResponse,
  PrecinctService,
  Receipt,
  Refresh,
  Snapshot,
  Update,
} from '@/services/precinct';

export const sections = ['Missions', 'Police Report', 'Case History'] as const;
export type Panel =
  | (typeof sections)[number]
  | 'Mission editor'
  | 'Menu'
  | 'Discovery'
  | 'Reaction'
  | 'Demo & AI'
  | 'Ask Bean'
  | 'Jail'
  | 'Academy'
  | 'Context'
  | 'Conversation'
  | 'Review send';
const labels = {
  demo: 'Demo · Session only',
  test: 'Local API · Mock model',
  local: 'Local API · AI analysis',
  shared: 'Connected · AI analysis',
};

function useSessionState(service: PrecinctService, owner: string) {
  const [data, setData] = useState<Snapshot>();
  const [error, setError] = useState('');
  const [historyFilter, filterHistory] = useState<'All' | 'Missions' | 'Cases'>('All');
  const [selectedEvent, selectEvent] = useState<string>();
  const [expanded, setExpanded] = useState(false);
  const [panel, setPanel] = useState<Panel>();
  const [preferences, setPreferences] = useState(defaults);
  const { still, suggestions } = preferences;
  const [systemStill, setSystemStill] = useState(true);
  const [draft, setDraft] = useState('');
  const [intent, setIntent] = useState<Intent>();
  const [orders, setOrders] = useState<Record<string, string>>({});
  const [reviews, setReviews] = useState<Record<string, { status: string; correction?: string }>>(
    {},
  );
  const [references, setReferences] = useState<DraftReference[]>([]);
  const [origin, setOrigin] = useState<{ id: string; tab: string; name: string }>();
  function clearDraft() {
    setDraft('');
    setReferences([]);
    setIntent(undefined);
    setMood(undefined);
    setOrigin(undefined);
    setFailure('');
  }
  const [mood, setMood] = useState<Mood>();
  const [reply, setReply] = useState<OfficerResponse>();
  const [failure, setFailure] = useState('');
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState<Unconfirmed>();
  const [attempt, retry] = useState(0);
  const locked = useRef(false);
  const serial = useRef(0);
  const [plans, updatePlans] = useState<Mission[]>([]);
  const [editor, setEditor] = useState<Plan>();
  const [discard, setDiscard] = useState(false);
  const [picking, setPicking] = useState(false);
  const [now, tick] = useState(Date.now);
  const nextDue = Math.min(
    ...plans
      .filter((m) => m.active && m.local?.plan.when)
      .map((m) => Date.parse(m.local!.plan.when.replace(' ', 'T')))
      .filter((time) => time > now),
  );
  useEffect(() => {
    if (!Number.isFinite(nextDue)) return;
    const timer = setTimeout(
      () => tick(Date.now()),
      Math.min(2147483647, nextDue - Date.now() + 20),
    );
    return () => clearTimeout(timer);
  }, [nextDue, now]);
  const missions = [...plans, ...(data?.missions ?? [])];
  const active = missions.filter((m) => available(m));
  const running = active.find((m) => m.minutes && m.startedAt && !m.local?.pausedAt);
  function editPlan(draft: Plan) {
    setExpanded(true);
    setEditor(draft);
    setDiscard(false);
    setPicking(false);
    setPanel('Mission editor');
  }
  function storePlan(plan: Plan, start: boolean) {
    if (!plan.objective.trim() || locked.current || uncertain || (start && plan.minutes && running))
      return;
    const id = plan.id ?? 'local-' + ++serial.current;
    const saved = savePlan(plan, id, start, new Date().toISOString());
    updatePlans((old) => [saved, ...old.filter((m) => m.id !== id)]);
    setEditor(undefined);
    setPanel('Missions');
    setOutcome(undefined);
  }
  function changeLocal(m: Mission, change: Change) {
    if (!m.local || !m.active || locked.current || uncertain) return;
    if ((change.action === 'start' || change.action === 'resume') && m.minutes && running) return;
    const updated = changeAttempt(m, change, new Date().toISOString());
    updatePlans((old) => old.map((item) => (item.id === m.id && item.active ? updated : item)));
    if (change.action === 'finish' && !updated.active) {
      if (!connected && m.local.plan.daily)
        completeJailMission(m.memberId, m.id, {
          title: m.title,
          date: 'Today',
          note: change.note || 'Attempt recorded.',
          difficulty: change.difficulty ?? 0,
          better: change.result ?? 'Unrated',
        });
      if (change.result)
        setOutcome({
          id: m.id,
          title: m.title,
          memberId: m.memberId,
          result: change.result,
          updates: [],
        });
    }
  }
  const dailyLog = useJailEvents();
  const custom = useCustomRecruits();
  const connected = service.mode !== 'demo';
  const visitorAvailable = !connected && process.env.EXPO_PUBLIC_VISITOR_AI === '1';
  // Keep the key out of context, persisted storage, URLs and report history.
  const visitorKey = useRef('');
  const [visitorActive, setVisitorActive] = useState(false);
  function changeVisitorKey(key: string) {
    if (!visitorAvailable || locked.current) return;
    visitorKey.current = key;
    setVisitorActive(Boolean(key));
    setFailure('');
  }
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setSystemStill);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystemStill);
    return () => sub.remove();
  }, []);
  useEffect(() => {
    let current = true;
    loadPreferences(owner).then((saved) => current && setPreferences(saved));
    return () => {
      current = false;
    };
  }, [owner]);
  function prefer(change: Partial<Preferences>) {
    const next = { ...preferences, ...change };
    setPreferences(next);
    savePreferences(owner, next);
  }
  useEffect(() => {
    let current = true;
    service.load().then(
      (snapshot) => {
        if (current) setData(snapshot);
      },
      (err) => {
        if (current) setError(explain(err));
      },
    );
    return () => {
      current = false;
    };
  }, [service, attempt]);

  // One case action at a time. `busy` is the id of the lead or mission being changed.
  const [busy, setBusy] = useState<string>();
  const [checks, setChecks] = useState<Record<string, number[]>>({});
  const [caseFailure, setCaseFailure] = useState<{ id: string; text: string }>();
  const [reveal, setReveal] = useState<Member>();
  const [discovered, setDiscovered] = useState<Record<string, Member>>({});
  const [outcome, setOutcome] = useState<{
    id: string;
    title: string;
    memberId: string;
    result: MissionResult;
    updates: Update[];
  }>();
  function refresh({ members, missions, history, leads }: Refresh) {
    setData(
      (old) =>
        old && {
          ...old,
          members: members ?? old.members,
          missions: missions ?? old.missions,
          history: history ?? old.history,
          leads: leads ?? old.leads,
        },
    );
  }
  async function act(id: string, action: () => Promise<void>) {
    if (locked.current || uncertain) {
      setCaseFailure({ id, text: 'Finish the pending report at HQ first.' });
      return;
    }
    locked.current = true;
    setBusy(id);
    setCaseFailure(undefined);
    try {
      await action();
    } catch (err) {
      setCaseFailure({ id, text: explain(err, 'case') });
      if (connected) retry((n) => n + 1);
    } finally {
      locked.current = false;
      setBusy(undefined);
    }
  }
  const { cases } = service;
  const promote = (leadId: string) =>
    act(leadId, async () => {
      if (!cases) return;
      const { member, assigned, ...rest } = await cases.promote(leadId);
      // The POST succeeded even if a follow-up list request failed.
      refresh({
        ...rest,
        members: rest.members ?? [
          member,
          ...(data?.members ?? []).filter((m) => m.id !== member.id),
        ],
        leads: rest.leads ?? data?.leads.filter((l) => l.id !== leadId),
        missions: rest.missions ?? [
          ...(assigned ?? []),
          ...(data?.missions ?? []).filter((m) => m.memberId !== member.id),
        ],
      });
      setDiscovered((old) => ({ ...old, [leadId]: member }));
      if (panel !== 'Reaction') {
        setReveal(member);
        setPanel('Discovery');
      }
    });
  const dismiss = (leadId: string) =>
    act(leadId, async () => {
      if (!cases) return;
      const rest = await cases.dismiss(leadId);
      refresh({ ...rest, leads: rest.leads ?? data?.leads.filter((l) => l.id !== leadId) });
      setReply(
        (old) =>
          old && {
            ...old,
            habits: old.habits.filter((h) => h.leadId !== leadId),
            leads: old.leads.filter((l) => l.id !== leadId),
          },
      );
    });
  const startMission = (id: string) =>
    act(id, async () => {
      if (!cases) return;
      if (running && data?.missions.find((m) => m.id === id)?.minutes)
        throw new Error('Timer in progress');
      const started = await cases.start(id);
      setOutcome(undefined);
      setData(
        (old) => old && { ...old, missions: old.missions.map((m) => (m.id === id ? started : m)) },
      );
    });
  const finishMission = (id: string, result: MissionResult) =>
    act(id, async () => {
      const mission = data?.missions.find((m) => m.id === id);
      if (!cases || !mission) return;
      const { updates, next, ...rest } = await cases.finish(id, result);
      // If the refresh failed, still show the finished mission as done and the next one as open.
      refresh({
        ...rest,
        members:
          rest.members ??
          data?.members.map((m) => updates.find((u) => u.member.id === m.id)?.member ?? m),
        missions: rest.missions ?? [
          ...(next ? [next] : []),
          ...(data?.missions.map((m) => (m.id === id ? { ...m, active: false, result } : m)) ?? []),
        ],
      });
      setOutcome({ id, title: mission.title, memberId: mission.memberId, result, updates });
    });

  function receive({ reports, response, members, missions, history, leads }: Receipt) {
    // The POST supplies events once. Reloading history must never replay a promotion.
    setData(
      (old) =>
        old && {
          ...old,
          reports,
          missions:
            missions ??
            old.missions.map((m) => response.missionsDone.find((done) => done.id === m.id) ?? m),
          history: history ?? old.history,
          leads: leads ?? [
            ...response.leads,
            ...old.leads.filter((l) => !response.leads.some((n) => n.id === l.id)),
          ],
          members:
            members ??
            old.members.map((m) => response.updates.find((u) => u.member.id === m.id)?.member ?? m),
        },
    );
    setOutcome(undefined);
    setReply(response);
    setUncertain(undefined);
    clearDraft();
    setPanel('Reaction');
  }
  async function submit() {
    if (!data || !draft.trim() || mood === undefined || locked.current) return;
    // A ref closes the gap before React disables the button on the next render.
    locked.current = true;
    setPending(true);
    setFailure('');
    try {
      if (uncertain && service.reconcile) {
        const result = await service.reconcile(uncertain.pending);
        if (result) receive(result);
        else if (uncertain.pending.response)
          setFailure('Received by HQ. Check history again in a moment.');
        else {
          setUncertain(undefined);
          setFailure(
            'No matching report yet. The first send may still finish. Check Police Report before retrying.',
          );
        }
        return;
      }
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const input = { text: draft.trim(), mood, timezone };
      receive(
        visitorKey.current
          ? await visitorReport(visitorKey.current, input, data.reports)
          : await service.submit(input, data.reports),
      );
    } catch (err) {
      if (err instanceof Unconfirmed) {
        setUncertain(err);
        const reason =
          err.message === 'timeout'
            ? 'Request timed out.'
            : err.message === 'offline'
              ? 'Connection lost.'
              : 'Couldn’t verify delivery.';
        setFailure(reason + ' Check history before sending again.');
      } else setFailure(err instanceof VisitorError ? err.message : explain(err));
    } finally {
      locked.current = false;
      setPending(false);
    }
  }

  // Explicit demo transitions are separate from server-authoritative case updates.
  const [transitions, recordTransition] = useState<CaseEvent[]>([]);
  const [pins, setPins] = useState<string[]>([]);
  const roster: Member[] = connected
    ? [...(data?.members ?? [])]
    : [...(data?.members ?? []), ...custom].map((m) => {
        if (m.kind !== 'jail') return m;
        const last = transitions.find((e) => e.memberId === m.id);
        const stage = last?.stage ?? m.stage;
        return {
          ...m,
          stage: dailyLog.some((e) => e.memberId === m.id)
            ? (getJailCaseStage(m.id, stage) as Suspect['stage'])
            : stage,
        };
      });
  roster.sort((a, b) => Number(pins.includes(b.id)) - Number(pins.includes(a.id)));
  function changeCase(suspect: Suspect, reportId?: string, missionId?: string) {
    if (connected) return;
    if (!missionId && !['Closed', 'Contained'].includes(suspect.stage)) return;
    if (
      missionId &&
      !plans.some(
        (m) =>
          m.id === missionId &&
          m.memberId === suspect.id &&
          m.result === 'worked' &&
          m.local?.plan.recovery === transitions.find((e) => e.memberId === suspect.id)?.id,
      )
    )
      return;
    const stage = missionId ? 'Contained' : 'Jailbreak';
    const entry: CaseEvent = {
      id: 'return-' + ++serial.current,
      at: new Date().toISOString(),
      memberId: suspect.id,
      stage,
      reportId,
      missionId,
      summary: missionId
        ? 'Contained again · Recovery confirmed'
        : 'Jailbreak · New incident confirmed',
    };
    recordTransition((old) => {
      const current = old.find((e) => e.memberId === suspect.id);
      if (missionId ? current?.stage !== 'Jailbreak' : current?.stage === 'Jailbreak') return old;
      return [entry, ...old];
    });
  }
  const log = [
    ...transitions,
    ...plans
      .filter((m) => m.local?.endedAt && (!m.local.plan.daily || m.local.cancelled))
      .map((m) => ({
        id: m.id,
        missionId: m.id,
        at: m.local?.endedAt,
        memberId: m.memberId,
        mission: true,
        summary: (m.local?.cancelled ? 'Cancelled · ' : 'Completed · ') + m.title,
      })),
    ...(!connected ? dailyLog : []),
    ...(data?.history ?? []),
  ];
  return {
    expanded,
    setExpanded,
    historyFilter,
    filterHistory,
    selectedEvent,
    selectEvent,
    data,
    missions,
    active,
    running,
    editor,
    setEditor,
    editPlan,
    storePlan,
    changeLocal,
    picking,
    setPicking,
    discard,
    setDiscard,
    missionCount: new Set(active.map((m) => m.id)).size,
    caseLog: [...new Map<string, CaseEvent>(log.map((e) => [e.id, e])).values()].sort((a, b) =>
      (b.at ?? '').localeCompare(a.at ?? ''),
    ),
    roster,
    pins,
    setPins,
    transitions,
    changeCase,
    checks,
    setChecks,
    cases,
    busy,
    caseFailure,
    discovered,
    reveal,
    outcome,
    clearOutcome: () => setOutcome(undefined),
    promote,
    dismiss,
    startMission,
    finishMission,
    detective: preferences.name || data?.detective || 'Detective',
    name: preferences.name,
    setName: (name: string) => prefer({ name }),
    error,
    reload: () => {
      setError('');
      retry((n) => n + 1);
    },
    panel,
    setPanel,
    still,
    setStill: (value: boolean) => prefer({ still: value }),
    motion: !still && !systemStill,
    suggestions,
    setSuggestions: (value: boolean) => prefer({ suggestions: value }),
    preferences,
    prefer,
    intent,
    setIntent,
    orders,
    setOrders,
    reviews,
    setReviews,
    references,
    setReferences,
    origin,
    setOrigin,
    resetPreferences: () => prefer(defaults),
    clearDraft: () => {
      if (!locked.current && !uncertain) clearDraft();
    },
    draft,
    setDraft,
    mood,
    setMood,
    pending,
    uncertain,
    reply,
    submit,
    failure,
    connected,
    visitorAvailable,
    visitorActive,
    changeVisitorKey,
    modeLabel: visitorActive ? 'xKiro AI · Session only' : labels[service.mode],
  };
}
const Session = createContext<ReturnType<typeof useSessionState> | null>(null);
export function useSession() {
  const value = useContext(Session);
  if (!value) throw Error('SessionProvider missing');
  return value;
}
type SessionProps = {
  children: ReactNode;
  service?: PrecinctService;
  account?: Account;
};
export function SessionProvider(props: SessionProps) {
  // Changing accounts discards drafts, in-flight results and history together.
  return (
    <AccountSession key={props.account ? 'account:' + props.account.userId : 'guest'} {...props} />
  );
}
function AccountSession({ children, service, account }: SessionProps) {
  const [source] = useState(() => service ?? configuredService(account));
  const value = useSessionState(source, account?.userId ?? 'guest');
  return <Session.Provider value={value}>{children}</Session.Provider>;
}
