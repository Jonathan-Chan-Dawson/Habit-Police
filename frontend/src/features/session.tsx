import { minimalThemes, resolveTheme } from '@/constants/minimal';
import { MinimalPalette } from '@/components/themed';
import { practicedOn, practiceOnce, currentLevel, undoPractice, useDemoRevision } from './academy/demo-progress';
import { assignmentsOn, dailyProgress, agendaFor } from './agenda/schedule';
import { achieved, changePace, goalFor, jailCheckIn, paceFor, record, type Goal, type Pace } from './agenda/model';
import { useDaily } from './agenda/use-daily';
import { reconcileSteps, routinesOn, saveRoutine, type Routine, type Routines } from './agenda/routines';
import { focusMission, focusReviewLabel, missionTimeOffer, resolveFocusConflict, timerOffsets, type Focus } from './agenda/focus';
import { backup, personalOnly, WorkspaceConflict, type Backup, type Workspace } from '@/services/workspace';
import { useCloud } from './agenda/use-cloud';
import { same } from '@/services/planner-sync';
import { useReminders } from './agenda/use-reminders';
import { useEncounterClock } from './hq/encounter-clock';
import { router, usePathname } from 'expo-router';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { hasRunningTimer } from '@/services/timer';
import { rememberOpening } from './hq/opening';
import { progressCue, usePrecinctAudio } from '@/services/audio';
import { AccessibilityInfo, AppState, useColorScheme, type View } from 'react-native';
import {
  localDay,
  shiftGroup,
  available,
  missionDue,
  savePlan,
  changeAttempt,
  type Change,
} from '@/services/attempt';
import { getJailCaseStage, completeJailMission, useJailEvents } from './jail/mission-state';
import { checkInCue } from './characters/everyday-actions';
import { practiceRank } from './characters/case-notice';
import { addCustomMember, useCustomMembers } from './characters/custom-members';
import { configuredService } from '@/services/config';
import type { Account } from '@/services/auth';
import { explain, Unconfirmed, newKey } from '@/services/connected';
import { caseFile } from '@/services/chat';
import { useBeanChat } from './chat/use-bean-chat';
import { openJudge, visitorChat, visitorGuide, visitorReport, VisitorError } from '@/services/visitor';
import {
  defaults,
  loadPreferences,
  readMemory,
  writeMemory,
  readChat,
  writeChat,
  savePreferences,
  type Preferences,
  loadWorkspace,
  saveWorkspace,
} from '@/services/preferences';
import type {
  ManualCharacter,
  Member,
  CaseEvent,
  Suspect,
  Mission,
  Plan,
  Intent,
  BeanTurn,
  DraftReference,
  MissionResult,
  MissionControl,
  Mood,
  OfficerResponse,
  PrecinctService,
  Receipt,
  Refresh,
  Snapshot,
  Update,
} from '@/services/precinct';
import { onFile } from '@/services/guidance';

