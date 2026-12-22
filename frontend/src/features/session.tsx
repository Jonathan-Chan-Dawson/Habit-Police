import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';
import { configuredService } from '@/services/config';
import type { Account } from '@/services/auth';
import { explain, Unconfirmed } from '@/services/connected';
import { visitorReport, VisitorError } from '@/services/visitor';
import type { Mood, OfficerResponse, PrecinctService, Receipt, Snapshot } from '@/services/precinct';

export const sections = ['Missions', 'Police Report', 'Case History'] as const;
export type Panel = (typeof sections)[number] | 'Menu' | 'Reaction' | 'Demo & AI';
const labels = {
  demo: 'Demo · Session only',
  test: 'Local API · Mock model',
  local: 'Local API · AI analysis',
  shared: 'Connected · AI analysis',
};

function useSessionState(service: PrecinctService) {
  const [data, setData] = useState<Snapshot>();
  const [error, setError] = useState('');
  const [panel, setPanel] = useState<Panel>();
  const [still, setStill] = useState(false);
  const [systemStill, setSystemStill] = useState(true);
  const [suggestions, setSuggestions] = useState(true);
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

  function receive({ reports, response, members, missions, history }: Receipt) {
    // The POST supplies events once. Reloading history must never replay a promotion.
    setData(
      (old) =>
        old && {
          ...old,
          reports,
          missions: missions ?? old.missions,
          history: history ?? old.history,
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
    error,
    reload: () => {
      setError('');
      retry((n) => n + 1);
    },
    panel,
    setPanel,
    still,
    setStill,
    motion: !still && !systemStill,
    suggestions,
    setSuggestions,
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
  const value = useSessionState(source);
  return <Session.Provider value={value}>{children}</Session.Provider>;
}
