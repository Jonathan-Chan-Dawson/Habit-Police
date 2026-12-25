import { useState, type ReactNode } from 'react';
import { Animated, View } from 'react-native';
import { Button, Label, ConfirmDialog, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import type { Member } from '@/services/precinct';
import { useSession } from '../session';
import { CelebrationModal } from '../academy/celebration-modal';
import { demoRank, InsigniaPatch, useRevealScale } from '../academy/rank';
import {
  allPracticedToday,
  currentLevel,
  practiceOnce,
  undoPractice,
} from '../academy/demo-progress';
import { DayPicker } from './add-habit';

function LevelRibbon({
  before,
  level,
  onClose,
}: {
  before: number;
  level: number;
  onClose: () => void;
}) {
  const { motion } = useSession();
  const scale = useRevealScale(motion);
  const rank = demoRank(level);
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
            {rank !== demoRank(before)
              ? 'Promoted to ' + rank + ' · Lv ' + level
              : 'Level ' + level + ' reached!'}
          </Label>
          <Label size={13}>Bean salutes. “That’s my squad.”</Label>
        </View>
        <Label color={colors.gold}>×</Label>
      </Button>
    </Animated.View>
  );
}

export function QuickLog({
  member: m,
  afterSave,
  children,
}: {
  member: Member;
  afterSave?: () => void;
  children?: ReactNode;
}) {
  const {
    onDuty,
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
  } = useSession();
  const [more, expand] = useState(false);
  const [confirm, ask] = useState(false);
  const [help, backup] = useState(false);
  const [award, announce] = useState<{ before: number; level: number; day: string }>();
  const [full, celebrate] = useState(false);
  if (m.archived) return null;
  const jail = m.kind === 'jail';
  const status = shift.status(m);
  const filed = status === 'Credit earned' || status === 'It happened' || status === 'Practiced';
  const credited = m.kind === 'academy' && m.source === 'server' && m.lastPractice === shift.day;
  const ink = jail ? '#ffd394' : '#89edd0';
  function primary() {
    if (jail || filed) {
      expand(!more);
      return;
    }
    if (m.kind === 'academy' && m.source === 'demo') {
      const before = currentLevel(m.id, m.level);
      const next = practiceOnce(m.id, m);
      if (next) {
        shift.annotate(m.id);
        const rosterDone = allPracticedToday(
          onDuty.filter((r) => r.kind === 'academy' && r.source === 'demo').map((r) => r.id),
          next.day,
        );
        const leveled = next.level > before;
        if (leveled) encounters.signal('practice', m.id);
        if (leveled) announce({ before, level: next.level, day: shift.day });
        celebrate(rosterDone);
        cue(leveled ? 'promotion' : rosterDone ? 'badge' : 'worked');
      }
      expand(false);
    } else ask(true);
  }
  const action = jail
    ? (status ?? 'Check in')
    : filed
      ? status === 'Credit earned'
        ? 'Credit earned'
        : '✓ Practiced today'
      : status
        ? 'Small step · Finish'
        : credited
          ? 'Log practice'
          : 'Log practice · +25 XP';
  return (
    <View style={{ gap: 4 }}>
      <View style={[row, { gap: 4, flexWrap: 'wrap' }]}>
        {children}
        <Button
          accessibilityLabel={action + ' · ' + m.habit}
          disabled={!!busy}
          onPress={primary}
          style={[
            center,
            {
              flex: children ? 0 : 1,
              minWidth: children ? 76 : undefined,
              backgroundColor: jail ? '#392f33' : '#183c39',
              borderRadius: 13,
              paddingHorizontal: 6,
            },
          ]}
        >
          <Label weight="heavy" size={14} color={ink}>
            {children && !jail ? (filed ? '✓ Done' : status ? 'Finish' : 'Log') : action}
          </Label>
        </Button>
        <Button
          accessibilityLabel={'Options for ' + m.habit}
          accessibilityState={{ expanded: more }}
          onPress={() => expand(!more)}
          style={[center, { minWidth: 44, borderRadius: 13, backgroundColor: '#ffffff0d' }]}
        >
          <Label color={colors.muted} weight="heavy">
            {more ? '×' : '•••'}
          </Label>
        </Button>
      </View>
      {award && award.day === shift.day && filed && (
        <LevelRibbon
          before={award.before}
          level={award.level}
          onClose={() => announce(undefined)}
        />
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
      {more && (
        <View style={{ padding: 10, gap: 6, backgroundColor: '#162437', borderRadius: 14 }}>
          {!filed && (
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
                    cue(v === 'Avoided' ? 'worked' : 'tick');
                    expand(false);
                  }}
                  style={[
                    center,
                    {
                      flexGrow: 1,
                      paddingHorizontal: 9,
                      borderRadius: 12,
                      backgroundColor: '#29405a',
                    },
                  ]}
                >
                  <Label size={14} weight="bold">
                    {v}
                  </Label>
                </Button>
              ))}
            </View>
          )}
          {jail && (
            <Button onPress={() => backup(!help)}>
              <Label color={colors.blue} weight="bold">
                Need backup?
              </Label>
            </Button>
          )}
          {help && (
            <Label>
              {m.tip || 'Step away from the cue for a minute. What could you put out of reach?'}
            </Label>
          )}
          <Label size={13} color={colors.muted}>
            {filed
              ? jail
                ? 'Sighting filed. Take the next step when you’re ready.'
                : status === 'Credit earned'
                  ? 'The server reports training credit today.'
                  : 'Practice recorded for today.'
              : jail
                ? 'Avoided and Close call are notes on this device. Only successful missions earn clean days.'
                : 'Try one page, one minute or one rep. A small step is a note, without full credit.'}
          </Label>
          {status && (!filed || (!connected && !jail)) && (
            <Button
              onPress={() => {
                if (filed) {
                  undoPractice(m.id);
                  announce(undefined);
                }
                shift.annotate(m.id);
                expand(false);
                cue('tick');
              }}
            >
              <Label color={colors.gold}>Undo entry</Label>
            </Button>
          )}
          {pins.includes(m.id) && (
            <DayPicker
              days={shift.weekdays[m.id] ?? []}
              select={(days) => shift.setWeekdays((old) => ({ ...old, [m.id]: days }))}
            />
          )}
        </View>
      )}
      {confirm && (
        <ConfirmDialog
          title={jail ? 'File a sighting?' : 'Practiced ' + m.habit + '?'}
          detail={
            jail
              ? m.habit +
                ' happened today. This can reset clean days or reopen a case. This cannot be undone.'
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
              await logPractice(m.id, jail);
              afterSave?.();
            } else if (m.kind === 'jail') {
              shift.annotate(m.id, 'It happened');
              changeCase(m);
            }
          }}
        />
      )}
      {caseFailure?.id === m.id && <Label color={colors.gold}>{caseFailure.text}</Label>}
    </View>
  );
}