export const sections = ['Missions', 'Police Report', 'Case History'] as const;
export type Panel =
  | import('./settings/quick-settings').QuickSetting
  | (typeof sections)[number]
  | 'Mission'
  | 'Mission editor'
  | 'Menu'
  | 'Dev tools'
  | 'Discovery'
  | 'Reaction'
  | 'Demo & AI'
  | 'Officer Hotline'
  | 'Bean chat'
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
  const [previewEntrance, setPreviewEntrance] = useState<string>();
  const [testDays, setTestDays] = useState(0);
  // The menu outlives its row when a filter or a calendar change moves the habit.
  const [panel, changePanel] = useState<Panel>();
  // Chat style overlays HQ. Replacing the current panel would unmount the exchange.
  const [choosingStyle, setChoosingStyle] = useState(false);
  const backToChat = useRef(false);
  // Return from attachments without sending the draft.
  function setPanel(next?: Panel) {
    setChoosingStyle(false);
    const picker = next === 'Context';
    if (!next && backToChat.current) next = 'Bean chat';
    backToChat.current = picker && (panel === 'Conversation' || panel === 'Bean chat');
    changePanel(next);
  }
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [preferenceError, setPreferenceError] = useState(false);
  const [preferences, setPreferences] = useState<Preferences>(defaults);
  const { still, suggestions } = preferences;
  const [systemStill, setSystemStill] = useState(true);
  const [draft, setDraft] = useState('');
  const path = usePathname();
  const [confirmation, setConfirmation] = useState<{ path: string; text: string }>();
  function confirmChange(text: string) {
    setConfirmation({ path, text });
  }
  useEffect(() => {
    if (!confirmation) return;
    const timer = setTimeout(() => setConfirmation(undefined), 2800);
    return () => clearTimeout(timer);
  }, [confirmation]);
  const quiet = preferences.viewMode !== 'Detective';
  const themeName = resolveTheme(preferences.minimalColor, useColorScheme());
  const appearance = {
    themeName,
    layout: quiet ? preferences.minimalLayout : preferences.detectiveLayout,
    minimal: quiet,
    portraits: !quiet || !!preferences.minimalPortraits,
    names: !quiet || !!preferences.minimalNames,
    showXP: !quiet || !!preferences.minimalXP,
    backgrounds: !quiet || !!preferences.minimalBackgrounds,
    background: minimalThemes[themeName].bg,
  };
  // Capture the launch route once. Tab changes and returning from another screen never rearm it.
  const hqBean = useRef<React.ComponentRef<typeof View>>(null);
  const [launching, setLaunching] = useState(path === '/');
  const { cue, withClick, stopAlarmSound } = usePrecinctAudio(
    quiet && !preferences.minimalAudio ? { ...preferences, effects: 0 } : preferences,
    (quiet && !preferences.minimalAudio) || launching || path === '/welcome',
  );
  const chatOwner = service.mode + ':' + owner;
  const encounters = useEncounterClock(chatOwner);
  const [savedChat, setSavedChat] = useState<BeanTurn[]>();
  const [chatError, setChatError] = useState('');
  useEffect(() => {
    if (!service.guide) return;
    let current = true;
    readChat(chatOwner).then(
      (turns) => {
        if (current) setSavedChat(turns);
      },
      () => {
        if (current) setChatError('Could not load the saved chat.');
      },
    );
    return () => {
      current = false;
    };
  }, [chatOwner, service]);
  async function saveChat(turns?: BeanTurn[]) {
    try {
      await writeChat(chatOwner, turns);
      setSavedChat(turns);
      setChatError('');
    } catch {
      setChatError('Could not update the saved chat. Check device storage.');
    }
  }
  const [thread, setThread] = useState<BeanTurn[]>([]);
  const [intent, setIntent] = useState<Intent | undefined>('General');
  const [orders, setOrders] = useState<Record<string, string>>({});
  const [reviews, setReviews] = useState<Record<string, { status: string; correction?: string }>>(
    {},
  );
  const memoryOwner =
    service.mode === 'local'
      ? chatOwner + ':' + process.env.EXPO_PUBLIC_API_URL
      : service.mode === 'shared' && owner !== 'guest'
        ? chatOwner
        : undefined;
  const [memoryReady, readyMemory] = useState(false);
  const [memoryError, failMemory] = useState(false);
  useEffect(() => {
    if (!memoryOwner) return;
    let current = true;
    readMemory(memoryOwner).then(
      (saved) => {
        if (!current) return;
        if (saved) {
          setOrders((newer) => ({ ...saved.orders, ...newer }));
          setReviews((newer) => ({ ...saved.reviews, ...newer }));
        }
        readyMemory(true);
      },
      () => {
        if (current) failMemory(true);
      },
    );
    return () => {
      current = false;
    };
  }, [memoryOwner]);
  useEffect(() => {
    if (!memoryReady || !memoryOwner) return;
    let current = true;
    writeMemory(memoryOwner, { orders, reviews }).then(
      () => {
        if (current) failMemory(false);
      },
      () => {
        if (current) failMemory(true);
      },
    );
    return () => {
      current = false;
    };
  }, [memoryReady, memoryOwner, orders, reviews]);
  const [references, setReferences] = useState<DraftReference[]>([]);
  const [origin, setOrigin] = useState<{ id: string; tab: string; name: string }>();
  function clearDraft(keepChat = false) {
    if (!keepChat) setThread([]);
    setDraft('');
    setReferences([]);
    setIntent('General');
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
  // Wake the agenda once at local midnight, even with no timer running.
  const today = new Date(now);
  today.setDate(today.getDate() + testDays);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') tick(Date.now());
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const timer = setTimeout(() => tick(Date.now()), Math.max(1, +midnight - Date.now()));
    return () => clearTimeout(timer);
  }, [now]);
  const [focus, setFocus] = useState<Focus>();
  const missions = [...plans, ...(data?.missions ?? []), ...(focus ? [focusMission(focus)] : [])];
  const nextDue = Math.min(
    ...missions
      .filter((m) => m.active)
      .map(missionDue)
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
  const active = missions.filter((m) => available(m));
  const [workingSteps, setWorkingSteps] = useState<Record<string, string[]>>({});
  const [checks, setChecks] = useState<Record<string, number[]>>({});
  const [offsets, setOffsets] = useState<Record<string, number>>({});
  useEffect(() => {
    const resolved = focus && resolveFocusConflict(focus, [...plans, ...(data?.missions ?? [])], offsets);
    if (!resolved || resolved === focus) return;
    const pause = setTimeout(() => setFocus(current => current === focus ? resolved : current), 0);
    return () => clearTimeout(pause);
  }, [focus, plans, data, offsets]);
  useDemoRevision();
  const daily = useDaily(today, preferences.sunday, service.mode !== 'demo', (id) => encounters.signal('practice', id), cue);
  const { journal, setJournal, pins, setPins, starts, setStarts, weekdays, setWeekdays, notes, setNotes,
    watchDaily, configure, logAmount, week, weeklyDone, annotate, storageError, storageFailed } = daily;
  const [hydrated, hydrate] = useState(false);
  const [routines, setRoutines] = useState<Routines>({});
  // Demo recruits disappear on reload. Keep the original task in local storage.
  const [demoOriginals, rememberOriginals] = useState<Routines>({});
  const [reminderTimes, setReminderTimes] = useState<Record<string, string>>({});
  const [savedWorkspace, setSavedWorkspace] = useState<Workspace>();
  const [cloudBase, setCloudBase] = useState<Backup>();
  const [conflict, setConflict] = useState(false);
  const [storageRetry, retryStorage] = useState(0);
  const [selectedMission, selectMission] = useState<string>();
  const selected = missions.find((m) => m.id === selectedMission);
  function openMission(id: string) {
    selectMission(id);
    setPanel('Mission');
  }
  useEffect(() => {
    if (hydrated) return;
    let live = true;
    loadWorkspace(chatOwner)
      .then((saved) => {
        if (!live) return;
        hydrate(true);
        if (!saved) return;
        setRoutines(saved.routines);
        setCloudBase(saved.cloudBase);
        setFocus(saved.focus);
        setReminderTimes(saved.reminderTimes);
        const restored = saved.journal;
        if (restored) setJournal(initial => ({ ...restored, goals: { ...initial.goals, ...restored.goals } }));
        setPins((old) => Array.from(new Set([...saved.pins, ...old])));
        setStarts((old) => ({ ...saved.starts, ...old }));
        setWeekdays((old) => ({ ...saved.weekdays, ...old }));
        setNotes((old) => ({ ...saved.notes, ...old }));
        setWorkingSteps((old) => ({ ...saved.steps, ...old }));
        setChecks((old) => ({ ...saved.checks, ...old }));
        setOffsets((old) => ({ ...saved.offsets, ...old }));
      })
      .catch(() => {
        // Never save a fresh, empty workspace over a journal we couldn't read.
        if (live) storageFailed(true);
      });
    return () => {
      live = false;
    };
  }, [chatOwner, hydrated, storageRetry, setJournal, setPins, setNotes, setStarts, setWeekdays, storageFailed]);
  const workspace = useMemo(() => {
    if (!hydrated) return;
    // An unavailable server must not erase a connected player's timer and checklist state.
    const ids = new Set(data?.missions.filter((m) => m.active).map((m) => m.id));
    const snapshot = {
      cloudBase,
      reminderTimes,
      journal,
      routines,
      focus,
      pins,
      starts,
      weekdays,
      notes,
      steps: !data ? workingSteps : Object.fromEntries(Object.entries(workingSteps).filter(([id]) => ids.has(id))),
      checks: !data ? checks : Object.fromEntries(Object.entries(checks).filter(([id]) => ids.has(id))),
      offsets: !data ? offsets : Object.fromEntries(Object.entries(offsets).filter(([id]) => ids.has(id))),
    };
    return service.mode === 'demo' ? personalOnly({ ...snapshot, routines: { ...routines, ...demoOriginals } }) : snapshot;
  }, [cloudBase, demoOriginals, reminderTimes, journal, routines, focus, pins, starts, weekdays, notes, hydrated, data, workingSteps, checks, offsets, service.mode]);
  useEffect(() => {
    if (!workspace) return;
    let current = true;
    void saveWorkspace(chatOwner, workspace).then(() => {
      if (!current) return;
      storageFailed(false);
      setConflict(false);
      setSavedWorkspace(workspace);
    }, error => {
      if (!current) return;
      setConflict(error instanceof WorkspaceConflict);
      storageFailed(true);
    });
    return () => { current = false; };
  }, [workspace, chatOwner, storageFailed, storageRetry]);
  const displayOffsets = timerOffsets(focus, offsets);
  const running = active.find(m => hasRunningTimer(m, displayOffsets));
  // A single waking timeout avoids rerendering every tab once a second.
  const featured =
    running ??
    active.find((m) => m.id.startsWith('focus:')) ??
    active.find((m) => m.startedAt && !m.minutes && !m.pausedAt && !m.local?.pausedAt) ??
    active.find((m) => m.startedAt);
  const [alarm, setAlarm] = useState<{ id: string; title: string }>();
  const deadline = running?.startedAt
    ? Date.parse(running.startedAt) + (running.minutes * 60 + (displayOffsets[running.id] ?? 0)) * 1000
    : 0;
  useEffect(() => {
    if (!deadline) return;
    const timeout = setTimeout(
      () => {
        tick(Date.now());
        if (preferences.timerAlarm && running?.title) setAlarm({ id: running.id, title: running.title });
      },
      Math.max(0, deadline - Date.now() + 10),
    );
    return () => clearTimeout(timeout);
  }, [deadline, running?.id, running?.title, preferences.timerAlarm]);
  const approval = useRef('');
  function editPlan(draft: Plan) {
    approval.current = newKey();
    setCaseFailure(undefined);
    setEditor(draft);
    setDiscard(false);
    setPicking(false);
    setPanel('Mission editor');
  }
  function storePlan(plan: Plan, start: boolean, proposalKey?: string) {
    if (!plan.objective.trim() || locked.current || uncertain || (start && plan.minutes && running))
      return;
    if (cases?.approve && !plan.id) {
      const save = cases.approve;
      const key = proposalKey ?? approval.current;
      return act('approve', async () => {
        const mission = await save(plan, start, key);
        if (proposalKey)
          setThread((old) =>
            old.map((t, i) => (i === old.length - 1 ? { ...t, acceptedId: mission.id } : t)),
          );
        cue(start ? 'start' : 'tick');
        setData(
          (old) =>
            old && {
              ...old,
              missions: [mission, ...old.missions.filter((m) => m.id !== mission.id)],
            },
        );
        setEditor(undefined);
        if (start) openMission(mission.id);
        else setPanel('Missions');
        setOutcome(undefined);
      });
    }
    const id = plan.id ?? 'local-' + ++serial.current;
    cue(start ? 'start' : 'tick');
    const saved = savePlan(plan, id, start, new Date().toISOString());
    updatePlans((old) => [saved, ...old.filter((m) => m.id !== id)]);
    setEditor(undefined);
    if (start) openMission(id);
    else setPanel('Missions');
    setOutcome(undefined);
  }
  function changeLocal(m: Mission, change: Change, finishedAt?: number) {
    if (!m.local || !m.active || locked.current || uncertain) return;
    if ((change.action === 'start' || change.action === 'resume') && m.minutes && running) return;
    const updated = changeAttempt(m, change, new Date().toISOString());
    if (updated === m) return;
    if (change.action === 'start' || change.action === 'resume') openMission(m.id);
    if (panel === 'Mission' && !updated.active) setPanel('Missions');
    updatePlans((old) => old.map((item) => (item.id === m.id && item.active ? updated : item)));
    if (change.action === 'finish' && !updated.active) {
      let sound: 'tick' | 'worked' | 'lock' | 'badge' | 'promotion' =
        change.result === 'worked' ? 'worked' : 'tick';
      const primary = roster.find((member) => member.id === m.memberId);
      if (!connected && change.result === 'worked' && primary?.kind === 'academy' && primary.source === 'demo') {
        const before = currentLevel(primary.id, primary.level);
        const credit = practiceOnce(primary.id, primary, true);
        if (credit && credit.level > before) sound = 'promotion';
      }
      if (!connected && m.local.plan.daily) {
        const suspect = roster.find((member) => member.id === m.memberId);
        completeJailMission(m.memberId, m.id, {
          title: m.title,
          date: 'Today',
          note: change.note || 'Attempt recorded.',
          difficulty: change.difficulty ?? 0,
          better: change.result ?? 'Unrated',
        });
        if (suspect?.kind === 'jail') {
          const stage = getJailCaseStage(suspect.id, suspect.stage);
          if (stage !== suspect.stage) sound = stage === 'Closed' ? 'badge' : 'lock';
        }
      }
      cue(sound);
      if (change.result)
        encounters.signal(change.result === 'worked' ? 'win' : 'retry', m.memberId);
      if (change.result)
        setOutcome({
          id: m.id,
          title: m.title,
          memberId: m.memberId,
          result: change.result,
          time: finishedAt ? missionTimeOffer(m, roster, journal, offsets[m.id] ?? 0, finishedAt) : undefined,
          updates: [],
        });
    } else {
      cue(change.action === 'pause' || change.action === 'cancel' ? 'pause' : 'start');
    }
  }
  const dailyLog = useJailEvents();
  const custom = useCustomMembers();
  const connected = service.mode !== 'demo';
  const visitorAvailable = !connected && process.env.EXPO_PUBLIC_VISITOR_AI === '1';
  // Keep the key out of context, persisted storage, URLs and report history.
  const visitorKey = useRef<string | null>('');
  const [visitorMode, setVisitorMode] = useState<'demo' | 'configured' | 'personal' | 'judge'>(
    'demo',
  );
  const visitorActive = visitorMode !== 'demo';
  const [judgeStatus, setJudgeStatus] = useState<'off' | 'checking' | 'ready' | 'failed'>('off');
  const invited = judgeStatus === 'ready';
  const [judgePrompt, setJudgePrompt] = useState(false);
  const [remaining, setRemaining] = useState<number>();
  const judgeRequest = useRef<AbortController | null>(null);
  const checkJudge = useCallback(() => {
    const pass = new URLSearchParams(window.location.hash.slice(1)).get('judge') ?? '';
    judgeRequest.current?.abort();
    const request = new AbortController();
    judgeRequest.current = request;
    setJudgeStatus('checking');
    const timeout = setTimeout(() => request.abort(), 12000);
    openJudge(/^[a-f0-9]{64}$/.test(pass) ? pass : '', fetch, request.signal)
      .catch(() => false)
      .then((ok) => {
        clearTimeout(timeout);
        if (judgeRequest.current !== request) return;
        setJudgeStatus(ok ? 'ready' : 'failed');
        // Navigation can drop the fragment. Only the signed server cookie grants access.
        if (ok) {
          try {
            window.sessionStorage.setItem('judgeLaunch', '1');
          } catch {
            /* Storage disabled */
          }
        }
      });
  }, []);
  useEffect(() => {
    if (!visitorAvailable || typeof window === 'undefined' || !window.location) return;
    function launch(event?: Event) {
      let resume = false;
      if (!event) {
        try {
          const nav = window.performance.getEntriesByType(
            'navigation',
          )[0] as PerformanceNavigationTiming;
          resume = nav?.type === 'reload' && window.sessionStorage.getItem('judgeLaunch') === '1';
          if (!resume) window.sessionStorage.removeItem('judgeLaunch');
        } catch {
          /* The invitation still works without storage. */
        }
      }
      if (!resume && !new URLSearchParams(window.location.hash.slice(1)).has('judge')) return;
      setJudgePrompt(true);
      checkJudge();
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) launch(event);
    }
    launch();
    window.addEventListener('hashchange', launch);
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('hashchange', launch);
      window.removeEventListener('pageshow', restore);
      judgeRequest.current?.abort();
      judgeRequest.current = null;
    };
  }, [visitorAvailable, checkJudge]);

  // Queue once per launch, independently of network timing and the welcome animation.
  useEffect(() => {
    if (!judgePrompt || launching || (panel && panel !== 'Demo & AI')) return;
    const frame = requestAnimationFrame(() => {
      setJudgePrompt(false);
      changePanel('Demo & AI');
    });
    return () => cancelAnimationFrame(frame);
  }, [judgePrompt, launching, panel]);

  // A stable callback prevents quota updates from replaying an in-flight conversation.
  const guideVisitor = useCallback(
    (input: Parameters<typeof visitorGuide>[1], signal: AbortSignal) =>
      visitorGuide(visitorKey.current ?? '', input, signal, setRemaining),
    [setRemaining],
  );
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setSystemStill);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystemStill);
    return () => sub.remove();
  }, []);
  useEffect(() => {
    let current = true;
    loadPreferences(owner).then((saved) => {
      if (!current) return;
      setPreferences(saved);
      if (saved.viewMode !== 'Detective') setLaunching(false);
      setPreferencesReady(true);
    });
    return () => {
      current = false;
    };
  }, [owner]);
  const prefer = useCallback((change: Partial<Preferences>) => {
    const next = { ...preferences, ...change };
    setPreferences(next);
    void savePreferences(owner, next).then(() => setPreferenceError(false), () => setPreferenceError(true));
  }, [owner, preferences]);

  // Establish the existing roster silently. Only additions get an individual invitation.
  const knownProfiles = useRef<Set<string> | undefined>(undefined);
  useEffect(() => {
    if (!preferencesReady || !data) return;
    const current = new Set(data.members.map(m => m.id));
    if (!connected) custom.forEach(m => current.add(m.id));
    const previous = knownProfiles.current;
    knownProfiles.current = current;
    const additions = previous ? [...current].filter(id => !previous.has(id)) : [];
    if (!additions.length) return;
    const pending = preferences.unopenedProfiles.filter(id => current.has(id));
    prefer({ unopenedProfiles: [...new Set([...pending, ...additions])] });
  }, [connected, custom, data, preferencesReady, preferences.unopenedProfiles, prefer]);

  function changeView(viewMode: Preferences['viewMode']) {
    if (preferences.viewMode === viewMode) return;
    setLaunching(false);
    prefer({ viewMode, coaching: preferences.coaching ?? preferences.viewMode === 'Coach' });
  }
  useEffect(() => {
    let current = true;
    service.load().then(
      (snapshot) => {
        if (current) {
          setData(snapshot);
          setError('');
        }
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

  const [caseFailure, setCaseFailure] = useState<{ id: string; text: string }>();
  const [reveal, setReveal] = useState<Member>();
  const [discovered, setDiscovered] = useState<Record<string, Member>>({});
  const [outcome, setOutcome] = useState<{
    id: string;
    title: string;
    memberId: string;
    result: MissionResult;
    time?: ReturnType<typeof missionTimeOffer>;
    updates: Update[];
  }>();
  // A level boundary can be crossed without a rank event, even after a streak gap.
  function levelCue(members?: Member[]) {
    const advanced = members?.some((m) => {
      if (m.kind !== 'academy' || m.source !== 'server' || !m.practiceDays) return false;
      const old = data?.members.find((item) => item.id === m.id);
      return old?.kind === 'academy' && old.source === 'server' && old.practiceDays !== undefined &&
        Math.floor(m.practiceDays / 4) > Math.floor(old.practiceDays / 4);
    });
    return advanced ? 'promotion' as const : undefined;
  }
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
    if (locked.current) return false;
    if (uncertain) {
      setCaseFailure({ id, text: 'Finish the pending report at HQ first.' });
      return false;
    }
    locked.current = true;
    setBusy(id);
    setCaseFailure(undefined);
    try {
      await action();
      return true;
    } catch (err) {
      setCaseFailure({ id, text: explain(err, 'case') });
      if (connected) retry((n) => n + 1);
      return false;
    } finally {
      locked.current = false;
      setBusy(undefined);
    }
  }
  const { cases } = service;
  function showDiscovery(member: Member) {
    cue(member.kind === 'academy' ? 'promotion' : 'badge');
    rememberOpening(chatOwner, [], member.kind === 'academy' ? 'dawn' : 'desk');
    encounters.signal('arrival', member.id);
    setReveal(member);
    router.navigate('/');
    setPanel('Discovery');
  }
  function dismissOffer(habit: string) {
    setReply((old) => old && { ...old, offers: old.offers?.filter((o) => o.habit !== habit) });
  }
  async function createCharacter(body: ManualCharacter, daily?: number[], goal?: Goal, start?: string) {
    let saved: string | undefined;
    await act('create-character', async () => {
      if (!connected && visitorActive) {
        const kind = body.kind === 'suspect' ? 'jail' : 'academy';
        if (
          roster.some((m) => m.kind === kind && m.habit.toLowerCase() === body.habit.toLowerCase())
        )
          return;
        const member = addCustomMember({
          kind,
          habit: body.habit,
          name: body.name,
          portrait: body.portrait_key,
          checkInLabel: body.check_in_label ?? undefined,
        });
        dismissOffer(body.habit);
        saved = member.id;
        if (daily) watchDaily(member.id, daily, goal, start);
        else showDiscovery(member);
        return;
      }
      if (!cases?.createCharacter) return;
      const member = await cases.createCharacter(body);
      setData(
        (old) =>
          old && {
            ...old,
            members: [member, ...old.members.filter((m) => m.id !== member.id)],
            leads: old.leads.filter((l) => l.id !== member.leadId),
          },
      );
      setReply((old) => old && { ...old, leads: old.leads.filter((l) => l.id !== member.leadId) });
      saved = member.id;
      if (daily) {
        watchDaily(member.id, daily, goal, start);
        cue('watch');
      } else showDiscovery(member);
    });
    return saved;
  }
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
      if (panel === 'Reaction') {
        rememberOpening(chatOwner, [], member.kind === 'academy' ? 'dawn' : 'desk');
        cue(member.kind === 'academy' ? 'promotion' : 'badge');
      } else showDiscovery(member);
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
  const controlMission = (id: string, action: MissionControl) =>
    act(id, async () => {
      if (!cases?.control) return;
      const { mission: updated, history } = await cases.control(id, action);
      if (action === 'resume') openMission(id);
      if (!updated.active && panel === 'Mission') setPanel('Missions');
      cue(action === 'resume' ? 'start' : 'pause');
      setData(
        (old) =>
          old && {
            ...old,
            history: history ?? old.history,
            missions: old.missions.map((m) => (m.id === id ? updated : m)),
          },
      );
    });
  const startMission = (id: string) =>
    act(id, async () => {
      if (!cases) return;
      if (running && data?.missions.find((m) => m.id === id)?.minutes)
        throw new Error('Timer in progress');
      const started = await cases.start(id);
      openMission(id);
      cue('start');
      setOutcome(undefined);
      setData(
        (old) => old && { ...old, missions: old.missions.map((m) => (m.id === id ? started : m)) },
      );
    });
  const finishMission = (id: string, result: MissionResult, finishedAt?: number) =>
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
      rememberOpening(chatOwner, updates, result === 'worked' ? 'dawn' : undefined, 'mission');
      cue(progressCue(updates) ?? levelCue(rest.members) ?? (result === 'worked' ? 'worked' : 'tick'));
      if (panel === 'Mission') setPanel('Missions');
      encounters.signal(result === 'worked' ? 'win' : 'retry', mission.memberId);
      setOutcome({
        id, title: mission.title, memberId: mission.memberId, result, updates,
        time: finishedAt ? missionTimeOffer(mission, roster, journal, offsets[id] ?? 0, finishedAt) : undefined,
      });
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
    if (!response.flagged)
      cue(
        progressCue(response.updates) ?? levelCue(members) ??
          (response.leads.some((l) => l.kind === 'bad')
            ? 'clue'
            : response.leads.length
              ? 'worked'
              : 'reply'),
      );
    if (!response.flagged && response.counted !== false) {
      rememberOpening(chatOwner, response.updates);
      const member =
        response.updates[0]?.member ??
        (members ?? data?.members)?.find((m) => response.habits.some((h) => h.leadId === m.leadId));
      const win = response.missionsDone.find((m) => m.result === 'worked');
      encounters.signal(win ? 'win' : 'report', win?.memberId ?? member?.id);
    }
    const offers = response.offers?.filter(
      (offer) =>
        !onFile(roster, { kind: offer.kind === 'bad' ? 'suspect' : 'recruit', habit: offer.habit }),
    );
    setReply({ ...response, offers });
    setUncertain(undefined);
    clearDraft(true);
    setPanel('Reaction');
  }
  async function submit() {
    if (!data || !draft.trim() || locked.current) return;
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
      cue('file');
      const input = { text: draft.trim(), mood: mood ?? null, timezone };
      receive(
        visitorKey.current !== ''
          ? await visitorReport(visitorKey.current, input, data.reports, fetch, setRemaining)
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

  // Keep archived files resolvable for history, active missions and case updates.
  const [demoArchive, setDemoArchive] = useState<string[]>([]);
  async function archiveMember(member: Member, archived: boolean) {
    await act('roster-' + member.kind, async () => {
      if (connected) {
        if (!cases?.archiveCharacter) throw new Error('Archive unavailable');
        const updated = await cases.archiveCharacter(member.id, archived);
        setData(
          (old) =>
            old && { ...old, members: old.members.map((m) => (m.id === updated.id ? updated : m)) },
        );
      } else {
        setDemoArchive((old) =>
          archived ? [...old, member.id] : old.filter((id) => id !== member.id),
        );
      }
      if (archived) setPins((old) => old.filter((id) => id !== member.id));
      cue('tick');
    });
  }
  const roster: Member[] = connected
    ? [...(data?.members ?? [])]
    : [...(data?.members ?? []), ...custom].map((m) => {
        if (demoArchive.includes(m.id)) m = { ...m, archived: true };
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
  const chatVisitor: PrecinctService['chat'] = (input, signal) =>
    visitorChat(visitorKey.current ?? '', input, signal, setRemaining);
  const chat = useBeanChat(
    visitorMode === 'personal' || visitorMode === 'judge' ? chatVisitor : service.chat,
    () =>
      caseFile(
        roster.map((m) =>
          m.kind === 'academy' && m.source === 'demo'
            ? { ...m, level: currentLevel(m.id, m.level) }
            : m,
        ),
        missions,
        data?.leads ?? [],
      ),
    (onDevice) => {
      encounters.train();
      if (!onDevice) cue('reply');
    },
  );
  function changeVisitorKey(key: string | null) {
    if (!visitorAvailable || locked.current) return;
    if (key === 'judge' && (!invited || remaining === 0)) return;
    setThread([]);
    chat.reset();
    setReply((old) => (old?.offers?.length ? { ...old, offers: [] } : old));
    visitorKey.current = key;
    setVisitorMode(
      key === 'judge' ? 'judge' : key === null ? 'configured' : key ? 'personal' : 'demo',
    );
    setFailure('');
  }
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
    cue(missionId ? 'lock' : 'return');
    recordTransition((old) => {
      const current = old.find((e) => e.memberId === suspect.id);
      if (missionId ? current?.stage !== 'Jailbreak' : current?.stage === 'Jailbreak') return old;
      return [entry, ...old];
    });
    return entry.id;
  }
  const day = localDay(today);
  function status(m: Member) {
    if (m.kind === 'academy' && m.source === 'demo' && practicedOn(m.id, today)) return 'Practiced';
    // V3 servers expose combined credit only. Avoid offering a duplicate practice write.
    if (
      m.kind === 'academy' &&
      m.source === 'server' &&
      m.lastSeen === undefined &&
      m.lastPractice === day
    )
      return 'Credit earned';
    const note = notes[m.id]?.day === day ? notes[m.id].value : undefined;
    if (m.kind === 'jail') return jailCheckIn(journal.entries[day]?.[m.id], m.lastSeen === day, note);
    return m.lastSeen === day ? 'Practiced' : note;
  }
  // Undo only the local event created by this check-in. A recovery mission owns
  // its jailbreak once assigned, and the API has no reversal for filed reports.
  function canUndo(m: Member) {
    const value = status(m);
    if (!value) return false;
    if (value === 'Practiced') return m.kind === 'academy' && m.source === 'demo';
    if (value === 'Credit earned') return false;
    if (value !== 'It happened') return true;
    const note = notes[m.id];
    if (connected || note?.day !== day || note.value !== value) return false;
    const eventId = note.transitionId;
    return (
      !eventId ||
      (transitions.find((e) => e.memberId === m.id)?.id === eventId &&
        !plans.some((plan) => plan.local?.plan.recovery === eventId && !plan.local.cancelled))
    );
  }
  function undo(m: Member, replaceWith?: 'Avoided' | 'Close call' | null) {
    if (!canUndo(m)) return;
    if (status(m) === 'Practiced') {
      if (daily.promotion?.id === m.id) daily.announce(undefined);
      undoPractice(m.id);
      setJournal(old => record(old, day, m.id));
    } else {
      const note = notes[m.id]?.day === day ? notes[m.id] : undefined;
      if (note?.transitionId)
        recordTransition((old) => old.filter((e) => e.id !== note.transitionId));
      // Tapping a selected check-in clears it, even if it replaced an earlier note.
      annotate(m.id, replaceWith === undefined ? note?.prior?.value : replaceWith ?? undefined);
    }
    cue(checkInCue(replaceWith));
  }
  const logged = (m: Member) => {
    const e = journal.entries[day]?.[m.id];
    return achieved(e) || e?.note === 'Rest' || (!!status(m) && status(m) !== 'Small step');
  };
  const watched = roster.filter(
    (m) =>
      !m.archived &&
      ((pins.includes(m.id) && (!starts[m.id] || starts[m.id] <= day) && (!weeklyDone(m.id) || logged(m)) &&
        (!weekdays[m.id]?.length || weekdays[m.id].includes(today.getDay()))) ||
        status(m) === 'Small step'),
  );
  const recorded = roster.filter((m) => !m.archived && logged(m));
  const completed = missions.filter((m) => shiftGroup(m, today) === 'done');
  const due = missions.filter((m) => shiftGroup(m, today) === 'today');
  const personal = routinesOn(routines, journal, day, preferences.sunday);
  const reminders = useReminders(chatOwner, hydrated, routines, journal, preferences.sunday, {
    reminderTimes, setReminderTimes, pins, starts, weekdays, roster, missions, recorded, day,
  });
  const dailyRows = agendaFor({ date: day, today: day, routines, journal, sunday: preferences.sunday, roster, pins, weekdays, starts });
  const progress = dailyProgress(dailyRows, assignmentsOn(missions, day, day));
  const local = useMemo(() => {
    if (!service.planner || !workspace || workspace !== savedWorkspace || !preferencesReady || storageError) return;
    return backup.parse({ ...workspace, settings: preferences });
  }, [service.planner, workspace, savedWorkspace, preferencesReady, preferences, storageError]);
  const cloud = useCloud(service.planner, local, cloudBase, next => {
    setCloudBase(next);
    setJournal(next.journal);
    setRoutines(next.routines);
    setFocus(next.focus);
    setReminderTimes(next.reminderTimes);
    setPins(next.pins);
    setStarts(next.starts);
    setWeekdays(next.weekdays);
    setNotes(next.notes);
    setChecks(next.checks);
    setWorkingSteps(next.steps);
    setOffsets(next.offsets);
    const { viewMode, sunday, coachHiddenOn, grouping, groupLabels } = next.settings;
    if (viewMode !== preferences.viewMode || sunday !== preferences.sunday ||
        coachHiddenOn !== preferences.coachHiddenOn || grouping !== preferences.grouping ||
        !same(groupLabels, preferences.groupLabels)) {
      prefer({ viewMode, sunday, coachHiddenOn, grouping, groupLabels });
      if (viewMode !== 'Detective') setLaunching(false);
    }
  });
  const planner = {
    cloud, reminders,
    focusReviewLabel: focusReviewLabel(focus, journal),
    routines, personal, focus, setFocus, hydrated, saving: workspace !== savedWorkspace, preferenceError, conflict,
    retry: () => {
      if (preferenceError) prefer({});
      retryStorage(n => n + 1);
    },
    retireTask(item: Routine) {
      if (!connected) rememberOriginals(old => ({ ...old, [item.id]: routines[item.id] }));
      setRoutines(old => saveRoutine(old, { ...item, archived: true }, day));
    },
    save(item: Routine) {
      setJournal(old => reconcileSteps(old, day, routines[item.id]?.at(-1), item));
      setRoutines(old => saveRoutine(old, item, day));
    },
    log(item: Routine, date: string, amount: number, rest = false, checked?: number[]) {
      if (date > day) return;
      setJournal(old => record(old, date, item.id, {
        goal: old.entries[date]?.[item.id]?.goal ?? item.goal,
        amount: rest ? 0 : amount,
        checked,
        note: rest ? 'Rest' : undefined,
      }));
    },
  };
  const shift = {
    journal, configure, week, weeklyDone, storageError, logAmount,
    promotion: daily.promotion, dismissPromotion: () => daily.announce(undefined),
    goal: (id: string) => goalFor(journal, id, day),
    entry: (id: string) => journal.entries[day]?.[id],
    light: journal.light === day,
    pace: paceFor(journal, day),
    setPace: (pace: Pace) => setJournal(old => changePace(old, day, pace)),
    toggleLight: () => setJournal(old => changePace(old, day, old.light === day ? 'Regular' : 'Light')),
    markPractice: (id: string) => setJournal(old => record(old, day, id, { goal: goalFor(old, id, day), amount: 1 })),
    today,
    day,
    watched,
    completed,
    due,
    dailyRows,
    progress,
    canUndo,
    logPastCheckIn: daily.logPastCheckIn,
    undo,
    recorded,
    status,
    annotate,
    watchDaily,
    starts,
    weekdays,
    setWeekdays,
  };
  // Some saved attempts have no event (e.g. cancelled, or outside the loaded
  // history window). Keep them reachable in Dispatch without repeating a result.
  const history = [...(!connected ? dailyLog : []), ...(data?.history ?? [])];
  const reported = new Set(history.filter(e => e.mission).map(e => e.missionId));
  const log = [
    ...transitions,
    ...missions
      .filter(m => !m.active && !m.id.startsWith('focus:') && !reported.has(m.id))
      .map((m) => ({
        id: m.id,
        missionId: m.id,
        at: m.local?.endedAt,
        day: m.finishedOn,
        memberId: m.memberId,
        mission: true,
        summary: (m.cancelled || m.local?.cancelled ? 'Cancelled · ' : 'Completed · ') + m.title,
      })),
    ...history,
  ];
  return {
    cue,
    appearance,
    planner,
    changeView,
    confirmChange,
    confirmation: !panel && confirmation?.path === path ? confirmation.text : undefined,
    withClick,
    alarm,
    setAlarm,
    stopAlarmSound,
    shift,
    launching,
    chatOwner,
    hqBean,
    setLaunching,
    historyFilter,
    filterHistory,
    selectedEvent,
    selectEvent,
    data,
    missions,
    active,
    running,
    featured,
    editor,
    setEditor,
    editPlan,
    storePlan,
    changeLocal,
    picking,
    setPicking,
    discard,
    setDiscard,
    missionCount: new Set(active.filter(m => !m.id.startsWith('focus:')).map(m => m.id)).size,
    caseLog: [...new Map<string, CaseEvent>(log.map((e) => [e.id, e])).values()].sort((a, b) =>
      (b.at ?? '').localeCompare(a.at ?? ''),
    ),
    roster,
    onDuty: roster.filter((m) => !m.archived),
    archiveMember,
    pins,
    setPins,
    transitions,
    changeCase,
    workingSteps,
    setWorkingSteps,
    checks,
    setChecks,
    offsets: displayOffsets,
    setOffsets,
    selected,
    openMission,
    cases,
    busy,
    caseFailure,
    discovered,
    reveal,
    outcome,
    clearOutcome: () => setOutcome(undefined),
    applyMissionTime() {
      const offer = outcome?.time;
      if (!offer || offer.day > day) return;
      const member = roster.find(m => m.id === offer.id && !m.archived && m.kind === 'academy');
      const entry = journal.entries[offer.day]?.[offer.id];
      if (!member || entry?.note === 'Rest' || (entry?.amount ?? 0) !== offer.before ||
          goalFor(journal, offer.id, offer.day).unit !== 'Minutes') return;
      logAmount(member, offer.day, offer.before + offer.minutes);
      setOutcome(previous => previous === outcome ? { ...previous, time: undefined } : previous);
      confirmChange(member.habit + ' · ' + offer.minutes + ' min added');
    },
    createCharacter,
    showDiscovery,
    confirmPattern: (id: string) =>
      act(id, async () => {
        if (!cases?.confirmPattern) return;
        const ready = await cases.confirmPattern(id);
        setData((old) => old && { ...old, leads: old.leads.map((l) => (l.id === id ? ready : l)) });
        setReply((old) =>
          old && old.habits.some((h) => h.leadId === id)
            ? { ...old, leads: [ready, ...old.leads.filter((l) => l.id !== id)] }
            : old,
        );
        cue('clue');
      }),
    logPractice: (id: string, incident = false) =>
      act(id, async () => {
        if (!cases?.practice || !data) return;
        const { response, reports, ...rest } = await cases.practice(id, data.reports, incident);
        refresh(rest);
        setData((old) => old && { ...old, reports });
        if (!response.flagged) {
          const member = roster.find(m => m.id === id);
          if (member && !response.updates.length) confirmChange(member.habit + (incident ? ' · Sighting filed' : ' · Practice logged'));
          if (!incident) encounters.signal('practice', id);
          if (incident) annotate(id, 'It happened');
          else if (shift.goal(id).unit === 'Check') shift.markPractice(id);
          if (!rest.members) retry((n) => n + 1);
          rememberOpening(chatOwner, response.updates);
        }
        const rank = practiceRank(response, id);
        if (!response.flagged && response.counted !== false) {
          cue(progressCue(response.updates) ?? levelCue(rest.members) ?? (incident ? 'tick' : 'watch'));
        }
        if (rank) {
          daily.announce({ id, day, rank, promoted: true });
          if (!appearance.showXP) confirmChange(response.updates[0].member.habit + ' · Practice logged');
        } else if (response.updates.length) {
          setReply(response);
          router.navigate('/');
          setPanel('Reaction');
        }
        return;
      }),
    promote,
    dismiss,
    controlMission,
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
    choosingStyle,
    setChoosingStyle,
    testDays,
    previewEntrance,
    setPreviewEntrance,
    encounters,
    setTestDays,
    playtest: __DEV__ && service.mode === 'local' && process.env.EXPO_PUBLIC_PLAYTEST === '1',
    setPanel,
    still,
    setStill: (value: boolean) => prefer({ still: value }),
    preferencesReady,
    motion: !quiet && preferencesReady && !still && !systemStill,
    suggestions,
    setSuggestions: (value: boolean) => prefer({ suggestions: value }),
    preferences,
    prefer,
    thread,
    savedChat,
    saveChat,
    chatError,
    setThread,
    intent,
    setIntent,
    memoryLabel: memoryError
      ? 'Storage unavailable · Changes may not persist'
      : memoryReady
        ? 'On this device'
        : 'This session',
    orders,
    setOrders,
    reviews,
    setReviews,
    references,
    setReferences,
    origin,
    setOrigin,
    resetPreferences: () => prefer({ ...defaults, minimalColor: undefined, viewMode: preferences.viewMode }),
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
    dismissOffer,
    submit,
    failure,
    connected,
    mockAI: service.mode === 'test',
    invited,
    judgeStatus,
    checkJudge,
    remaining,
    judgeActive: visitorMode === 'judge',
    chat,
    askBean: visitorMode === 'personal' || visitorMode === 'judge' ? guideVisitor : service.guide,
    countReport:
      service.count && data
        ? (id: string) =>
            act(id, async () => {
              const result = await service.count!(id, data.reports);
              // Correct the existing row in place, even if refreshing history failed.
              result.reports = result.reports.map((r) =>
                r.id === id
                  ? {
                      ...r,
                      counted: true,
                      reply: result.response.reply,
                      flagged: result.response.flagged,
                    }
                  : r,
              );
              receive(result);
            })
        : undefined,
    visitorAvailable,
    visitorActive,
    configuredAI: visitorMode === 'configured',
    changeVisitorKey,
    modeLabel: visitorActive
      ? 'xKiro AI · Session only'
      : testDays
        ? 'Test date · +' + testDays + (testDays === 1 ? ' day' : ' days')
        : labels[service.mode],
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
  const theme = value.appearance.minimal ? minimalThemes[value.appearance.themeName] : null;
  return (
    <Session.Provider value={value}>
      <MinimalPalette.Provider value={theme}>{children}</MinimalPalette.Provider>
    </Session.Provider>
  );
}
