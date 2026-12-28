import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/art/symbols';
import { Animated, View } from 'react-native';
import { Button, Label, ConfirmDialog, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import type { Member } from '@/services/precinct';
import { useSession } from '../session';
import { CelebrationModal } from '../academy/celebration-modal';
import { demoRank, InsigniaPatch, useRevealScale } from '../academy/rank';
import { allPracticedToday, currentLevel, practiceOnce, trainedOn } from '../academy/demo-progress';
import { Meter, AmountSheet } from '../agenda/measure';
import { achieved, nextStep, unitName } from '../agenda/model';
import { ReminderButton } from '../agenda/reminder-button';
import { HabitIcon } from './habits';
import { DayPicker } from './add-habit';

function LevelRibbon({
  best,
  level,
  onClose,
}: {
  best: number;
  level: number;
  onClose: () => void;
}) {
  const { motion } = useSession();
  const scale = useRevealScale(motion);
  const rank = demoRank(best);
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Button
        accessibilityLiveRegion="polite"
        accessibilityHint="Dismiss level announcement"
        onPress={onClose}
        style={[
          row,
          {
            gap: 9,
            padding: 10,
            backgroundColor: '#44341f',
            borderWidth: 1,
            borderColor: colors.gold,
            borderRadius: 14,
          },
        ]}
      >
        <InsigniaPatch rank={rank} />
        <View style={{ flex: 1 }}>
          <Label weight="heavy" color={colors.gold}>
            Level {level} reached!
          </Label>
          <Label size={13}>Bean salutes. “That’s my squad.”</Label>
        </View>
        <Label color={colors.gold}>×</Label>
      </Button>
    </Animated.View>
  );
}

function PracticeMark({ done, color }: { done: boolean; color: string }) {
  return (
    <View style={[center, {
      width: 23, height: 23, borderRadius: 12, borderWidth: 1.5,
      borderColor: color, backgroundColor: done ? color : 'transparent',
    }]}>
      {done && <Icon name="check" size={17} color={colors.ink} />}
    </View>
  );
}

