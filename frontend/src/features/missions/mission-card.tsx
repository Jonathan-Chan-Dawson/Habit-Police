import { ChecklistStep } from './checklist-step';
import { Timer } from './mission-timer';
import { FocusLog } from '../agenda/focus-log';
import { changeFocus } from '../agenda/focus';
import { results, resultLabel, verdict } from './mission-outcome';
import { Action, wrap, fieldStyle, StepList } from './mission-editor';
import {
  available,
  linked,
  plannedTime,
  replayPlan,
  operationName,
} from '@/services/attempt';
import { Icon } from '@/components/art/symbols';
import { Officer } from '@/components/art/officer';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator } from 'react-native';
import { View, TextInput } from '@/components/themed';
import { CasePortrait } from '../characters/identity';
import { router } from 'expo-router';
import { ConfirmDialog, Button, Label, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { useSession } from '@/features/session';
import type { Mission, MissionResult } from '@/services/precinct';
import { clock, timerLeft } from '@/services/timer';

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

export function MissionCard({
  mission: m,
  showMember = true,
  workspace = false,
  fullscreen = false,
}: {
  mission: Mission;
  showMember?: boolean;
  workspace?: boolean;
  fullscreen?: boolean;
}) {
  const {
    roster,
    shift,
    busy,
    startMission,
    appearance,
    planner,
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
  const [finishedAt, stopTiming] = useState<number>();
  const [rating, rate] = useState<MissionResult>();
  const [note, write] = useState('');
  const [difficulty, score] = useState<number>();
  const focus = planner.focus && m.id === 'focus:' + planner.focus.id ? planner.focus : undefined;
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
  const steps = focus ? [] : workingSteps[m.id] ?? details?.steps ?? (parts.length > 1 ? parts : []);
  // Check state and edits use original indices, even when two steps have identical text.
  const stepIds = steps.map((_, i) => i);
  const doneIds = stepIds.filter((i) => checked.includes(i));
  function renderStep(i: number) {
    const done = checked.includes(i);
    return (
      <ChecklistStep key={i} step={steps[i]} done={done} disabled={!m.startedAt || paused}
        onPress={() => {
          cue(done ? 'tick' : 'watch');
          setChecks(old => ({ ...old, [m.id]: done ? checked.filter(n => n !== i) : [...checked, i] }));
        }} />
    );
  }
  const blocked = !!busy || !!uncertain;
  const clash = !!m.minutes && !!running && running.id !== m.id;
  function toggleTimer(mission: Mission, action: 'pause' | 'resume') {
    if (mission.id.startsWith('focus:')) {
      if (!planner.focus || (action === 'resume' && clash)) return;
      planner.setFocus(changeFocus(planner.focus, action));
      cue(action === 'pause' ? 'pause' : 'start');
    } else if (mission.local) changeLocal(mission, { action });
    else void controlMission(mission.id, action);
  }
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
  const reviewing = !!focus && (expired || focus.status === 'review');
  const status = reviewing ? planner.focusReviewLabel : !m.active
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
      {!focus && <View style={[row, { gap: 6 }]}>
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
      </View>}
      {!!title && (
        <Label weight="bold" size={15} color={marker.color}>
          {title}
        </Label>
      )}
      <Label weight="heavy" size={20} style={focus ? { textAlign: 'center' } : undefined}>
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
              accessibilityLabel={appearance.names ? person.name : person.habit}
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
                {appearance.names ? person.name : person.habit}
              </Label>
            </Button>
          ))}
        </View>
      )}
      {reviewing && focus && <FocusLog key={focus.id + focus.day + (shift.journal.entries[focus.day]?.[focus.id]?.amount ?? 0)} focus={focus} />}
      {!reviewing && m.active && phase === 'run' && !editingSteps && !!m.minutes && !!m.startedAt && (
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
            onPress={() => toggleTimer(running, 'pause')}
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
      {!reviewing && m.active && phase === 'run' && !editingSteps && (!clash || (m.startedAt && !paused)) && (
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
                  onPress={() => toggleTimer(m, paused ? 'resume' : 'pause')}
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
              {(!paused || focus) && (
                <Button
                  style={[
                    row,
                    center,
                    { flex: 1.35, minHeight: 50, borderRadius: 15, backgroundColor: '#73e1c3' },
                  ]}
                  disabled={blocked}
                  onPress={() => {
                    if (focus) planner.setFocus(changeFocus(focus, 'finish'));
                    else if (details && !details.people.length) {
                      if (plan) changeLocal(m, { action: 'finish' });
                      else void controlMission(m.id, 'skip');
                    } else {
                      stopTiming(Date.now());
                      setPhase('help');
                    }
                  }}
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
      {!focus && m.active &&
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
      {focus ? (reviewing && focus.checkOff ? null :
        <>
          <Button onPress={() => setPhase('cancel')} style={center}>
            <Label weight="bold" size={14} color={colors.muted}>Discard session</Label>
          </Button>
          {phase === 'cancel' && (
            <ConfirmDialog
              title="Discard this session?"
              detail="No minutes will be added."
              action="Discard"
              cancel="Keep session"
              icon="close"
              onCancel={() => setPhase('run')}
              onConfirm={() => {
                planner.setFocus(undefined);
                setPanel(undefined);
              }}
            />
          )}
        </>
      ) : editingSteps ? null : !m.active ? (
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
                    ? 'Only ' + (appearance.names ? primary.name : primary.habit) + ' can earn credit for “It worked”.'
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
                    void finishMission(m.id, r.value, finishedAt);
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
                ? changeLocal(m, { action: 'finish', result: rating, note, difficulty }, finishedAt)
                : rating && finishMission(m.id, rating, finishedAt)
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
