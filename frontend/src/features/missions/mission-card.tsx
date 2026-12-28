import { AddHabit } from '../characters/add-habit';
import { QuickLog } from '../characters/quick-log';
import { DetectiveList } from '../daily/detective-list';
import Svg, { Circle } from 'react-native-svg';
import { suggestion } from '@/services/guidance';
import { Action, wrap, fieldStyle, StepList } from './mission-editor';
import {
  missionDue,
  shiftGroup,
  available,
  linked,
  planFor,
  operationName,
} from '@/services/attempt';
import { memberRef } from '../hq/composer';
import { Icon } from '@/components/art/symbols';
import { Officer } from '@/components/art/officer';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, View, TextInput, Animated } from 'react-native';
import { CasePortrait } from '../characters/identity';
import { router } from 'expo-router';
import { ConfirmDialog, Button, Label, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { useSession } from '@/features/session';
import type { Mission, MissionResult, Member, Plan, Suspect } from '@/services/precinct';
import { clock, timerLeft, adjustedOffset } from '@/services/timer';
import { useRevealScale } from '../academy/rank';
import { EventBean, UpdateCard } from '../characters/update-card';

// Plans store a wall-clock value with a separate zone. Keep the displayed hour as entered.
function plannedTime(when: string) {
  const d = new Date(when.replace(' ', 'T') + 'Z');
  if (!Number.isFinite(d.getTime())) return when;
  return d.toLocaleString(undefined, {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: d.getUTCFullYear() === new Date().getFullYear() ? undefined : 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

// Existing assignments open in the workspace. Only unsigned briefs allow inline editing.
export function MissionBrief({
  plan,
  member,
  onExpand,
  onEdit,
}: {
  plan: Plan;
  member?: Member;
  onExpand: () => void;
  onEdit?: (steps: string[]) => void;
}) {
  const [open, toggle] = useState(false);
  const [editing, edit] = useState(false);
  const { motion, connected } = useSession();
  const scale = useRevealScale(motion);
  const ink = '#23334b';
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <View
        style={[
          row,
          {
            alignSelf: 'flex-start',
            gap: 6,
            backgroundColor: colors.gold,
            paddingHorizontal: 14,
            paddingVertical: 6,
            borderTopLeftRadius: 13,
            borderTopRightRadius: 18,
          },
        ]}
      >
        <Icon name="missions" size={16} color={ink} />
        <Label size={12} weight="heavy" color={ink} style={{ letterSpacing: 1.4 }}>
          MISSION BRIEF
        </Label>
      </View>
      <View
        style={{
          gap: 9,
          backgroundColor: '#fff0d3',
          borderRadius: 16,
          borderTopLeftRadius: 0,
          padding: 14,
          paddingBottom: plan.steps.length || onEdit ? 4 : 14,
          borderBottomWidth: 4,
          borderColor: '#daaa65',
        }}
      >
        <View style={[row, { gap: 6 }]}>
          {member ? (
            <CasePortrait member={member} size={42} />
          ) : (
            <Icon name="target" color="#9e5216" size={19} />
          )}
          <Label size={14} color="#804313" weight="heavy" style={{ flex: 1 }}>
            {member?.name ?? plan.purpose}
          </Label>
          <Icon name="history" color={ink} size={16} />
          <Label size={14} color={ink} weight="bold">
            {plan.minutes ? plan.minutes + ' min' : 'Untimed'}
          </Label>
        </View>
        <Label weight="heavy" color={ink} size={20}>
          {plan.objective}
        </Label>
        {connected && member && plan.people.length > 1 && (
          <Label size={14} color="#804313">
            Only {member.name} earns progress when you rate this “It worked”.
          </Label>
        )}
        {!!plan.when && (
          <Label size={14} weight="bold" color="#804313">
            {plannedTime(plan.when)}
          </Label>
        )}
        {(!!plan.steps.length || onEdit) && (
          <View style={{ borderTopWidth: 1, borderColor: '#dbc79f' }}>
            <View style={[row, { gap: 4 }]}>
              <Button
                style={[row, { gap: 6, flex: 1 }]}
                accessibilityLabel={plan.steps.length ? 'Mission steps' : 'Add mission steps'}
                accessibilityState={{ expanded: open }}
                disabled={editing}
                onPress={() => {
                  if (!open) onExpand();
                  if (!plan.steps.length && onEdit) {
                    edit(true);
                    onEdit(['']);
                  }
                  toggle(!open);
                }}
              >
                <Icon name="missions" size={17} color={ink} />
                <Label weight="bold" size={15} color={ink} style={{ flex: 1 }}>
                  {plan.steps.length
                    ? plan.steps.length + (plan.steps.length === 1 ? ' step' : ' steps')
                    : 'Add steps'}
                </Label>
                {!editing && (
                  <Icon
                    name={plan.steps.length ? (open ? 'up' : 'down') : 'plus'}
                    size={17}
                    color={ink}
                  />
                )}
              </Button>
              {onEdit && (editing || !!plan.steps.length) && (
                <Button
                  accessibilityLabel={editing ? 'Done editing steps' : 'Edit mission steps'}
                  style={[row, { gap: 4, paddingHorizontal: 8 }]}
                  onPress={() => {
                    if (editing) onEdit(plan.steps.map((v) => v.trim()).filter(Boolean));
                    else onExpand();
                    toggle(true);
                    edit(!editing);
                  }}
                >
                  <Icon name={editing ? 'check' : 'pencil'} size={15} color="#355580" />
                  <Label weight="heavy" color="#355580" size={14}>
                    {editing ? 'Done' : 'Edit steps'}
                  </Label>
                </Button>
              )}
            </View>
            {editing && onEdit && (
              <View style={{ paddingBottom: 8 }}>
                <StepList
                  items={plan.steps.map((text) => ({ text, done: false }))}
                  change={(items) => onEdit(items.map((v) => v.text))}
                />
              </View>
            )}
            {open &&
              (!editing || !onEdit) &&
              plan.steps.map((step, i) => (
                <View
                  key={i}
                  style={[row, { alignItems: 'flex-start', gap: 10, paddingVertical: 7 }]}
                >
                  <View
                    style={[
                      center,
                      { borderRadius: 11, width: 22, height: 22, backgroundColor: '#f5dba7' },
                    ]}
                  >
                    <Label size={13} color={ink} weight="heavy">
                      {i + 1}
                    </Label>
                  </View>
                  <Label size={15} color={ink} style={{ flex: 1, lineHeight: 22 }}>
                    {step}
                  </Label>
                </View>
              ))}
          </View>
        )}
      </View>
    </Animated.View>
  );
}

export const verdict = {
  worked: { color: '#71e3bd', icon: 'check' },
  partly: { color: colors.gold, icon: 'target' },
  didnt: { color: '#ffad95', icon: 'history' },
} as const;
const results: { value: MissionResult; label: string }[] = [
  { value: 'worked', label: 'It worked' },
  { value: 'partly', label: 'Partly' },
  { value: 'didnt', label: 'Didn’t help' },
];
export const resultLabel = (value?: MissionResult) =>
  results.find((r) => r.value === value)?.label ?? 'Done';

function Timer({
  mission: m,
  fullscreen,
  compact = false,
  paused,
  clash,
}: {
  mission: Mission;
  fullscreen: boolean;
  compact?: boolean;
  paused: boolean;
  clash: boolean;
}) {
  const diameter = compact ? 66 : fullscreen ? 212 : 164;
  const { offsets, setOffsets } = useSession();
  const [now, setNow] = useState(Date.now);
  const offset = offsets[m.id] ?? 0;
  const at = paused ? Date.parse(m.pausedAt ?? m.local!.pausedAt!) : now;
  const left = timerLeft(m.startedAt!, m.minutes, offset, at);
  function adjust(delta: number) {
    const instant = paused ? at : Date.now();
    setNow(instant);
    setOffsets((old) => ({
      ...old,
      [m.id]: adjustedOffset(m.startedAt!, m.minutes, old[m.id] ?? 0, instant, delta),
    }));
  }
  const running = left > 0 && !paused;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running, m.startedAt]);
  const dial = (
    <View style={[center, { width: diameter, height: diameter }]}>
      <View style={{ position: 'absolute' }}>
        <Svg width={diameter} height={diameter} viewBox="0 0 124 124">
          <Circle cx={62} cy={62} r={56} stroke="#263650" strokeWidth={7} fill="none" />
          <Circle
            cx={62}
            cy={62}
            r={56}
            stroke={running ? '#73e1c3' : colors.gold}
            strokeWidth={7}
            strokeLinecap="round"
            fill="none"
            transform="rotate(-90 62 62)"
            strokeDasharray={[352, 352]}
            strokeDashoffset={352 * (1 - left / Math.max(1, m.minutes * 60 + offset))}
          />
        </Svg>
      </View>
      {!compact && (
        <>
          <Icon
            name={running ? 'lock' : paused ? 'pause' : 'check'}
            color={running ? '#73e1c3' : colors.gold}
            size={fullscreen ? 24 : 17}
          />
          <Label
            weight="heavy"
            size={11}
            style={{ letterSpacing: 1 }}
            color={running ? '#73e1c3' : colors.gold}
          >
            {!left ? 'TIME’S UP' : paused ? 'PAUSED' : 'LOCKED IN'}
          </Label>
        </>
      )}
      <Label
        accessibilityRole="timer"
        weight="heavy"
        adjustsFontSizeToFit
        numberOfLines={1}
        size={compact ? 17 : left >= 6000 ? 33 : fullscreen ? 53 : 42}
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {clock(left)}
      </Label>
    </View>
  );
  if (compact) return dial;
  return (
    <View style={[center, { gap: 6, padding: 8, borderRadius: 20, backgroundColor: colors.ink }]}>
      {dial}
      <View
        style={[
          row,
          { gap: 6, alignSelf: 'stretch', maxWidth: 410, width: '100%', marginHorizontal: 'auto' },
        ]}
      >
        {[10, 60, 600].map((step) => (
          <View key={step} style={{ flex: 1, gap: 4 }}>
            {[1, -1].map((sign) => {
              const disabled = sign > 0 ? clash : left === 0;
              const tint = sign > 0 ? '#79e6c9' : '#a3c6ff';
              return (
                <Button
                  key={sign}
                  accessibilityLabel={
                    (sign > 0 ? 'Add ' : 'Subtract ') +
                    (step === 10 ? '10 seconds' : step === 60 ? '1 minute' : '10 minutes')
                  }
                  disabled={disabled}
                  onPress={() => adjust(step * sign)}
                  style={[
                    center,
                    {
                      backgroundColor: tint + '14',
                      borderRadius: 12,
                      opacity: disabled ? 0.45 : 1,
                    },
                  ]}
                >
                  <Label color={tint} weight="heavy" size={15}>
                    {sign > 0 ? '+' : '−'}
                    {step === 10 ? '10s' : step / 60 + 'm'}
                  </Label>
                </Button>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

// Workspace edits stay with this attempt on this device. Keep the approved plan intact.
function ChecklistEditor({
  steps,
  checked,
  save,
  close,
}: {
  steps: string[];
  checked: number[];
  save: (steps: string[], checked: number[]) => void;
  close: () => void;
}) {
  const [items, set] = useState(() =>
    steps.length
      ? steps.map((text, i) => ({ text, done: checked.includes(i) }))
      : [{ text: '', done: false }],
  );
  return (
    <View style={{ gap: 8 }}>
      <Label color={colors.muted} size={13}>
        This attempt · On this device
      </Label>
      <StepList items={items} change={set} />
      <View style={wrap}>
        <Action
          title="Save steps"
          primary
          onPress={() => {
            const valid = items.filter((v) => v.text.trim());
            save(
              valid.map((v) => v.text.trim()),
              valid.flatMap((v, i) => (v.done ? [i] : [])),
            );
            close();
          }}
        />
        <Action title="Keep original" onPress={close} />
      </View>
    </View>
  );
}

// Use the same draft for Dispatch replays and mission duplicates. Never copy attempt state.
export function replayPlan(m: Mission, roster: Member[], steps: string[] = []): Plan {
  const people = roster
    .filter((person) => linked(m, person.id))
    .sort((a, b) => Number(b.id === m.memberId) - Number(a.id === m.memberId))
    .map(memberRef);
  return {
    ...planFor(m.title, people, steps),
    minutes: m.minutes,
    ...m.plan,
    ...m.local?.plan,
    people,
    id: undefined,
    daily: false,
    revision: 0,
    when: '',
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

function CompletedGroup({ title, count, children }: {
  title: string;
  count: number;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const mint = '#83e5ce';
  return (
    <View style={{ marginTop: 6, borderRadius: 14, backgroundColor: '#83e5ce0d', paddingHorizontal: 12 }}>
      <Button
        accessibilityLabel={title + ', ' + count}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}
        style={[row, { gap: 7 }]}
      >
        <Icon name="check" size={17} color={mint} />
        <Label weight="heavy" size={15} color={mint} style={{ flexShrink: 1 }}>
          {title}
        </Label>
        <View style={{ flex: 1 }} />
        <View style={[center, { minWidth: 24, borderRadius: 12, backgroundColor: '#83e5ce1a', paddingHorizontal: 6 }]}>
          <Label size={14} color={mint} weight="heavy">{count}</Label>
        </View>
        <Icon name={expanded ? 'up' : 'down'} size={17} color={mint} />
      </Button>
      {expanded && children}
    </View>
  );
}

function ShiftPicker({ empty, collapsed = false }: { empty: boolean; collapsed?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const { roster, pins, setPins, cue } = useSession();
  const [picking, show] = useState(false);
  const [chosen, choose] = useState<string[]>([]);
  const options = roster.filter((m) => !m.archived && !pins.includes(m.id));
  if (collapsed && !expanded) {
    return (
      <Button onPress={() => setExpanded(true)} accessibilityState={{ expanded: false }}
        style={[row, center, { gap: 6 }]}>
        <Icon name="plus" color={colors.blue} size={17} />
        <Label weight="bold" color={colors.blue}>Add another habit</Label>
      </Button>
    );
  }
  return (
    <View style={{ backgroundColor: '#253955', borderRadius: 18, padding: 16, gap: 8 }}>
      {empty && <Label color={colors.gold} weight="heavy" size={13}>TODAY’S SHIFT</Label>}
      <View style={row}>
        <Label weight="heavy" size={19} style={{ flex: 1 }}>
          {picking ? 'Choose your habits' : 'Add a habit to your shift'}
        </Label>
        {collapsed && !picking && (
          <Button accessibilityLabel="Hide habit choices" onPress={() => setExpanded(false)}
            style={[center, { width: 44 }]}>
            <Icon name="up" color={colors.blue} size={18} />
          </Button>
        )}
      </View>
      {picking ? (
        <>
          <Label color={colors.muted} size={14}>
            Selected habits will appear on their scheduled days. Use the eye on a roster card to remove them.
          </Label>
          {options.map((m) => {
            const selected = chosen.includes(m.id);
            return (
              <Button key={m.id} accessibilityRole="checkbox" accessibilityState={{ checked: selected }}
                accessibilityLabel={m.habit + ' · ' + m.name}
                onPress={() => choose((old) => selected ? old.filter((id) => id !== m.id) : [...old, m.id])}
                style={[row, { padding: 8, borderRadius: 13, gap: 10, backgroundColor: selected ? '#17504a' : '#192941' }]}>
                <CasePortrait member={m} size={38} />
                <View style={{ flex: 1 }}>
                  <Label weight="bold">{m.habit}</Label>
                  <Label size={13} color={colors.muted}>{m.name}</Label>
                </View>
                <Icon name={selected ? 'check' : 'plus'} color={selected ? '#89edd0' : colors.muted} size={19} />
              </Button>
            );
          })}
          <Button disabled={!chosen.length} onPress={() => {
            setPins((old) => Array.from(new Set([...old, ...chosen])));
            cue('watch');
            show(false);
            choose([]);
          }} style={[center, { borderRadius: 13, backgroundColor: chosen.length ? colors.gold : colors.line }]}>
            <Label weight="heavy" color={colors.ink}>Add to Shift{chosen.length ? ' · ' + chosen.length : ''}</Label>
          </Button>
          <Button onPress={() => { choose([]); show(false); }} style={center}><Label>Cancel</Label></Button>
        </>
      ) : (
        <>
          {!!options.length && (
            <Button onPress={() => show(true)} style={[center, { borderRadius: 13, backgroundColor: '#183c39' }]}>
              <Label weight="heavy" color="#83e5ce">Choose from my department</Label>
            </Button>
          )}
          <View style={[row, { alignItems: 'stretch', gap: 10, flexWrap: 'wrap' }]}>
            <AddHabit kind="academy" compact />
            <AddHabit kind="jail" compact />
          </View>
          {empty && <Label color={colors.muted} size={14}>
            For a one-time task, tap + New above.
          </Label>}
        </>
      )}
    </View>
  );
}

export function MissionLibrary({
  member,
  suggestion,
  sampleHistory,
}: {
  sampleHistory?: React.ReactNode;
  member?: Member;
  suggestion?: Plan;
}) {
  const { shift, planner, openMission, setPanel, missions, editPlan, roster, featured, connected } =
    useSession();
  const escaped = roster.find(
    (m): m is Suspect =>
      m.kind === 'jail' && m.stage === 'Jailbreak' && (!member || m.id === member.id),
  );
  const [page, toggle] = useState(0);
  const past = page === (member ? 1 : 2);
  const upcoming = !member && page === 1;
  const today = !member && page === 0;
  const list = missions.filter((m) => !member || linked(m, member.id));
  const open = list
    .filter((m) => m.active && (member || (shiftGroup(m, shift.today) === 'upcoming') === upcoming))
    .sort(
      (a, b) =>
        (upcoming ? missionDue(a) - missionDue(b) : 0) ||
        Number(b === featured) - Number(a === featured) ||
        Number(!!b.startedAt && !b.pausedAt && !b.local?.pausedAt) -
          Number(!!a.startedAt && !a.pausedAt && !a.local?.pausedAt) ||
        Number(!!b.startedAt) - Number(!!a.startedAt) ||
        Number(available(b)) - Number(available(a)) ||
        Number(b.memberId === escaped?.id && !b.local) -
          Number(a.memberId === escaped?.id && !a.local),
    );
  const [duplicates, showDuplicates] = useState(false);
  const seen = new Set<string>();
  const unique = open.filter((m) => {
    const key = JSON.stringify([
      m.title.trim().toLowerCase(),
      m.memberId,
      m.minutes,
      m.plan?.when ?? m.local?.plan.when,
    ]);
    if (!m.startedAt && seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const shown = past ? list.filter((m) => !m.active) : duplicates ? open : unique;
  // The recovery link lands on the case tab. Keep the real assignment above
  // practice options so it is immediately actionable even on small screens.
  const priority =
    member && escaped && !past
      ? open.find((m) => !m.local && m.memberId === escaped.id)
      : undefined;
  const people = member ? [memberRef(member)] : [];
  const showRecovery =
    escaped &&
    !past &&
    !upcoming &&
    !list.some((m) => m.active && m.local?.plan.recovery && m.memberId === escaped.id);
  const recoveryMission =
    showRecovery && !member && connected
      ? unique.find((m) => available(m) && !m.local && m.memberId === escaped.id)
      : undefined;
  const pending = shift.watched.filter((m) => !shift.recorded.includes(m));
  const checkIns = [...pending, ...shift.recorded];
  const personal = today && (planner.personal.length > 0 || !!planner.focus);
  const compactPicker = personal || checkIns.length > 0 || shift.completed.length > 0;
  const remaining = shown.filter((m) => m !== priority && m !== recoveryMission);
  return (
    <View style={{ gap: 10 }}>
      {member && <MissionOutcome memberId={member.id} />}
      {priority && <MissionCard key={priority.id} mission={priority} showMember={false} />}
      <View style={[row, { gap: 6 }]}>
        {(member ? ['Open', 'History'] : ['Today', 'Upcoming', 'History']).map((label, i) => (
          <Button
            key={label}
            accessibilityState={{ selected: page === i }}
            onPress={() => toggle(i)}
            style={[
              center,
              {
                flex: label === 'Upcoming' ? 1.2 : 1,
                borderBottomWidth: 2,
                borderColor: page === i ? colors.blue : colors.line,
              },
            ]}
          >
            <Label size={14} weight="heavy" color={page === i ? colors.blue : colors.muted}>
              {label}
              {member && !i ? ' · ' + unique.length : ''}
            </Label>
          </Button>
        ))}
        <Button
          accessibilityLabel="+ Create a mission"
          onPress={() => editPlan(planFor('', people))}
          style={[
            row,
            center,
            {
              backgroundColor: colors.blue,
              borderRadius: 13,
              gap: 4,
              paddingHorizontal: 12,
            },
          ]}
        >
          <Icon name="plus" color={colors.ink} size={17} />
          <Label weight="heavy" color={colors.ink} size={14}>
            New
          </Label>
        </Button>
      </View>
      {today && (checkIns.length > 0 || open.length > 0 || shift.completed.length > 0) && (
        <View
          style={[row, { flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 4, gap: 5 }]}
        >
          <Label weight="heavy" size={19}>
            Today’s shift
          </Label>
          <Label weight="bold" size={14} color={colors.muted}>
            {shift.summary}
          </Label>
        </View>
      )}
      {today && featured && remaining.includes(featured) && (
        <MissionCard mission={featured} spotlight />
      )}
      {today && !compactPicker && (
        <ShiftPicker empty={!open.length} />
      )}
      {upcoming && !open.length && (
        <Label color={colors.muted}>No later assignments. Choose New to schedule one.</Label>
      )}
      {showRecovery && escaped && (
        <Recovery suspect={escaped} compact={!!member} dispatchMission={recoveryMission} />
      )}

      {member &&
        !upcoming &&
        !escaped &&
        !(member?.kind === 'jail' && member.stage === 'Closed') &&
        !past &&
        !open.length && (
          <View
            style={{ gap: 8, padding: 14, borderRadius: 16, backgroundColor: palette.hq.panel }}
          >
            <Label color={colors.gold} weight="heavy" size={13}>
              RECOMMENDED
            </Label>
            <Label weight="bold" size={18}>
              {suggestion?.objective ?? 'Pick one small step for ' + member.habit}
            </Label>
            <Action
              title="Review plan"
              onPress={() =>
                editPlan(
                  suggestion ?? {
                    ...planFor('Try one small step toward ' + member.habit, people),
                    minutes: 2,
                  },
                )
              }
            />
          </View>
        )}
      {past && !sampleHistory && !shown.length && (
        <Label color={colors.muted}>No attempts filed yet.</Label>
      )}
      {remaining
        .filter((m) => !today || m !== featured)
        .map((m) => (
          <MissionCard key={m.id} mission={m} showMember={!member} />
        ))}

      {/* Keep check-ins in one keyed list so a promotion stays visible as its row moves. */}
      {today &&
        checkIns.map((m, i) => {
          const logged = i >= pending.length;
          return (
            <View key={m.id} style={{ gap: 8 }}>
              {(i === 0 || i === pending.length) && (
                <View style={[row, { gap: 7, marginTop: 5 }]}>
                  <Icon
                    name={logged ? 'check' : 'missions'}
                    size={18}
                    color={logged ? '#83e5ce' : colors.gold}
                  />
                  <Label size={16} weight="heavy">
                    {logged ? 'Logged today' : 'Check in'}
                  </Label>
                  <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
                </View>
              )}
              <QuickLog key="entry" member={m}>
                <Button
                  accessibilityLabel={'Open ' + m.name}
                  style={[center, { width: 46, borderRadius: 12, overflow: 'hidden' }]}
                  onPress={() => {
                    setPanel(undefined);
                    router.push({ pathname: '/character', params: { id: m.id } });
                  }}
                >
                  <CasePortrait member={m} size={46} />
                </Button>
              </QuickLog>
            </View>
          );
        })}
      {today && compactPicker && (
        <ShiftPicker empty={false} collapsed />
      )}
      {past && sampleHistory}
      {!past && unique.length < open.length && (
        <Action
          title={
            duplicates
              ? 'Hide similar missions'
              : 'Show similar missions · ' + (open.length - unique.length)
          }
          onPress={() => showDuplicates(!duplicates)}
        />
      )}
      {today && shift.completed.length > 0 && (
        <CompletedGroup title="Finished today" count={shift.completed.length}>
          {shift.completed.map((m) => (
            <Button
              key={m.id}
              onPress={() => openMission(m.id)}
              style={[row, { borderTopWidth: 1, borderColor: colors.line, paddingVertical: 8 }]}
            >
              <Label size={15} style={{ flex: 1 }}>{m.title}</Label>
              <Icon name="right" size={16} color={colors.muted} />
            </Button>
          ))}
        </CompletedGroup>
      )}
      {personal && <DetectiveList />}
    </View>
  );
}
export function MissionCard({
  mission: m,
  showMember = true,
  workspace = false,
  spotlight = false,
  fullscreen = false,
}: {
  mission: Mission;
  showMember?: boolean;
  workspace?: boolean;
  spotlight?: boolean;
  fullscreen?: boolean;
}) {
  const {
    roster,
    busy,
    startMission,
    featured,
    openMission,
    offsets,
    finishMission,
    cue,
    controlMission,
    caseFailure,
    setPanel,
    workingSteps,
    setWorkingSteps,
    checks,
    setChecks,
    editPlan,
    running,
    changeLocal,
    connected,
    uncertain,
  } = useSession();
  const [phase, setPhase] = useState<'run' | 'cancel' | 'help' | 'notes'>('run');
  const [rating, rate] = useState<MissionResult>();
  const [note, write] = useState('');
  const [difficulty, score] = useState<number>();
  const plan = m.local?.plan;
  const members = roster
    .filter((person) => linked(m, person.id))
    .sort((a, b) => Number(b.id === m.memberId) - Number(a.id === m.memberId));
  const recovery =
    connected &&
    !plan &&
    m.active &&
    members[0]?.id === m.memberId &&
    members[0]?.kind === 'jail' &&
    members[0].stage === 'Jailbreak';
  const theme = palette[members[0]?.kind ?? 'hq'];
  const { motion } = useSession();
  const paused = !!(m.pausedAt || m.local?.pausedAt);
  const details = plan ?? m.plan;
  const primary = members.find((member) => member.id === m.memberId);
  const scheduled = !!details?.when && !m.startedAt && m.active;
  const early = scheduled && !available(m);
  const checked = checks[m.id] ?? [];
  const [editingSteps, editSteps] = useState(false);
  const parts = m.title.split(/(?<=[.!?])\s+|\n/).filter(Boolean);
  const steps = workingSteps[m.id] ?? details?.steps ?? (parts.length > 1 ? parts : []);
  // Check state and edits use original indices, even when two steps have identical text.
  const stepIds = steps.map((_, i) => i);
  const doneIds = stepIds.filter((i) => checked.includes(i));
  function renderStep(i: number) {
    const step = steps[i];
    const done = checked.includes(i);
    return (
      <Button
        key={i}
        disabled={!m.startedAt || paused}
        accessibilityRole="checkbox"
        aria-checked={done}
        accessibilityLabel={step}
        style={[row, { borderTopWidth: 1, borderColor: colors.line, paddingVertical: 6 }]}
        onPress={() => {
          cue(done ? 'tick' : 'watch');
          setChecks((old) => ({
            ...old,
            [m.id]: done ? checked.filter((n) => n !== i) : [...checked, i],
          }));
        }}
      >
        <View
          style={[
            center,
            {
              width: 23,
              height: 23,
              borderRadius: 7,
              borderWidth: 2,
              borderColor: done ? '#73e1c3' : colors.muted,
              backgroundColor: done ? '#73e1c3' : 'transparent',
            },
          ]}
        >
          {done && <Icon name="check" color={colors.ink} size={16} />}
        </View>
        <Label
          size={15}
          style={{ flex: 1, color: done ? colors.muted : colors.paper, textDecorationLine: done ? 'line-through' : 'none' }}
        >
          {step}
        </Label>
      </Button>
    );
  }
  const blocked = !!busy || !!uncertain;
  const clash = !!m.minutes && !!running && running.id !== m.id;
  function copy() {
    editPlan({ ...replayPlan(m, roster, steps), steps });
  }
  const expired =
    !!m.startedAt &&
    !!m.minutes &&
    !paused &&
    timerLeft(m.startedAt, m.minutes, offsets[m.id] ?? 0) === 0;
  const duration =
    offsets[m.id] && m.startedAt
      ? clock(Math.max(0, m.minutes * 60 + offsets[m.id]))
      : m.minutes + ' min';
  const marker = m.result
    ? verdict[m.result]
    : !m.active
      ? { color: colors.muted, icon: 'history' as const }
      : paused
        ? { color: colors.gold, icon: 'history' as const }
        : expired
          ? { color: colors.gold, icon: 'history' as const }
          : m.startedAt
            ? { color: '#73e1c3', icon: 'history' as const }
            : recovery
              ? { color: '#ffa78e', icon: 'hq' as const }
              : !available(m)
                ? { color: '#cfb1ff', icon: 'calendar' as const }
                : { color: colors.blue, icon: 'target' as const };
  const status = !m.active
    ? m.cancelled || m.local?.cancelled
      ? 'Cancelled'
      : m.result
        ? resultLabel(m.result)
        : 'Unrated'
    : paused
      ? 'Paused'
      : m.startedAt
        ? expired
          ? 'Time’s up'
          : 'In progress'
        : available(m)
          ? 'Ready'
          : 'Scheduled';
  // Hide the old auto-generated operation captions. Keep names the user chose.
  const title =
    details?.name && details.name !== operationName(m.title) && details.name !== m.title
      ? details.name
      : '';
  const started = !!m.startedAt && !paused && !expired;
  const highlighted = featured?.id === m.id && started && m.active;
  // The whole dispatch brief opens the same attempt, including paused and expired timers.
  if (spotlight) {
    const next = steps.find((_, i) => !checked.includes(i));
    const tint = marker.color;
    return (
      <Button
        accessibilityLabel={'Open mission: ' + m.title}
        onPress={() => openMission(m.id)}
        style={{
          borderWidth: 1,
          borderColor: tint + '77',
          backgroundColor: started ? '#183c46' : '#343447',
          borderRadius: 20,
          overflow: 'hidden',
        }}
      >
        <View style={[row, { padding: 14, gap: 12 }]}>
          <View style={{ flex: 1, gap: 8 }}>
            <View style={[row, { gap: 6 }]}>
              <Icon
                name={paused ? 'pause' : expired ? 'history' : 'target'}
                color={tint}
                size={16}
              />
              <Label
                size={12}
                color={tint}
                weight="heavy"
                style={{ letterSpacing: 1, flexShrink: 1 }}
              >
                {status.toUpperCase()}
              </Label>
            </View>
            <Label weight="heavy" size={20} numberOfLines={3}>
              {m.title}
            </Label>
          </View>
          {!!m.minutes && !!m.startedAt && (
            <Timer
              key={m.startedAt}
              mission={m}
              compact
              fullscreen={false}
              paused={paused}
              clash={clash}
            />
          )}
        </View>
        {!!steps.length && (
          <View style={{ marginHorizontal: 14, marginBottom: 13, gap: 3 }}>
            <View style={[row, { gap: 7 }]}>
              {steps.length <= 6 && (
                <View style={[row, { gap: 3 }]}>
                  {steps.map((_, i) => (
                    <View
                      key={i}
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: 3,
                        borderWidth: 1,
                        borderColor: tint + '99',
                        backgroundColor: checked.includes(i) ? tint : 'transparent',
                      }}
                    />
                  ))}
                </View>
              )}
              <Label size={13} color={tint} weight="bold">
                {checked.length} of {steps.length} steps done
              </Label>
            </View>
            {!!next && next.trim() !== m.title.trim() && (
              <Label size={15} numberOfLines={2}>
                Next · {next}
              </Label>
            )}
          </View>
        )}
        <View
          style={[
            row,
            {
              paddingHorizontal: 14,
              paddingVertical: 10,
              backgroundColor: '#0b172947',
              flexWrap: 'wrap',
            },
          ]}
        >
          {members[0] && (
            <View style={{ borderRadius: 10, overflow: 'hidden' }}>
              <CasePortrait member={members[0]} size={36} />
            </View>
          )}
          <Label size={14} weight="bold" color={colors.paper} numberOfLines={2} style={{ flex: 1 }}>
            {title || members[0]?.name || 'Personal mission'}
          </Label>
          <View
            style={[
              row,
              {
                gap: 4,
                paddingHorizontal: 11,
                paddingVertical: 8,
                borderRadius: 12,
                backgroundColor: tint,
              },
            ]}
          >
            <Label size={14} weight="heavy" color={colors.ink}>
              {expired ? 'Review mission' : paused ? 'Open mission' : 'Continue'}
            </Label>
            <Icon name="right" size={15} color={colors.ink} />
          </View>
        </View>
      </Button>
    );
  }
  if (!workspace)
    return (
      <Button
        accessibilityLabel={'Open mission: ' + m.title}
        onPress={() => openMission(m.id)}
        style={[
          row,
          {
            padding: 12,
            gap: 10,
            borderRadius: 16,
            backgroundColor: highlighted ? '#203e4a' : theme.panel,
            borderWidth: 1,
            borderColor: highlighted ? marker.color + '99' : colors.line,
          },
        ]}
      >
        {members[0] ? (
          <View style={{ borderRadius: 13, overflow: 'hidden' }}>
            <CasePortrait member={members[0]} size={highlighted ? 54 : 44} />
          </View>
        ) : (
          <View
            style={[
              center,
              { width: 38, height: 38, borderRadius: 13, backgroundColor: marker.color + '17' },
            ]}
          >
            <Icon name={marker.icon} color={marker.color} size={21} />
          </View>
        )}
        <View style={{ flex: 1, gap: 4 }}>
          <View style={[row, { gap: 6, flexWrap: 'wrap', justifyContent: 'space-between' }]}>
            <Label weight="heavy" size={12} color={marker.color}>
              {recovery && !started ? 'RECOVERY' : status.toUpperCase()}
              {m.minutes && !expired ? '  ·  ' + duration : ''}
              {m.active && steps.length
                ? '  ·  ' + checked.length + '/' + steps.length + ' steps'
                : ''}
            </Label>
          </View>
          {!!title && (
            <Label weight="bold" size={14} color={colors.muted}>
              {title}
            </Label>
          )}
          <Label weight="heavy" size={highlighted ? 18 : 16} numberOfLines={started ? 4 : 3}>
            {m.title}
          </Label>
          {scheduled && details && (
            <Label size={13} color="#d4bdff">
              {plannedTime(details.when)}
            </Label>
          )}
          {clash && (!m.startedAt || paused) && m.active && (
            <Label size={12} color={colors.gold}>
              Timer in use
            </Label>
          )}
        </View>
        <Icon name="right" color={marker.color} size={17} />
      </Button>
    );
  return (
    <View
      style={{
        gap: 12,
        paddingTop: 4,
      }}
    >
      <View style={[row, { gap: 6 }]}>
        <Icon name={marker.icon} size={22} color={marker.color} />
        <Label
          weight="heavy"
          size={12}
          color={marker.color}
          style={{ flex: 1, letterSpacing: 0.5 }}
        >
          {recovery
            ? m.startedAt
              ? 'RECOVERY · ' + status.toUpperCase()
              : 'RECOVERY'
            : status.toUpperCase()}
        </Label>
        <Label size={13} color={colors.muted}>
          {plan
            ? 'Session'
            : connected
              ? m.plan && !m.memberId
                ? 'Personal'
                : recovery
                  ? 'Case'
                  : 'Connected'
              : 'Demo'}
          {m.minutes && !expired && !m.startedAt ? ' · ' + duration : ''}
        </Label>
      </View>
      {!!title && (
        <Label weight="bold" size={15} color={marker.color}>
          {title}
        </Label>
      )}
      <Label weight="heavy" size={20}>
        {m.title}
      </Label>
      {scheduled && details && (
        <View style={[row, { backgroundColor: '#302f50', borderRadius: 14, padding: 12, gap: 11 }]}>
          <Icon name="calendar" size={22} color="#ceb4ff" />
          <View style={{ flex: 1, gap: 2 }}>
            <Label weight="heavy" color="#e4d6ff">
              {plannedTime(details.when)}
            </Label>
            <Label color="#c0bedc" size={13}>
              {details.zone.replaceAll('_', ' ').split('/').pop()} time
            </Label>
          </View>
        </View>
      )}
      {!!details?.resource && <Label>{details.resource}</Label>}
      {!!members.length && (showMember || members.length > 1) && !(m.plan && phase === 'help') && (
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
              <CasePortrait member={person} size={members.length === 1 ? 52 : 44} />
              <Label size={16} weight="bold" style={{ flexShrink: 1 }}>
                {members.length > 1 && person.id === m.memberId ? '★ ' : ''}
                {person.name}
              </Label>
            </Button>
          ))}
        </View>
      )}
      {m.active && phase === 'run' && !editingSteps && !!m.minutes && !!m.startedAt && (
        <Timer
          fullscreen={fullscreen}
          key={m.startedAt}
          mission={m}
          paused={paused}
          clash={clash}
        />
      )}
      {clash && (!m.startedAt || paused) && m.active && phase === 'run' && !editingSteps && (
        <View style={{ gap: 5, backgroundColor: colors.ink, borderRadius: 15, padding: 12 }}>
          <Label size={14} color={colors.gold} weight="bold">
            Another timer is running
          </Label>
          <Button
            style={row}
            onPress={() => openMission(running.id)}
            accessibilityLabel="View running timer"
          >
            <Label style={{ flex: 1 }} numberOfLines={2} weight="bold">
              {running.title}
            </Label>
            <Icon name="right" size={16} color={colors.blue} />
          </Button>
          <Action
            title="Pause current timer"
            icon="pause"
            disabled={blocked}
            onPress={() =>
              running.local
                ? changeLocal(running, { action: 'pause' })
                : controlMission(running.id, 'pause')
            }
          />
          {caseFailure?.id === running.id && (
            <Label accessibilityRole="alert">{caseFailure.text}</Label>
          )}
        </View>
      )}
      {connected && m.plan && m.active && phase === 'run' && !editingSteps && (
        <Label size={13} color={colors.muted}>
          Finish this plan here. Filing a report won’t complete it.
        </Label>
      )}
      {m.active && phase === 'run' && !editingSteps && (!clash || (m.startedAt && !paused)) && (
        <View style={row}>
          {!m.startedAt ? (
            <View style={{ flex: 1 }}>
              <Action
                primary
                disabled={blocked}
                icon="play"
                title={early ? 'Start now' : 'Start mission'}
                onPress={() =>
                  plan ? changeLocal(m, { action: 'start', early }) : startMission(m.id)
                }
              />
            </View>
          ) : (
            <>
              {!expired && (
                <Button
                  style={[
                    row,
                    center,
                    {
                      flex: 1,
                      minHeight: 50,
                      borderRadius: 15,
                      backgroundColor: paused ? colors.blue : '#304462',
                    },
                  ]}
                  disabled={blocked}
                  onPress={() =>
                    !plan
                      ? controlMission(m.id, paused ? 'resume' : 'pause')
                      : changeLocal(m, { action: paused ? 'resume' : 'pause' })
                  }
                >
                  <Icon
                    name={paused ? 'play' : 'pause'}
                    size={19}
                    color={paused ? colors.ink : colors.paper}
                  />
                  <Label weight="heavy" color={paused ? colors.ink : colors.paper}>
                    {paused ? 'Resume' : 'Pause'}
                  </Label>
                </Button>
              )}
              {!paused && (
                <Button
                  style={[
                    row,
                    center,
                    { flex: 1.35, minHeight: 50, borderRadius: 15, backgroundColor: '#73e1c3' },
                  ]}
                  disabled={blocked}
                  onPress={() =>
                    details && !details.people.length
                      ? plan
                        ? changeLocal(m, { action: 'finish' })
                        : controlMission(m.id, 'skip')
                      : setPhase('help')
                  }
                >
                  <Icon name="check" size={21} color={colors.ink} />
                  <Label weight="heavy" color={colors.ink}>
                    Finish
                  </Label>
                </Button>
              )}
            </>
          )}
        </View>
      )}
      {m.active &&
        phase === 'run' &&
        !!m.startedAt &&
        (editingSteps ? (
          <ChecklistEditor
            steps={steps}
            checked={checked}
            close={() => editSteps(false)}
            save={(values, done) => {
              setWorkingSteps((old) => ({ ...old, [m.id]: values }));
              setChecks((old) => ({ ...old, [m.id]: done }));
              cue('tick');
            }}
          />
        ) : (
          <Button
            onPress={() => editSteps(true)}
            style={[row, { borderTopWidth: 1, borderColor: colors.line, paddingTop: 6 }]}
          >
            <Icon name="missions" color={colors.blue} size={19} />
            <Label weight="bold" size={15} style={{ flex: 1 }}>
              {steps.length ? 'Checklist · ' + checked.length + '/' + steps.length : 'Add steps'}
            </Label>
            <Icon name={steps.length ? 'pencil' : 'plus'} color={colors.blue} size={18} />
          </Button>
        ))}
      {m.active && !m.startedAt && !!steps.length && phase === 'run' && (
        <View style={{ gap: 10 }}>
          <Label size={14} weight="heavy" color={colors.muted}>
            Mission steps · {steps.length}
          </Label>
          {steps.map((step, i) => (
            <View key={i} style={[row, { gap: 10 }]}>
              <View
                style={[
                  center,
                  { width: 25, height: 25, backgroundColor: '#2b4460', borderRadius: 8 },
                ]}
              >
                <Label weight="heavy" color={colors.blue} size={13}>
                  {i + 1}
                </Label>
              </View>
              <Label style={{ flex: 1 }} size={15}>
                {step}
              </Label>
            </View>
          ))}
        </View>
      )}
      {m.active &&
        !!m.startedAt &&
        !editingSteps &&
        (phase === 'run' || phase === 'cancel') &&
        (
          <>
            {stepIds.filter((i) => !checked.includes(i)).map(renderStep)}
            {doneIds.length > 0 && (
              <CompletedGroup key={m.id} title="Checked steps" count={doneIds.length}>
                {doneIds.map(renderStep)}
              </CompletedGroup>
            )}
          </>
        )}
      {editingSteps ? null : !m.active ? (
        <>
          {!!m.local?.note && <Label>{m.local.note}</Label>}
          {!!m.local?.difficulty && <Label>Difficulty {m.local.difficulty}/5</Label>}
          <Action title="Try again" onPress={copy} />
        </>
      ) : phase === 'help' ? (
        <>
          <View style={row}>
            <Officer motion={motion} size={76} happy />
            <View style={{ flex: 1, gap: 3 }}>
              <Label color={colors.blue} weight="heavy" size={12}>
                MISSION DEBRIEF
              </Label>
              <Label weight="heavy" size={20}>
                Did it help?
              </Label>
              {connected && m.plan && (
                <Label size={14} color={colors.muted}>
                  {primary
                    ? 'Only ' + primary.name + ' can earn credit for “It worked”.'
                    : m.memberId
                      ? 'Only the primary character can earn credit.'
                      : 'Personal plan · No character credit'}
                </Label>
              )}
            </View>
          </View>
          <View style={{ gap: 7 }}>
            {results.map((r) => (
              <Button
                key={r.value}
                style={[
                  row,
                  {
                    justifyContent: 'flex-start',
                    gap: 10,
                    borderRadius: 14,
                    minHeight: 50,
                    paddingHorizontal: 15,
                    backgroundColor: verdict[r.value].color + '18',
                  },
                ]}
                disabled={blocked}
                onPress={() => {
                  if (!plan) {
                    void finishMission(m.id, r.value);
                    return;
                  }
                  rate(r.value);
                  setPhase('notes');
                }}
              >
                <Icon size={17} color={verdict[r.value].color} name={verdict[r.value].icon} />
                <Label weight="heavy" size={16} style={{ flex: 1 }} color={verdict[r.value].color}>
                  {r.label}
                </Label>
                <Icon name="right" color={verdict[r.value].color} size={16} />
              </Button>
            ))}
          </View>
          <Action
            title="Haven’t tried it yet"
            onPress={() => {
              setPhase('run');
              setPanel(undefined);
            }}
          />
          {details && (
            <Action
              title="Skip rating"
              disabled={blocked}
              onPress={() =>
                plan ? changeLocal(m, { action: 'finish' }) : controlMission(m.id, 'skip')
              }
            />
          )}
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
          <View
            style={[
              wrap,
              {
                gap: 10,
                alignItems: 'stretch',
                borderTopWidth: 1,
                borderColor: colors.line,
                paddingTop: 12,
              },
            ]}
          >
            <Button
              style={[
                row,
                center,
                {
                  gap: 7,
                  flexBasis: 120,
                  flexGrow: 1,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  borderRadius: 14,
                  backgroundColor: '#85bcff14',
                },
              ]}
              onPress={plan && !m.startedAt ? () => editPlan(plan) : copy}
            >
              <Icon name={plan && !m.startedAt ? 'pencil' : 'copy'} size={17} color={colors.blue} />
              <Label
                style={{ flexShrink: 1, textAlign: 'center' }}
                size={15}
                weight="bold"
                color={colors.blue}
              >
                {plan && !m.startedAt ? 'Edit' : 'Duplicate'}
              </Label>
            </Button>
            {details && (
              <>
                {phase === 'cancel' && (
                  <ConfirmDialog
                    title="Cancel this attempt?"
                    detail="No result will be recorded."
                    action="Yes, cancel"
                    cancel="Keep mission"
                    icon="close"
                    onCancel={() => setPhase('run')}
                    onConfirm={() => {
                      setPhase('run');
                      if (m.plan) controlMission(m.id, 'cancel');
                      else changeLocal(m, { action: 'cancel' });
                    }}
                  />
                )}
                <Button
                  disabled={blocked}
                  style={[
                    row,
                    center,
                    {
                      gap: 7,
                      flexBasis: 120,
                      flexGrow: 1,
                      paddingHorizontal: 10,
                      paddingVertical: 8,
                      borderRadius: 14,
                      backgroundColor: '#ff807414',
                    },
                  ]}
                  onPress={() => setPhase('cancel')}
                >
                  <Icon name="trash" size={17} color="#ffa99b" />
                  <Label
                    style={{ flexShrink: 1, textAlign: 'center' }}
                    size={15}
                    color="#ffa99b"
                    weight="bold"
                  >
                    Cancel
                  </Label>
                </Button>
              </>
            )}
          </View>
        </>
      )}
      {busy === m.id && <ActivityIndicator accessibilityLabel="Saving" />}
      {caseFailure?.id === m.id && <Label accessibilityRole="alert">{caseFailure.text}</Label>}
    </View>
  );
}
export function MissionOutcome({ memberId }: { memberId?: string }) {
  const {
    outcome,
    clearOutcome,
    motion,
    askBean,
    setIntent,
    setPanel,
    setThread,
    setReferences,
    roster,
    draft,
    pending,
    uncertain,
    setDraft,
    references,
  } = useSession();
  if (!outcome || (memberId && outcome.memberId !== memberId)) return null;
  const { color, icon } = verdict[outcome.result];
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: 6 }}>
      <View
        style={{
          borderRadius: 16,
          backgroundColor: color + '12',
          paddingHorizontal: 12,
          paddingVertical: 9,
        }}
      >
        <View style={[row, { gap: 8 }]}>
          <View
            style={[
              center,
              { width: 30, height: 30, borderRadius: 15, backgroundColor: color + '22' },
            ]}
          >
            <Icon name={icon} size={19} color={color} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Label size={13} color={color} weight="heavy">
              {resultLabel(outcome.result)}
            </Label>
            <Label numberOfLines={2} weight="bold" size={14}>
              {outcome.title}
            </Label>
          </View>
          <Button
            accessibilityLabel="Dismiss result"
            style={[center, { width: 44 }]}
            onPress={clearOutcome}
          >
            <Icon name="close" size={17} color={colors.muted} />
          </Button>
        </View>
        {askBean &&
          !draft &&
          !references.length &&
          !pending &&
          !uncertain &&
          outcome.result !== 'worked' && (
            <Button
              style={[row, center]}
              onPress={() => {
                const person = roster.find((m) => m.id === outcome.memberId);
                setThread([]);
                setIntent('Investigate');
                setReferences([
                  ...(person ? [memberRef(person)] : []),
                  {
                    kind: 'mission',
                    id: outcome.id,
                    title: outcome.title,
                    preview: resultLabel(outcome.result),
                  },
                ]);
                setDraft('What got in the way? Ask me a follow-up, then adjust the mission.');
                router.navigate('/');
                setPanel('Conversation');
              }}
            >
              <Icon name="idea" size={16} color={colors.blue} />
              <Label weight="bold" color={colors.blue} size={14}>
                Adjust with Bean
              </Label>
            </Button>
          )}
        {outcome.result === 'worked' && (
          <OrderOffer key={outcome.id} id={outcome.id} title={outcome.title} />
        )}
      </View>
      {!!outcome.updates.length && <EventBean event={outcome.updates[0].event} />}
      {outcome.updates.map((update) => (
        <UpdateCard key={update.member.id + update.event} update={update} motion={motion} />
      ))}
    </View>
  );
}
function OrderOffer({ id, title }: { id: string; title: string }) {
  const { orders, setOrders, memoryLabel } = useSession();
  const [value, write] = useState('Next time, I’ll try this — ' + title);
  const [editing, edit] = useState(false);
  const [hidden, hide] = useState(false);
  if (hidden || orders[id]) return null;
  return (
    <View style={{ gap: 8 }}>
      {editing ? (
        <>
          <Label weight="heavy">Standing order · {memoryLabel}</Label>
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
        <Button style={[row, { paddingLeft: 38, gap: 5 }]} onPress={() => edit(true)}>
          <Icon name="plus" color={colors.blue} size={15} />
          <Label size={14} color={colors.blue} weight="bold">
            Save as standing order
          </Label>
        </Button>
      )}
    </View>
  );
}

export function Recovery({
  dispatchMission,
  suspect,
  reportId,
  notification = false,
  compact = false,
}: {
  suspect: Suspect;
  reportId?: string;
  dispatchMission?: Mission;
  notification?: boolean;
  compact?: boolean;
}) {
  const {
    connected,
    caseLog,
    openMission,
    changeCase,
    missions,
    editPlan,
    setPanel,
    setReferences,
    setIntent,
    setThread,
  } = useSession();
  const [notes, showNotes] = useState(false);
  const [confirm, ask] = useState(false);
  const assignment =
    connected && missions.find((m) => available(m) && !m.local && m.memberId === suspect.id);
  const event = caseLog.find((e) => e.memberId === suspect.id && e.stage === 'Jailbreak');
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
  function practice() {
    editPlan({
      ...planFor(goal, [ref]),
      minutes: 2,
      name: 'Recovery · ' + suspect.name,
      recovery: event?.id ?? suspect.id,
    });
  }
  const review = () => {
    if (notification && assignment) return openMission(assignment.id);
    setPanel(undefined);
    router.push({ pathname: '/character', params: { id: suspect.id, tab: 'missions' } });
  };
  return (
    <View
      style={{
        padding: compact ? 3 : 12,
        gap: 8,
        borderRadius: 17,
        backgroundColor: dispatchMission ? '#432239' : '#342b3b',
        borderWidth: 1,
        borderColor: dispatchMission ? '#ad4867' : '#ff99783d',
      }}
    >
      {!compact && !notification && (
        <View style={row}>
          <View style={{ borderRadius: 13, overflow: 'hidden' }}>
            <CasePortrait member={suspect} size={50} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Label weight="heavy" size={12} color="#ffab92" style={{ letterSpacing: 1 }}>
              {suspect.cleanDays
                ? 'RECOVERY · ' +
                  suspect.cleanDays +
                  (suspect.cleanDays === 1 ? ' MISSION CREDIT' : ' MISSION CREDITS')
                : 'JAILBREAK'}
            </Label>
            <Label size={17} weight="heavy">
              {suspect.name}
              {suspect.cleanDays ? '' : ' is back'}
            </Label>
          </View>
        </View>
      )}
      {dispatchMission && (
        <Button
          style={[row, { borderTopWidth: 1, borderColor: '#ffffff20', paddingTop: 8 }]}
          accessibilityLabel={'Open mission: ' + dispatchMission.title}
          onPress={() => openMission(dispatchMission.id)}
        >
          <View style={{ flex: 1, gap: 3 }}>
            <Label weight="heavy" color="#ffa9b7" size={12}>
              RECOVERY
              {dispatchMission.startedAt
                ? ' · ' + (dispatchMission.pausedAt ? 'PAUSED' : 'STARTED')
                : dispatchMission.minutes
                  ? ' · ' + dispatchMission.minutes + ' MIN'
                  : ''}
            </Label>
            <Label weight="bold">{dispatchMission.title}</Label>
          </View>
          <Icon name="right" color="#ffa9b7" size={19} />
        </Button>
      )}
      {notification && assignment && (
        <Label size={15} color="#e0dcea">
          {assignment.title}
        </Label>
      )}
      <View style={[row, { gap: 6, flexWrap: 'wrap', justifyContent: 'space-between' }]}>
        {compact && !!suspect.cleanDays && (
          <Label style={{ paddingLeft: 10 }} color={colors.gold} size={14}>
            {suspect.cleanDays}
            {suspect.cleanDays === 1 ? ' mission credit' : ' mission credits'}
          </Label>
        )}
        {response && !connected ? (
          <Action
            title="Confirm it’s contained again"
            primary
            onPress={() => changeCase(suspect, undefined, response.id)}
          />
        ) : (
          (!connected || notification) && (
            <Button
              onPress={assignment ? review : practice}
              style={[
                row,
                center,
                {
                  flexGrow: 1,
                  backgroundColor: colors.blue,
                  borderRadius: 13,
                  paddingHorizontal: 10,
                  gap: 6,
                },
              ]}
              accessibilityLabel={
                connected && !assignment ? 'Create recovery plan' : 'Review recovery mission'
              }
            >
              <Icon name="missions" color={colors.ink} size={17} />
              <Label weight="heavy" size={14} color={colors.ink}>
                {connected && !assignment ? 'Create plan' : 'Recovery mission'}
              </Label>
            </Button>
          )
        )}
        <Button
          style={[row, center, { paddingHorizontal: 8, gap: 4 }]}
          accessibilityState={{ expanded: notes }}
          onPress={() => showNotes(!notes)}
        >
          {compact && <Icon name="history" size={18} color={colors.muted} />}
          <Label size={14} color={colors.paper} weight="bold">
            Case notes
          </Label>
          <Icon name={notes ? 'up' : 'down'} size={15} />
        </Button>
      </View>
      {notes && (
        <View
          style={{
            gap: 9,
            padding: compact ? 10 : 0,
            paddingTop: 10,
            borderTopColor: '#ffffff22',
            borderTopWidth: 1,
          }}
        >
          <Label size={14} color={colors.muted}>
            {connected
              ? 'Earlier progress is safe. Successful connected missions count once per day after the sighting.'
              : 'Your earlier progress is safe. What changed this time?'}
          </Label>
          {previous?.result && (
            <View style={{ gap: 3 }}>
              <Label size={13} color={verdict[previous.result].color} weight="heavy">
                Last strategy · {resultLabel(previous.result)}
              </Label>
              <Label size={15}>{previous.title}</Label>
            </View>
          )}
          {helpful && helpful.id !== previous?.id && !response && (
            <Button
              style={{ gap: 5 }}
              onPress={() =>
                editPlan({
                  ...planFor(helpful.title, [ref]),
                  minutes: helpful.minutes,
                  recovery: event?.id ?? suspect.id,
                })
              }
            >
              <Label color={colors.gold} weight="bold">
                Worked before · Review a replay
              </Label>
              <Label>{helpful.title}</Label>
            </Button>
          )}

          <Action
            title="Investigate with Bean"
            onPress={() => {
              setReferences((old) => [
                ref,
                ...old.filter((r) => r.id !== ref.id || r.kind !== ref.kind),
              ]);
              setThread([]);
              setIntent('Investigate');
              setPanel(undefined);
              router.dismissTo('/');
            }}
          />

          {connected && (!notification || assignment) && (
            <Action title="Customize recovery mission" onPress={practice} />
          )}
        </View>
      )}
    </View>
  );
}
