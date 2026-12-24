import { suggestion } from '@/services/guidance';
import { Action, wrap, fieldStyle } from './mission-editor';
import { available, linked, planFor } from '@/services/attempt';
import { memberRef } from '../composer';
import { Icon } from '@/components/art/symbols';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View, TextInput } from 'react-native';
import { CasePortrait } from '../cases/identity';
import { router } from 'expo-router';
import { Button, Label, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { useSession } from '@/features/session';
import type { Mission, MissionResult, Member, Plan, Suspect } from '@/services/precinct';
import { clock, secondsLeft } from '@/services/timer';
import { UpdateCard } from '../cases/update-card';

const results: { value: MissionResult; label: string }[] = [
  { value: 'didnt', label: 'Didn’t help' },
  { value: 'partly', label: 'Partly' },
  { value: 'worked', label: 'It worked' },
];
export const resultLabel = (value?: MissionResult) =>
  results.find((r) => r.value === value)?.label ?? 'Done';

function Timer({ startedAt, minutes }: { startedAt: string; minutes: number }) {
  const [now, setNow] = useState(() => Date.now());
  const left = secondsLeft(startedAt, minutes, now);
  const running = left > 0;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  return (
    <View style={{ gap: 6 }}>
      <Label
        accessibilityRole="timer"
        weight="heavy"
        size={running ? 30 : 17}
        color={running ? colors.paper : colors.gold}
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {running ? clock(left) : 'Time’s up! How did it go?'}
      </Label>
      <View style={{ height: 6, borderRadius: 6, backgroundColor: '#0004', overflow: 'hidden' }}>
        <View
          style={{
            height: 6,
            borderRadius: 6,
            backgroundColor: colors.gold,
            width: `${100 - (left / (minutes * 60)) * 100}%`,
          }}
        />
      </View>
    </View>
  );
}

export function MissionLibrary({
  member,
  suggestion,
  compact = false,
  sampleHistory = [],
}: {
  compact?: boolean;
  member?: Member;
  suggestion?: Plan;
  sampleHistory?: { mission: Mission; date: string }[];
}) {
  const { missions, editPlan, roster } = useSession();
  const escaped = roster.find(
    (m): m is Suspect =>
      m.kind === 'jail' && m.stage === 'Jailbreak' && (!member || m.id === member.id),
  );
  const [past, toggle] = useState(false);
  const list = missions.filter((m) => !member || linked(m, member.id));
  const open = list
    .filter((m) => m.active)
    .sort(
      (a, b) =>
        Number(!!b.startedAt && !b.local?.pausedAt) - Number(!!a.startedAt && !a.local?.pausedAt) ||
        Number(!!b.startedAt) - Number(!!a.startedAt) ||
        Number(available(b)) - Number(available(a)),
    );
  const shown = past ? [...list.filter((m) => !m.active), ...sampleHistory.map((entry) => entry.mission)] : open;
  const people = member ? [memberRef(member)] : [];
  return (
    <View style={{ gap: 12 }}>
      {escaped &&
        (!past || compact) &&
        !open.some((m) => m.local?.plan.recovery && m.memberId === escaped.id) && (
          <Recovery suspect={escaped} />
        )}
      {member && <MissionOutcome memberId={member.id} />}
      <Action primary title="+ Create a mission" onPress={() => editPlan(planFor('', people))} />
      {!compact && (
        <View style={wrap}>
          <Action primary={!past} title="All open" onPress={() => toggle(false)} />
          <Action primary={past} title="History" onPress={() => toggle(true)} />
        </View>
      )}
      {!escaped &&
        !(member?.kind === 'jail' && member.stage === 'Closed') &&
        (!past || compact) &&
        !open.length && (
          <View
            style={{ gap: 8, padding: 14, borderRadius: 16, backgroundColor: palette.hq.panel }}
          >
            <Label color={colors.gold} weight="heavy" size={13}>
              RECOMMENDED
            </Label>
            <Label weight="bold" size={18}>
              {suggestion?.objective ??
                (member
                  ? 'Pick one small step for ' + member.habit
                  : 'Write down one thing you can start today.')}
            </Label>
            <Action
              title="Review plan"
              onPress={() =>
                editPlan(
                  suggestion ?? {
                    ...planFor(
                      member
                        ? 'Try one small step toward ' + member.habit
                        : 'Write down one thing you can start today.',
                      people,
                    ),
                    minutes: 2,
                  },
                )
              }
            />
          </View>
        )}
      {!compact && past && !shown.length && (
        <Label color={colors.muted}>No attempts filed yet.</Label>
      )}
      {(compact ? open.slice(0, 1) : shown).map((m) => (
        <MissionCard key={m.id} mission={m} showMember={!member} sampleDate={sampleHistory.find((entry) => entry.mission.id === m.id)?.date} />
      ))}
    </View>
  );
}
export function MissionCard({
  mission: m,
  showMember = true,
  sampleDate,
}: {
  mission: Mission;
  showMember?: boolean;
  sampleDate?: string;
}) {
  const {
    roster,
    busy,
    startMission,
    finishMission,
    caseFailure,
    setPanel,
    checks,
    setChecks,
    editPlan,
    running,
    changeLocal,
    connected,
    uncertain,
  } = useSession();
  const [phase, setPhase] = useState<'run' | 'cancel' | 'tried' | 'help' | 'notes'>('run');
  const [rating, rate] = useState<MissionResult>();
  const [note, write] = useState('');
  const [difficulty, score] = useState<number>();
  const plan = m.local?.plan;
  const members = roster
    .filter((person) => linked(m, person.id))
    .sort((a, b) => Number(b.id === m.memberId) - Number(a.id === m.memberId));
  const theme = palette[members[0]?.kind ?? 'hq'];
  const paused = !!m.local?.pausedAt;
  const checked = checks[m.id] ?? [];
  const steps =
    plan?.steps ??
    m.title
      .replace(/([.!?])\s+/g, '$1\n')
      .split('\n')
      .filter(Boolean);
  const blocked = !!busy || !!uncertain;
  const clash = !!m.minutes && !!running && running.id !== m.id;
  function copy() {
    editPlan({
      ...planFor(m.title, members.map(memberRef), steps),
      minutes: m.minutes,
      ...plan,
      id: undefined,
      daily: false,
      revision: 0,
      when: '',
    });
  }
  const status = !m.active
    ? m.local?.cancelled
      ? 'Cancelled'
      : m.result
        ? resultLabel(m.result)
        : 'Unrated'
    : paused
      ? 'Paused'
      : m.startedAt
        ? 'In progress'
        : available(m)
          ? 'Ready'
          : 'Scheduled';
  return (
    <View
      style={{
        padding: 16,
        gap: 10,
        borderRadius: 18,
        backgroundColor: theme.panel,
        borderLeftColor: theme.accent,
        borderLeftWidth: 4,
      }}
    >
      <View style={row}>
        <Icon
          name={
            plan?.purpose === 'Training'
              ? 'academy'
              : plan?.purpose === 'Personal'
                ? 'target'
                : 'hq'
          }
          color={theme.accent}
        />
        <Label weight="heavy" size={13} color={theme.accent} style={{ flex: 1 }}>
          {status.toUpperCase()} · {sampleDate ? 'Demo' : plan ? 'Session only' : connected ? 'Connected' : 'Demo'}
          {m.minutes ? ' · ' + m.minutes + ' min' : ''}
          {sampleDate ? ' · ' + sampleDate : ''}
        </Label>
      </View>
      {!!plan?.name && <Label color={colors.muted}>{plan.name}</Label>}
      <Label weight="heavy" size={19}>
        {m.title}
      </Label>
      {!!plan?.when && (
        <Label>
          {plan.when} · {plan.zone}
        </Label>
      )}
      {!!plan?.resource && <Label>{plan.resource}</Label>}
      {!!members.length && (
        <View style={wrap}>
          {members.map((person) => (
            <Button
              key={person.id}
              accessibilityLabel={person.name}
              disabled={!showMember}
              style={[row, { gap: 5, maxWidth: '100%' }]}
              onPress={() => {
                setPanel(undefined);
                router.push({ pathname: '/character', params: { id: person.id, tab: 'missions' } });
              }}
            >
              <CasePortrait member={person} size={36} />
              <Label size={14} style={{ flexShrink: 1 }}>
                {person.id === m.memberId ? '★ ' : ''}
                {person.name}
              </Label>
            </Button>
          ))}
        </View>
      )}
      {m.active &&
        phase === 'run' &&
        (plan || steps.length > 1) &&
        steps.map((step, i) => (
          <Button
            key={i}
            disabled={!m.startedAt || paused}
            accessibilityRole="checkbox"
            aria-checked={checked.includes(i)}
            style={row}
            onPress={() =>
              setChecks((old) => ({
                ...old,
                [m.id]: checked.includes(i) ? checked.filter((n) => n !== i) : [...checked, i],
              }))
            }
          >
            <Label color={theme.accent}>{checked.includes(i) ? '✓' : '○'}</Label>
            <Label
              size={15}
              style={{ flex: 1, textDecorationLine: checked.includes(i) ? 'line-through' : 'none' }}
            >
              {step}
            </Label>
          </Button>
        ))}
      {!m.active ? (
        <>
          {!!m.local?.note && <Label>{m.local.note}</Label>}
          {!!m.local?.difficulty && <Label>Difficulty {m.local.difficulty}/5</Label>}
          <Action title="Replay" onPress={copy} />
        </>
      ) : phase === 'cancel' ? (
        <>
          <Label>Cancel this attempt without a result?</Label>
          <Action title="Yes, cancel" onPress={() => changeLocal(m, { action: 'cancel' })} />
          <Action title="Keep mission" onPress={() => setPhase('run')} />
        </>
      ) : phase === 'tried' ? (
        <>
          <Label weight="heavy">Did you try it?</Label>
          <Action title="Yes, I tried" primary onPress={() => setPhase('help')} />
          <Action title="Not yet" onPress={() => setPhase('run')} />
        </>
      ) : phase === 'help' ? (
        <>
          <Label weight="heavy">Did it help?</Label>
          <View style={wrap}>
            {results.map((r) => (
              <Action
                key={r.value}
                title={r.label}
                onPress={() => {
                  rate(r.value);
                  setPhase('notes');
                }}
              />
            ))}
          </View>
          <Action
            title={plan ? 'Skip rating' : 'Keep open'}
            onPress={() => (plan ? changeLocal(m, { action: 'finish' }) : setPhase('run'))}
          />
        </>
      ) : phase === 'notes' ? (
        <>
          <Label weight="heavy">{resultLabel(rating)}</Label>
          {plan && (
            <>
              <View
                style={{ borderTopWidth: 1, borderColor: colors.line, paddingTop: 14, gap: 10 }}
              >
                <Label weight="bold">How hard was it?</Label>
                <View style={row}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Button
                      key={n}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: difficulty === n }}
                      accessibilityLabel={'Difficulty ' + n + ' of 5'}
                      onPress={() => score(n === difficulty ? undefined : n)}
                      style={[
                        center,
                        {
                          flex: 1,
                          borderRadius: 14,
                          borderWidth: 1,
                          borderColor: difficulty === n ? colors.gold : colors.line,
                          backgroundColor: difficulty === n ? colors.gold : '#101d33',
                        },
                      ]}
                    >
                      <Label
                        weight="heavy"
                        size={18}
                        color={difficulty === n ? colors.ink : colors.paper}
                      >
                        {n}
                      </Label>
                    </Button>
                  ))}
                </View>
                <View style={[row, { justifyContent: 'space-between' }]}>
                  <Label size={13} color={colors.muted}>
                    Easy
                  </Label>
                  <Label size={13} color={colors.muted}>
                    {difficulty ? difficulty + ' / 5' : 'Optional'}
                  </Label>
                  <Label size={13} color={colors.muted}>
                    Very hard
                  </Label>
                </View>
              </View>
              <TextInput
                placeholder="What helped or got in the way?"
                accessibilityLabel="Field note"
                value={note}
                onChangeText={write}
                style={fieldStyle}
                placeholderTextColor={colors.muted}
                maxLength={400}
              />
            </>
          )}
          <Action
            primary
            disabled={blocked}
            title="Record result"
            onPress={() =>
              plan
                ? changeLocal(m, { action: 'finish', result: rating, note, difficulty })
                : rating && finishMission(m.id, rating)
            }
          />
          <Action title="Back" onPress={() => setPhase('help')} />
        </>
      ) : (
        <>
          {!!m.minutes && !!m.startedAt && !paused && (
            <Timer startedAt={m.startedAt} minutes={m.minutes} />
          )}
          {clash && (!m.startedAt || paused) && (
            <Label>Finish or pause “{running.title}” first.</Label>
          )}
          <View style={wrap}>
            {!m.startedAt ? (
              available(m) && (
                <Action
                  primary
                  disabled={blocked || clash}
                  title="Start"
                  onPress={() => (plan ? changeLocal(m, { action: 'start' }) : startMission(m.id))}
                />
              )
            ) : (
              <>
                {!paused && (
                  <Action
                    primary
                    title="Finish"
                    disabled={blocked}
                    onPress={() => setPhase('tried')}
                  />
                )}
                {plan && (
                  <Action
                    title={paused ? 'Resume' : 'Pause'}
                    disabled={blocked || (paused && clash)}
                    onPress={() => changeLocal(m, { action: paused ? 'resume' : 'pause' })}
                  />
                )}
              </>
            )}
            {plan && !m.startedAt ? (
              <Action title="Edit" onPress={() => editPlan(plan)} />
            ) : (
              <Action title="Remix" onPress={copy} />
            )}
            {plan && (
              <Action title="Cancel" disabled={blocked} onPress={() => setPhase('cancel')} />
            )}
          </View>
        </>
      )}
      {busy === m.id && <ActivityIndicator accessibilityLabel="Saving" />}
      {caseFailure?.id === m.id && <Label accessibilityRole="alert">{caseFailure.text}</Label>}
    </View>
  );
}
const feedback: Record<MissionResult, string> = {
  worked: 'Nice work, Detective. It’s on the record.',
  partly: 'Some of it stuck. That’s useful evidence.',
  didnt: 'Thanks for trying it. That’s useful to know.',
};
/** What the last mission result changed. */
export function MissionOutcome({ memberId }: { memberId?: string }) {
  const { outcome, clearOutcome, motion, active, preferences } = useSession();
  if (!outcome || (memberId && outcome.memberId !== memberId)) return null;
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: 10 }}>
      <View style={[row, { backgroundColor: '#0003', borderRadius: 16, padding: 14 }]}>
        <View style={{ flex: 1 }}>
          <Label size={12} weight="heavy" color={colors.gold}>
            MISSION LOGGED · {resultLabel(outcome.result).toUpperCase()}
          </Label>
          <Label weight="heavy" numberOfLines={2}>
            {outcome.title}
          </Label>
          <Label size={15}>
            {preferences.humor === 'Off' ? 'Result recorded.' : feedback[outcome.result]}
          </Label>
          {active.some((m) => m.memberId === outcome.memberId) ? (
            <Label color={colors.blue} size={14}>
              Next mission ready below
            </Label>
          ) : (
            <Label size={14} color={colors.blue}>
              Attempt filed.
            </Label>
          )}
        </View>
        <Button onPress={clearOutcome} style={[center, { width: 52 }]}>
          <Label size={14} weight="bold" color={colors.blue}>
            OK
          </Label>
        </Button>
      </View>
      {outcome.result === 'worked' && (
        <OrderOffer key={outcome.id} id={outcome.id} title={outcome.title} />
      )}
      {outcome.updates.map((update) => (
        <UpdateCard key={update.member.id + update.event} update={update} motion={motion} />
      ))}
    </View>
  );
}
function OrderOffer({ id, title }: { id: string; title: string }) {
  const { orders, setOrders } = useSession();
  const [value, write] = useState('Next time, I’ll try this — ' + title);
  const [editing, edit] = useState(false);
  const [hidden, hide] = useState(false);
  if (hidden || orders[id]) return null;
  return (
    <View style={{ gap: 8 }}>
      {editing ? (
        <>
          <Label weight="heavy">Standing order · This session</Label>
          <TextInput
            style={fieldStyle}
            value={value}
            multiline
            accessibilityLabel="Standing order"
            onChangeText={write}
            maxLength={400}
          />
          <View style={wrap}>
            <Action
              primary
              disabled={!value.trim()}
              title="Approve"
              onPress={() => setOrders((old) => ({ ...old, [id]: value.trim() }))}
            />
            <Action title="Dismiss" onPress={() => hide(true)} />
          </View>
        </>
      ) : (
        <Action title="Make a standing order" onPress={() => edit(true)} />
      )}
    </View>
  );
}

