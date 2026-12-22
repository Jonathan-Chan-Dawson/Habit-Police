import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';
import { configuredService } from '@/services/config';
import type { Account } from '@/services/auth';
import { explain, Unconfirmed } from '@/services/connected';
import { visitorReport, VisitorError } from '@/services/visitor';
import { defaults, loadPreferences, savePreferences, type Preferences } from '@/services/preferences';
import type {
  Member,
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
export type Panel = (typeof sections)[number] | 'Menu' | 'Reaction' | 'Demo & AI';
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
  const [mood, setMood] = useState<Mood>();
  const [reply, setReply] = useState<OfficerResponse>();
  const [failure, setFailure] = useState('');
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState<Unconfirmed>();
  const [attempt, retry] = useState(0);
  const locked = useRef(false);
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
  const acting = useRef(false);
  const [caseFailure, setCaseFailure] = useState<{ id: string; text: string }>();
  const [discovered, setDiscovered] = useState<Record<string, Member>>({});
  const [outcome, setOutcome] = useState<{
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
    if (acting.current) return;
    acting.current = true;
    setBusy(id);
    setCaseFailure(undefined);
    try {
      await action();
    } catch (err) {
      setCaseFailure({ id, text: explain(err, 'case') });
    } finally {
      acting.current = false;
      setBusy(undefined);
    }
  }
  const { cases } = service;
  const promote = (leadId: string) =>
    act(leadId, async () => {
      if (!cases) return;
      const { member, ...rest } = await cases.promote(leadId);
      refresh(rest);
      setDiscovered((old) => ({ ...old, [leadId]: member }));
    });
  const dismiss = (leadId: string) =>
    act(leadId, async () => {
      if (!cases) return;
      refresh(await cases.dismiss(leadId));
      setReply((old) => old && { ...old, leads: old.leads.filter((l) => l.id !== leadId) });
    });
  const startMission = (id: string) =>
    act(id, async () => {
      if (!cases) return;
      const started = await cases.start(id);
      setData(
        (old) =>
          old && { ...old, missions: old.missions.map((m) => (m.id === id ? started : m)) },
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
        missions: rest.missions ?? [
          ...(next ? [next] : []),
          ...(data?.missions.map((m) => (m.id === id ? { ...m, active: false, result } : m)) ?? []),
        ],
      });
      setOutcome({ title: mission.title, memberId: mission.memberId, result, updates });
    });

  function receive({ reports, response, members, missions, history, leads }: Receipt) {
    // The POST supplies events once. Reloading history must never replay a promotion.
    setData(
      (old) =>
        old && {
          ...old,
          reports,
          missions: missions ?? old.missions,
          history: history ?? old.history,
          leads: leads ?? [...response.leads, ...old.leads],
          members:
            members ??
            old.members.map((m) => response.updates.find((u) => u.member.id === m.id)?.member ?? m),
        },
    );
    setReply(response);
    setUncertain(undefined);
    setDraft('');
    setMood(undefined);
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
  return {
    data,
    cases,
    busy,
    caseFailure,
    discovered,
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
