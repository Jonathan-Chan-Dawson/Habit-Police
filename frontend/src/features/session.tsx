import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useActiveJailMissions, useJailEvents } from './jail/mission-state';
import { useCustomRecruits } from './academy/custom-recruits';
import { configuredService } from '@/services/config';
import type { Account } from '@/services/auth';
import { explain, Unconfirmed } from '@/services/connected';
import { visitorAsk, visitorReport, VisitorError } from '@/services/visitor';
import {
  defaults,
  loadPreferences,
  savePreferences,
  type Preferences,
} from '@/services/preferences';
import type {
  Answer,
  AskInput,
  Member,
  Intent,
  DraftReference,
  MissionOffer,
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
  | 'Menu'
  | 'Discovery'
  | 'Reaction'
  | 'Answer'
  | 'Demo & AI'
  | 'Ask Bean'
  | 'Add reference'
  | 'Reference'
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
  const [panel, setPanel] = useState<Panel>();
  const [preferences, setPreferences] = useState(defaults);
  const { still, suggestions } = preferences;
  const [systemStill, setSystemStill] = useState(true);
  const [draft, setDraft] = useState('');
  const [intent, setIntent] = useState<Intent>();
  const [reference, setReference] = useState<DraftReference>();
  const [mood, setMood] = useState<Mood>();
  const [reply, setReply] = useState<OfficerResponse>();
  const [answer, setAnswer] = useState<Answer>();
  // The request behind the answer, so it can still become a report.
  const [asked, setAsked] = useState<string>();
  const [accepted, setAccepted] = useState(false);
  // What the user said and the one question Bean asked about it.
  const [followUp, setFollowUp] = useState<AskInput['followUpTo']>();
  const [failure, setFailure] = useState('');
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState<Unconfirmed>();
  const [attempt, retry] = useState(0);
  const locked = useRef(false);
  const demoTasks = useActiveJailMissions();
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
  async function act(
    id: string,
    action: () => Promise<void>,
    kind: 'case' | 'accept' = 'case',
  ) {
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
      setCaseFailure({ id, text: explain(err, kind) });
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

  const acceptMission = (offer: MissionOffer) =>
    act(
      offer.memberId,
      async () => {
        if (!cases?.accept) return;
        const { mission, ...rest } = await cases.accept(offer);
        refresh({
          ...rest,
          missions: rest.missions ?? [
            mission,
            // The mission it replaced went back in the queue.
            ...(data?.missions ?? []).filter(
              (m) => m.id !== mission.id && !(m.active && m.memberId === mission.memberId),
            ),
          ],
        });
        setAccepted(true);
      },
      'accept',
    );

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
    setAnswer(undefined);
    const said = reports.find((r) => r.id === response.id)?.text;
    setFollowUp(
      said && response.followUp && !response.flagged
        ? { text: said, question: response.followUp }
        : undefined,
    );
    setUncertain(undefined);
    setDraft('');
    setIntent(undefined);
    setReference(undefined);
    setMood(undefined);
    setPanel('Reaction');
  }
  // Bean's answers are never saved, so a failed one can simply be asked for again.
  async function ask(input: Omit<AskInput, 'timezone'>) {
    if (locked.current) return;
    locked.current = true;
    setPending(true);
    setFailure('');
    try {
      const { timeZone: timezone } = Intl.DateTimeFormat().resolvedOptions();
      const request = { ...input, timezone };
      const result = visitorKey.current
        ? await visitorAsk(visitorKey.current, request)
        : await service.ask(request);
      setAnswer(result);
      setAccepted(false);
      setCaseFailure(undefined);
      setFollowUp(
        result.followUp && !result.flagged
          ? { text: input.text, question: result.followUp }
          : undefined,
      );
      if (!input.followUpTo) {
        setAsked(input.text);
        setDraft('');
        setIntent(undefined);
        setReference(undefined);
        setMood(undefined);
      }
      setPanel('Answer');
    } catch (err) {
      setFailure(err instanceof VisitorError ? err.message : explain(err, 'ask'));
    } finally {
      locked.current = false;
      setPending(false);
    }
  }
  async function countReport() {
    if (!service.count || !reply || !data || locked.current) return;
    locked.current = true;
    setPending(true);
    setFailure('');
    try {
      receive(await service.count(reply.id, data.reports));
    } catch (err) {
      setFailure(explain(err, 'ask'));
    } finally {
      locked.current = false;
      setPending(false);
    }
  }
  // Turns the request into a normal draft. The user still picks a mood and sends it.
  function reportInstead(text?: string) {
    if (text) setDraft(text);
    setIntent(undefined);
    setReference(undefined);
    setFollowUp(undefined);
    setFailure('');
    setPanel(undefined);
  }
  const answerFollowUp = (text: string) =>
    ask({ intent: 'Investigate', text, followUpTo: followUp });
  // Attaching a case without picking a prompt is still a question about that case.
  const asking = !!intent || !!reference;

  async function submit() {
    if (!data || !draft.trim() || locked.current) return;
    if (asking && !uncertain)
      return ask({ intent: intent ?? 'Advice', text: draft.trim(), mood, reference });
    if (mood === undefined) return;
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
  return {
    data,
    demoTasks,
    missionCount:
      (data?.missions.filter((m) => m.active).length ?? 0) + (connected ? 0 : demoTasks.length),
    caseLog: connected
      ? (data?.history ?? [])
      : [...dailyLog, ...(data?.history ?? [])].sort((a, b) =>
          (b.at ?? '').localeCompare(a.at ?? ''),
        ),
    roster: connected ? (data?.members ?? []) : [...(data?.members ?? []), ...custom],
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
    reference,
    setReference,
    draft,
    setDraft,
    mood,
    setMood,
    pending,
    uncertain,
    reply,
    answer,
    accepted,
    acceptMission,
    followUp,
    skipFollowUp: () => {
      setFollowUp(undefined);
      setFailure('');
    },
    answerFollowUp,
    asked,
    countReport: service.count && countReport,
    reportInstead,
    asking,
    submit,
    failure,
    connected,
    visitorAvailable,
    visitorActive,
    changeVisitorKey,
    modeLabel: visitorActive ? 'xKiro AI · Session only' : labels[service.mode],
    active: data?.missions.filter((m) => m.active) ?? [],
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
  return <AccountSession key={props.account?.userId ?? 'guest'} {...props} />;
}
function AccountSession({ children, service, account }: SessionProps) {
  const [source] = useState(() => service ?? configuredService(account));
  const value = useSessionState(source, account?.userId ?? 'guest');
  return <Session.Provider value={value}>{children}</Session.Provider>;
}