export function Recovery({
  suspect,
  reportId,
  notification = false,
}: {
  suspect: Suspect;
  reportId?: string;
  notification?: boolean;
}) {
  const {
    connected,
    transitions,
    changeCase,
    missions,
    editPlan,
    setPanel,
    setReferences,
    setIntent,
  } = useSession();
  const [confirm, ask] = useState(false);
  const event = transitions.find((e) => e.memberId === suspect.id);
  const previous = missions.find((m) => !m.active && m.result && m.memberId === suspect.id);
  const helpful = missions.find(
    (m) => !m.active && m.result === 'worked' && m.memberId === suspect.id,
  );
  const ref = memberRef(suspect);
  if (suspect.stage !== 'Jailbreak') {
    if (connected || !['Closed', 'Contained'].includes(suspect.stage)) return null;
    if (!confirm && !reportId) return <Action title="Report a return" onPress={() => ask(true)} />;
    return (
      <View style={{ gap: 8 }}>
        <Label weight="bold">Did {suspect.habit.toLowerCase()} happen again today?</Label>
        <Label size={14}>Only confirm a new incident. Earlier achievements stay on file.</Label>
        <Action
          title="Confirm recurrence"
          onPress={() => {
            ask(false);
            changeCase(suspect, reportId);
          }}
        />
        <Action
          title="No, leave it"
          onPress={() => (reportId ? setPanel(undefined) : ask(false))}
        />
      </View>
    );
  }
  const response = missions.find(
    (m) =>
      event &&
      m.local?.plan.recovery === event.id &&
      m.memberId === suspect.id &&
      m.result === 'worked',
  );
  const goal = suggestion('', previous, suspect.tip);
  return (
    <View
      style={{
        gap: 10,
        padding: 14,
        borderRadius: 16,
        backgroundColor: '#462e39',
        borderLeftWidth: 4,
        borderColor: '#ffac91',
      }}
    >
      {!notification && (
        <UpdateCard update={{ member: suspect, event: 'jailbreak' }} motion={false} />
      )}
      <Label>Your earlier progress stays on file. What changed this time?</Label>
      {connected && (
        <Label size={14}>Recovery plans are local. Your case status comes from the server.</Label>
      )}
      {previous && (
        <Label size={14}>
          Last strategy · {previous.title} · {resultLabel(previous.result)}
        </Label>
      )}
      {helpful && helpful.id !== previous?.id && !response && (
        <Button
          style={{ gap: 5 }}
          onPress={() =>
            editPlan({
              ...planFor(helpful.title, [ref]),
              minutes: helpful.minutes,
              recovery: event?.id,
            })
          }
        >
          <Label color={colors.gold} weight="bold">
            Worked before · Review a replay
          </Label>
          <Label>{helpful.title}</Label>
        </Button>
      )}
      {response && !connected ? (
        <Action
          title="Confirm it’s contained again"
          primary
          onPress={() => changeCase(suspect, undefined, response.id)}
        />
      ) : (
        <Action
          title="Review recovery mission"
          primary
          onPress={() =>
            editPlan({
              ...planFor(goal, [ref]),
              minutes: 2,
              name: 'Recovery · ' + suspect.name,
              recovery: event?.id,
            })
          }
        />
      )}
      <Action
        title="Investigate with Bean"
        onPress={() => {
          setReferences((old) => [
            ref,
            ...old.filter((r) => r.id !== ref.id || r.kind !== ref.kind),
          ]);
          setIntent('Investigate');
          setPanel(undefined);
          router.dismissTo('/');
        }}
      />
    </View>
  );
}
