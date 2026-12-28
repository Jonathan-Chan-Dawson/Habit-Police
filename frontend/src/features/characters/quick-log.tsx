import { useRef, useState, type ReactNode } from 'react';
import { Icon } from '@/components/art/symbols';
import { Animated, View } from 'react-native';
import { Button, Label, ConfirmDialog, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import type { Member } from '@/services/precinct';
import { useSession } from '../session';
import { CelebrationModal } from '../academy/celebration-modal';
import { demoRank, InsigniaPatch, useRevealScale } from '../academy/rank';
import { allPracticedToday, currentLevel, practiceOnce, trainedOn } from '../academy/demo-progress';
import { Meter } from '../agenda/measure';
import { achieved, unitName } from '../agenda/model';
import { HabitIcon } from './habits';
import { checkInChoice } from './habit-menu';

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
    detail: string;
    portrait?: ReactNode;
    progress?: ReactNode;
  };
  afterSave?: () => void;
  children?: ReactNode;
}) {
  const {
    appearance: { showXP, minimal, portraits },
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
    habitMenu,
    setHabitMenu,
    planner: { reminders },
  } = useSession();
  const reminderTime = reminders.times['habit:' + m.id];
  const trigger = useRef<React.ComponentRef<typeof View>>(null);
  const more = habitMenu?.id === m.id;
  function openMenu() {
    if (more) return setHabitMenu(undefined);
    trigger.current?.measureInWindow((x, y, width, height) => {
      if (!width || !height) return;
      setHabitMenu({ id: m.id, calendar, afterSave, anchor: { right: x + width, top: y, bottom: y + height } });
    });
  }
  const [confirm, ask] = useState(false);
  const [award, announce] = useState<{ best: number; level: number; day: string }>();
  const [full, celebrate] = useState(false);
  if (m.archived) return null;
  const jail = m.kind === 'jail';
  const goal = shift.goal(m.id);
  const entry = shift.entry(m.id);
  const measured = !jail && goal.unit !== 'Check';
  const compact = calendar || !!roster;
  const rest = entry?.note === 'Rest';
  const amount = entry?.amount ?? 0;
  const status = shift.status(m);
  const filed = status === 'Credit earned' || status === 'It happened' || status === 'Practiced';
  const credited =
    m.kind === 'academy' &&
    (m.source === 'server' ? m.lastPractice === shift.day : trainedOn(m.id, shift.today));
  const ink = jail ? '#ffd394' : '#89edd0';
  function primary() {
    if (jail || filed) {
      openMenu();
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
    } else ask(true);
  }
  // Check-ins and completed practices already open the menu. Give them one tap target.
  const disclosure = jail || filed;
  const earnsXp = showXP && !jail && !filed && !credited && !entry?.note;
  const choice = jail ? checkInChoice(status) : undefined;
  const statusColor = choice?.color ?? ink;
  const action = jail
    ? choice?.label ?? 'Check in'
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
  const checkedIn = !!choice;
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
    <Button ref={trigger} accessibilityLabel={'Options for ' + m.habit} accessibilityState={{ expanded: more }}
      onPress={openMenu}
      style={[row, { gap: 4, paddingHorizontal: 10, borderRadius: 13, backgroundColor: ink + (more ? '2b' : '16') }]}>
      <Label size={14} weight="bold" color={ink}>Options</Label>
      <Icon name={more ? 'up' : 'down'} size={14} color={ink} />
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
        <View style={[row, { gap: calendar && (jail || measured) ? 12 : 4, paddingLeft: measured || jail ? 14 : 4, paddingRight: 12, paddingVertical: 8 }]}>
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
            onPress={roster ? roster.open : openMenu}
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
            <Button ref={trigger} accessibilityLabel={actionLabel} accessibilityState={{ expanded: more }}
              disabled={!!busy} onPress={primary}
              style={[row, { gap: 4, maxWidth: '46%', paddingHorizontal: 8, borderRadius: 13, backgroundColor: statusColor + (more ? '2b' : '16') }]}>
              {status === 'Avoided' && <Icon name="check" size={15} color={statusColor} />}
              <Label weight="bold" size={14} color={statusColor} style={{ flexShrink: 1 }}>
                {busy === m.id ? 'Saving…' : status === 'It happened' ? 'Did it' : action}
              </Label>
              <Icon name={more ? 'up' : 'down'} size={14} color={statusColor} />
            </Button>
          ) : options}
        </View>
      ) : measured ? (
        <View style={[row, { gap: 10, padding: 10 }]}>
          {children}
          <Meter member={m} expanded={more} options={openMenu} optionsRef={trigger} />
        </View>
      ) : (
        <View style={[row, { gap: children ? 10 : 0, padding: children ? 10 : 0 }]}>
          {children}
          <Button
            ref={disclosure ? trigger : undefined}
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
                {jail && status !== 'Avoided' ? <Icon name="missions" size={18} color={statusColor} />
                  : <PracticeMark done={filed || checkedIn} color={statusColor} />}
                <Label weight="heavy" size={14} color={statusColor} style={{ flex: 1 }}>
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
      {!!goal.weekly && !compact && !measured && (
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
      {confirm && (
        <ConfirmDialog
          title={'Practiced ' + m.habit + '?'}
          detail={credited
            ? 'Your mission already earned today’s credit. This only records the habit.'
            : 'Files one practice report for today. This cannot be undone.'}
          action="Log practice"
          icon="check"
          cancel="Go back"
          onCancel={() => ask(false)}
          onConfirm={async () => {
            ask(false);
            if (await logPractice(m.id)) afterSave?.();
          }}
        />
      )}
      {caseFailure?.id === m.id && <Label color={colors.gold}>{caseFailure.text}</Label>}
    </View>
  );
}