export function QuickLog({
  member: m,
  afterSave,
  integrated = false,
  calendar = false,
  roster,
  children,
}: {
  member: Member;
  integrated?: boolean;
  calendar?: boolean;
  roster?: {
    open: () => void;
    pin: () => void;
    detail: string;
    portrait?: ReactNode;
    progress?: ReactNode;
  };
  afterSave?: () => void;
  children?: ReactNode;
}) {
  const {
    appearance: { showXP, names, minimal, portraits },
    onDuty,
    confirmChange,
    encounters,
    motion,
    shift,
    busy,
    caseFailure,
    connected,
    logPractice,
    cue,
    changeCase,
    pins,
    planner: { reminders },
  } = useSession();
  const reminderTime = reminders.times['habit:' + m.id];
  const [editor, edit] = useState(false);
  const [more, expand] = useState(false);
  const [confirm, ask] = useState(false);
  const [help, backup] = useState(false);
  const [showDays, toggleDays] = useState(false);
  const [award, announce] = useState<{ best: number; level: number; day: string }>();
  const [full, celebrate] = useState(false);
  if (m.archived) return null;
  const jail = m.kind === 'jail';
  const goal = shift.goal(m.id);
  const entry = shift.entry(m.id);
  const measured = !jail && goal.unit !== 'Check';
  const pinned = pins.includes(m.id);
  const compact = calendar || !!roster;
  const rest = entry?.note === 'Rest';
  const amount = entry?.amount ?? 0;
  const step = measured && !rest ? nextStep(goal, amount, shift.pace) : 0;
  const status = shift.status(m);
  const filed = status === 'Credit earned' || status === 'It happened' || status === 'Practiced';
  const credited =
    m.kind === 'academy' &&
    (m.source === 'server' ? m.lastPractice === shift.day : trainedOn(m.id, shift.today));
  const ink = jail ? '#ffd394' : '#89edd0';
  function primary() {
    if (jail || filed) {
      expand(!more);
      return;
    }
    if (m.kind === 'academy' && m.source === 'demo') {
      const before = currentLevel(m.id, m.level);
      const next = practiceOnce(m.id, m);
      if (next?.day) {
        shift.markPractice(m.id);
        confirmChange(m.habit + ' · Practice logged');
        const rosterDone = allPracticedToday(
          onDuty.filter((r) => r.kind === 'academy' && r.source === 'demo').map((r) => r.id),
          next.day,
        );
        const leveled = next.level > before;
        if (leveled) encounters.signal('practice', m.id);
        if (leveled && showXP) announce({ best: next.best, level: next.level, day: shift.day });
        celebrate(rosterDone && !minimal);
        cue(leveled ? 'promotion' : rosterDone ? 'badge' : 'worked');
      }
      expand(false);
    } else ask(true);
  }
  // Check-ins and completed practices already open the menu. Give them one tap target.
  const disclosure = jail || filed;
  const earnsXp = showXP && !jail && !filed && !credited && !entry?.note;
  const action = jail
    ? status === 'It happened'
      ? 'Sighting filed'
      : (status ?? 'Check in')
    : filed
      ? status === 'Credit earned'
        ? status
        : 'Practiced today'
      : entry?.note === 'Rest'
        ? 'Rest today · Resume'
        : connected && achieved(entry)
          ? 'Done locally · File practice'
          : status
            ? 'Small step · Finish'
            : credited && showXP
              ? 'Log practice · XP earned'
              : 'Log practice';
  const panel = calendar ? 'transparent' : roster ? palette[m.kind].panel
    : children ? '#192941' : jail ? '#292a38' : '#153331';
  const checkedIn = jail && !!status;
  const actionLabel = action + (earnsXp ? ' · +25 XP' : '') + ' · ' + m.habit;
  const detail = [
    calendar && reminderTime,
    measured && !rest && (amount + ' of ' + goal.target + ' ' + unitName(goal, goal.target)),
    measured && shift.light && !rest && !achieved(entry) && !!goal.minimum && 'Min ' + goal.minimum,
    measured && connected && achieved(entry) && !filed && 'File practice',
    !jail && rest && 'Rest today',
    !jail && !measured && !rest && !filed && action !== 'Log practice' && action,
    !jail && !measured && filed && 'Done today',
    roster?.detail,
  ].filter(Boolean).join(' · ');
  const options = (
    <Button
      accessibilityLabel={'Options for ' + m.habit}
      accessibilityState={{ expanded: more }}
      onPress={() => expand(!more)}
      style={[center, { width: 44 }]}
    >
      <Icon name={more ? 'up' : 'down'} size={20} color={compact ? colors.muted : ink} />
    </Button>
  );
  const increment = step > 0 && (
    <Button accessibilityLabel={'Add ' + step + ' ' + unitName(goal, step) + ' to ' + m.habit}
      onPress={() => {
        shift.logAmount(m, shift.day, amount + step);
        confirmChange(m.habit + ' · ' + (amount + step) + ' ' + unitName(goal, amount + step));
      }}
      style={[center, { minWidth: 44, backgroundColor: ink + '16', borderRadius: 12, paddingHorizontal: 9 }]}>
      <Label weight="bold" size={14} color={ink}>{calendar ? 'Log ' : '+'}{step} {unitName(goal, step)}</Label>
    </Button>
  );
  const canUndo = shift.canUndo(m);
  const undo = canUndo && (
    <Button
      accessibilityLabel={'Undo ' + m.habit + ' entry'}
      disabled={!!busy}
      onPress={() => {
        shift.undo(m);
        confirmChange(m.habit + ' · Entry undone');
        announce(undefined);
        expand(false);
        backup(false);
      }}
      style={[
        row,
        { gap: 5, paddingHorizontal: 10, backgroundColor: '#84baff10', borderRadius: 12 },
      ]}
    >
      <Icon name="undo" color={colors.blue} size={16} />
      <Label size={14} weight="bold" color={colors.blue}>
        Undo
      </Label>
    </Button>
  );
  const divider = jail ? '#f5bd682f' : '#84f2c42b';
  return (
    <View
      style={{
        backgroundColor: panel,
        borderRadius: integrated || calendar || roster ? 0 : 14,
        borderWidth: children && !calendar ? 1 : 0,
        borderTopWidth: !compact && (integrated || children) ? 1 : 0,
        borderColor: divider,
        overflow: 'hidden',
      }}
    >
      {compact ? (
        <View style={[row, { gap: calendar && (jail || measured) ? 12 : 4, paddingLeft: measured || jail ? 14 : 4, paddingRight: jail ? 12 : 6, paddingVertical: 8 }]}>
          {calendar && portraits && (measured || jail) && (
            <Icon name={jail ? 'lock' : goal.unit === 'Minutes' ? 'clock' : goal.unit === 'Pages' ? 'pages' : 'target'}
              size={23} color={jail ? ink : colors.blue} />
          )}
          {!jail && !measured && (
            <Button accessibilityLabel={actionLabel} accessibilityState={filed ? { expanded: more } : undefined}
              disabled={!!busy} onPress={primary} style={[center, { width: 44 }]}>
              <PracticeMark done={filed} color={ink} />
            </Button>
          )}
          <Button
            onPress={roster ? roster.open : () => expand(!more)}
            accessibilityLabel={[(roster ? 'Open ' : 'Details for ') + m.habit, detail].filter(Boolean).join(', ')}
            accessibilityState={roster ? undefined : { expanded: more }}
            style={[row, { flex: 1, gap: 9, justifyContent: 'flex-start', paddingVertical: 3 }]}
          >
            {roster?.portrait}
            {calendar && !portraits && <HabitIcon habit={m.habit} />}
            <View style={{ flex: 1, gap: 3 }}>
              <Label weight="bold" size={16} color={filed && !jail && !measured ? colors.muted : colors.paper}>
                {m.habit}
              </Label>
              {!!detail && <Label size={13} color={measured && achieved(entry) ? ink : colors.muted}>{detail}</Label>}
              {roster?.progress}
            </View>
          </Button>
          {jail ? (
            <Button accessibilityLabel={actionLabel} accessibilityState={{ expanded: more }}
              disabled={!!busy} onPress={primary}
              style={[row, { gap: 4, maxWidth: '46%', paddingHorizontal: 10, borderRadius: 13, backgroundColor: checkedIn ? '#79ebc71a' : ink + '12' }]}>
              {checkedIn && <Icon name="check" size={15} color={palette.academy.accent} />}
              <Label weight="bold" size={14} color={checkedIn ? palette.academy.accent : ink} style={{ flexShrink: 1 }}>
                {busy === m.id ? 'Saving…' : action}
              </Label>
              <Icon name={more ? 'up' : 'down'} size={14} color={ink} />
            </Button>
          ) : (
            <>
              {!calendar && increment}
              {options}
            </>
          )}
        </View>
      ) : measured ? (
        <View style={[row, { gap: 10, padding: 10 }]}>
          {children}
          <Meter member={m} expanded={more} options={() => expand(!more)} />
        </View>
      ) : (
        <View style={[row, { gap: children ? 10 : 0, padding: children ? 10 : 0 }]}>
          {children}
          <Button
            accessibilityLabel={actionLabel}
            accessibilityState={disclosure ? { expanded: more } : undefined}
            disabled={!!busy}
            onPress={primary}
            style={[
              row,
              {
                flex: 1,
                gap: 7,
                paddingHorizontal: children ? 0 : 14,
                paddingVertical: 5,
              },
            ]}
          >
            {children ? (
              <View style={{ flex: 1, gap: 3 }}>
                <Label weight="heavy" size={16}>
                  {m.habit}
                </Label>
                <View style={[row, { gap: 5 }]}>
                  {!jail && <PracticeMark done={filed} color={ink} />}
                  <Label weight="bold" size={14} color={ink} style={{ flexShrink: 1 }}>
                    {busy === m.id ? 'Saving…' : action}
                    {earnsXp ? ' · +25 XP' : ''}
                  </Label>
                </View>
              </View>
            ) : (
              <>
                {jail && !checkedIn ? <Icon name="missions" size={18} color={ink} />
                  : <PracticeMark done={filed || checkedIn} color={checkedIn ? palette.academy.accent : ink} />}
                <Label weight="heavy" size={14} color={checkedIn ? palette.academy.accent : ink} style={{ flex: 1 }}>
                  {busy === m.id ? 'Saving…' : action}
                </Label>
                {earnsXp && (
                  <Label weight="heavy" size={13} color={colors.gold}>
                    +25 XP
                  </Label>
                )}
              </>
            )}
            {disclosure && <Icon name={more ? 'up' : 'down'} color={ink} size={17} />}
          </Button>
          {!disclosure && (
            <>
              <View style={{ width: 1, height: 22, backgroundColor: divider }} />
              {options}
            </>
          )}
        </View>
      )}
      {!!goal.weekly && (!compact ? !measured : more) && (
        <Label size={13} style={{ paddingHorizontal: 12, paddingBottom: 8 }} color={ink}>
          {shift.week(m.id)} of {goal.weekly} days this week
        </Label>
      )}
      {showXP && shift.promotion?.id === m.id && shift.promotion.day === shift.day && filed && (
        <LevelRibbon
          best={shift.promotion.best}
          level={shift.promotion.level}
          onClose={shift.dismissPromotion}
        />
      )}
      {showXP && award && award.day === shift.day && filed && (
        <LevelRibbon best={award.best} level={award.level} onClose={() => announce(undefined)} />
      )}
      {full && (
        <CelebrationModal
          celebration={{
            title: 'Full roster!',
            message: 'Every active recruit practiced today. Great work, Officer!',
          }}
          motion={motion}
          onClose={() => celebrate(false)}
        />
      )}
      {editor && <AmountSheet member={m} day={shift.day} close={() => edit(false)} />}
      {more && (
        <View
          style={{
            padding: 12,
            gap: 5,
            backgroundColor: panel,
            borderTopWidth: 1,
            borderColor: divider,
          }}
        >
          {calendar && increment}
          {calendar && children}
          {roster && jail && !names && m.stage !== 'Jailbreak' && (
            <Label size={13} color={colors.muted}>Case status · {m.stage}</Label>
          )}
          {measured && connected && achieved(entry) && !filed && (
            <Button style={center} onPress={() => ask(true)}>
              <Label weight="bold" color={ink}>
                File practice{showXP && (credited ? ' · XP already earned' : ' · +25 XP')}
              </Label>
            </Button>
          )}
          {!filed && !measured && (jail || status !== 'Small step') && (
            <View style={[row, { gap: 6, flexWrap: 'wrap' }]}>
              {(jail
                ? (['Avoided', 'Close call', 'It happened'] as const)
                : (['Small step'] as const)
              ).map((v) => (
                <Button
                  key={v}
                  onPress={() => {
                    if (v === 'It happened') {
                      ask(true);
                      return;
                    }
                    shift.annotate(m.id, v);
                    confirmChange(m.habit + ' · ' + v);
                    cue(v === 'Avoided' ? 'worked' : 'tick');
                    expand(false);
                  }}
                  style={[
                    center,
                    {
                      flexGrow: 1,
                      paddingHorizontal: 9,
                      borderRadius: 12,
                      backgroundColor: jail ? '#483a37' : '#235048',
                    },
                  ]}
                >
                  <View style={[row, { gap: 5 }]}>
                    {!jail && <Icon name="target" color={ink} size={18} />}
                    <Label size={14} weight="bold" color={ink}>
                      {v === 'Small step' ? 'Log a small step' : v}
                    </Label>
                  </View>
                </Button>
              ))}
            </View>
          )}
          {!jail && (
            <Button style={[row, { gap: 8 }]} onPress={() => edit(true)}>
              <Icon name="settings" size={17} color={colors.blue} />
              <Label size={14} weight="bold" color={colors.blue} style={{ flexShrink: 1 }}>
                {measured ? 'Edit amount, goal or rest day' : 'Goal or rest day'}
              </Label>
            </Button>
          )}
          {filed && jail ? (
            <View style={[row, { alignItems: 'flex-start', gap: 8 }]}>
              <Icon name="idea" size={18} color={colors.gold} />
              <Label size={15} style={{ flex: 1 }}>
                {m.tip || 'Step away from the cue for a minute. What could you put out of reach?'}
              </Label>
            </View>
          ) : jail ? (
            <Button
              onPress={() => backup(!help)}
              accessibilityState={{ expanded: help }}
              style={row}
            >
              <Icon name="idea" color={colors.gold} size={18} />
              <Label color={colors.blue} weight="bold" size={14}>
                {help ? 'Hide tip' : 'Show tip'}
              </Label>
            </Button>
          ) : null}
          {help && !filed && <Label>{m.tip || 'What could you put out of reach?'}</Label>}
          {(filed || (measured && connected && !achieved(entry))) && (
            <Label size={13} color={colors.muted}>
            {measured && !filed
              ? 'Reach your minimum or target to file practice.'
              : connected
                  ? 'Saved to your record. This entry cannot be undone.'
                  : !canUndo
                    ? 'This sighting is linked to a recovery mission.'
                    : jail
                      ? m.stage === 'Jailbreak'
                        ? 'Undo removes this sighting and any jailbreak it triggered.'
                        : 'Undo removes today’s sighting.'
                      : credited
                        ? 'Undo removes this note. Your training credit stays.'
                        : showXP ? 'Undo restores your previous XP and streak.' : 'Undo restores your previous streak.'}
            </Label>
          )}
          {!!((children && names && !calendar) || undo) && (
            <View style={[row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
              {children && names && !calendar && (
                <Label size={13} color={colors.muted}>
                  {m.name}
                </Label>
              )}
              {undo}
            </View>
          )}
          {roster && !pinned && (
            <Button style={row} onPress={roster.pin}>
              <Icon name="calendar" size={17} color={colors.blue} />
              <Label color={colors.blue} weight="bold" size={14}>Add to calendar</Label>
            </Button>
          )}
          {pinned && (
            <View style={[row, { gap: 4 }]}>
              <Button style={[row, { gap: 6, flex: 1, justifyContent: 'flex-start' }]}
                accessibilityState={{ expanded: showDays }} onPress={() => toggleDays(!showDays)}>
                <Icon name="calendar" size={17} color={colors.blue} />
                <Label size={14} weight="bold" color={colors.blue} style={{ flexShrink: 1 }}>Schedule</Label>
                <Icon name={showDays ? 'up' : 'down'} size={14} color={colors.blue} />
              </Button>
              <Label size={13} color={colors.muted}>{reminders.times['habit:' + m.id] ?? 'Reminder'}</Label>
              <ReminderButton member={m} />
            </View>
          )}
          {pinned && showDays && !goal.weekly && (
            <DayPicker
              days={shift.weekdays[m.id] ?? []}
              select={(days) => {
                shift.setWeekdays((old) => ({ ...old, [m.id]: days }));
                const summary = days.length ? days.map(day => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day]).join(', ') : 'Every day';
                confirmChange(m.habit + ' · ' + summary);
              }}
            />
          )}
          {pinned && showDays && !!goal.weekly && (
            <Label color={colors.muted} size={13}>Flexible schedule · {goal.weekly} days per week</Label>
          )}
          {roster && pinned && showDays && (
            <Button style={row} onPress={roster.pin}>
              <Label color={colors.blue} weight="bold" size={14}>Remove from calendar</Label>
            </Button>
          )}
        </View>
      )}
      {confirm && (
        <ConfirmDialog
          title={jail ? 'File a sighting?' : 'Practiced ' + m.habit + '?'}
          detail={
            jail
              ? connected
                ? m.habit +
                  ' happened today. This can reset mission credits or reopen a case. This cannot be undone.'
                : 'Log ' +
                  m.habit +
                  ' for today? This can reopen a case. You can undo it before starting recovery.'
              : credited
                ? 'Your mission already earned today’s credit. This only records the habit.'
                : 'Files one practice report for today. This cannot be undone.'
          }
          action={jail ? 'File sighting' : 'Log practice'}
          icon="check"
          cancel="Go back"
          onCancel={() => ask(false)}
          onConfirm={async () => {
            ask(false);
            expand(false);
            if (connected) {
              if (await logPractice(m.id, jail)) afterSave?.();
            } else if (m.kind === 'jail') {
              shift.annotate(m.id, 'It happened', changeCase(m));
              confirmChange(m.habit + ' · Sighting filed');
            }
          }}
        />
      )}
      {caseFailure?.id === m.id && <Label color={colors.gold}>{caseFailure.text}</Label>}
    </View>
  );
}
