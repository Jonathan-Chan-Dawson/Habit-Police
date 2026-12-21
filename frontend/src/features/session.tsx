import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';
import { demo } from '@/services/demo';
import type { Snapshot, PrecinctService } from '@/services/precinct';

export const sections = ['Missions', 'Police Report', 'Case History'] as const;
export type Panel = (typeof sections)[number] | 'Menu' | 'Reaction';
function useSessionState(service: PrecinctService) {
  const [data, setData] = useState<Snapshot>();
  const [error, setError] = useState(false);
  const [panel, setPanel] = useState<Panel>();
  const [still, setStill] = useState(false);
  const [systemStill, setSystemStill] = useState(true);
  const [suggestions, setSuggestions] = useState(true);
  const [draft, setDraft] = useState('');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    // An OS preference always overrides the in-app animation setting.
    AccessibilityInfo.isReduceMotionEnabled().then(setSystemStill);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystemStill);
    return () => sub.remove();
  }, []);
  useEffect(() => {
    let current = true;
    service.load().then(
      (result) => {
        if (current) setData(result);
      },
      () => {
        if (current) setError(true);
      },
    );
    return () => {
      current = false;
    };
  }, [service, attempt]);
  async function log(text: string) {
    const report = await service.log(text);
    setData((old) => old && { ...old, reports: [report, ...old.reports] });
    setDraft('');
    setPanel('Reaction');
  }
  return {
    data,
    error,
    reload: () => {
      setError(false);
      retry((n) => n + 1);
    },
    log,
    panel,
    setPanel,
    still,
    setStill,
    motion: !still && !systemStill,
    suggestions,
    setSuggestions,
    draft,
    setDraft,
    active: data?.missions.filter((m) => m.active) ?? [],
  };
}
const Session = createContext<ReturnType<typeof useSessionState> | null>(null);
export function useSession() {
  const value = useContext(Session);
  if (!value) throw Error('SessionProvider missing');
  return value;
}
// Swap the service here once the team agrees on payloads.
export function SessionProvider({
  children,
  service = demo,
}: {
  children: ReactNode;
  service?: PrecinctService;
}) {
  const value = useSessionState(service);
  return <Session.Provider value={value}>{children}</Session.Provider>;
}
