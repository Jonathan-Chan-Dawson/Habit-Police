import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/art/symbols';
import { Animated, View } from 'react-native';
import { Button, Label, ConfirmDialog, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import type { Member } from '@/services/precinct';
import { useSession } from '../session';
import { CelebrationModal } from '../academy/celebration-modal';
import { demoRank, InsigniaPatch, useRevealScale } from '../academy/rank';
import { allPracticedToday, currentLevel, practiceOnce, trainedOn } from '../academy/demo-progress';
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

export function QuickLog({
  member: m,
  afterSave,
  integrated = false,
  children,
}: {
  member: Member;
  integrated?: boolean;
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
  const [award, announce] = useState<{ best: number; level: number; day: string }>();
  const [full, celebrate] = useState(false);
  if (m.archived) return null;
  const jail = m.kind === 'jail';
  const status = shift.status(m);
  const filed = status === 'Credit earned' || status === 'It happened' || status === 'Practiced';
  const credited = m.kind === 'academy' && (m.source === 'server' ? m.lastPractice === shift.day : trainedOn(m.id, shift.today));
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
        const rosterDone = allPracticedToday(
          onDuty.filter((r) => r.kind === 'academy' && r.source === 'demo').map((r) => r.id),
          next.day,
        );
        const leveled = next.level > before;
        if (leveled) encounters.signal('practice', m.id);
        if (leveled) announce({ best: next.best, level: next.level, day: shift.day });
        celebrate(rosterDone);
        cue(leveled ? 'promotion' : rosterDone ? 'badge' : 'worked');
      }
      expand(false);
    } else ask(true);
  }
  // Check-ins and completed practices already open the menu. Give them one tap target.
  const disclosure = jail || filed;
  const earnsXp = !jail && !filed && !credited;
  const action = jail
    ? status === 'It happened'
      ? 'Sighting filed'
      : (status ?? 'Check in')
    : filed
      ? status === 'Credit earned'
        ? status
        : 'Practiced today'
      : status
        ? 'Small step · Finish'
        : credited ? 'Log practice · XP earned' : 'Log practice';
  const panel = children ? '#192941' : jail ? '#292a38' : '#153331';
  const canUndo = shift.canUndo(m);
  const undo = canUndo && (
    <Button
      accessibilityLabel={'Undo ' + m.habit + ' entry'}
      disabled={!!busy}
      onPress={() => {
        shift.undo(m);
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
        borderRadius: integrated ? 0 : 14,
        borderWidth: children ? 1 : 0,
        borderTopWidth: integrated || children ? 1 : 0,
        borderColor: divider,
        overflow: 'hidden',
      }}
    >
      <View style={[row, { gap: children ? 10 : 0, padding: children ? 10 : 0 }]}>
        {children}
        <Button
          accessibilityLabel={action + (earnsXp ? ' · +25 XP' : '') + ' · ' + m.habit}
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
                <Icon
                  name={filed && !jail ? 'check' : jail ? 'missions' : 'plus'}
                  color={ink}
                  size={15}
                />
                <Label weight="bold" size={14} color={ink} style={{ flexShrink: 1 }}>
                  {busy === m.id ? 'Saving…' : action}
                  {earnsXp ? ' · +25 XP' : ''}
                </Label>
              </View>
            </View>
          ) : (
            <>
              <View
                style={[
                  center,
                  { height: 23, width: 23, borderRadius: 12, backgroundColor: ink + '20' },
                ]}
              >
                <Icon name={jail ? 'missions' : filed ? 'check' : 'plus'} size={15} color={ink} />
              </View>
              <Label weight="heavy" size={14} color={ink} style={{ flex: 1 }}>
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
            <Button
              accessibilityLabel={'Options for ' + m.habit}
              accessibilityState={{ expanded: more }}
              onPress={() => expand(!more)}
              style={[center, { width: children ? 44 : 49 }]}
            >
              <Icon name={more ? 'up' : 'more'} size={20} color={ink} />
            </Button>
          </>
        )}
      </View>
      {award && award.day === shift.day && filed && (
        <LevelRibbon
          best={award.best}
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
        <View
          style={{
            padding: 12,
            gap: 8,
            backgroundColor: panel,
            borderTopWidth: 1,
            borderColor: divider,
          }}
        >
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
                      backgroundColor: jail ? '#483a37' : '#235048',
                    },
                  ]}
                >
                  <View style={[row, { gap: 5 }]}>
                    {!jail && <Icon name="target" color={ink} size={18} />}
                    <Label size={14} weight="bold" color={ink}>
                      {v}
                    </Label>
                  </View>
                </Button>
              ))}
            </View>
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
              <Label color={colors.blue} weight="bold">
                {help ? 'Hide tip' : 'Show a tip'}
              </Label>
            </Button>
          ) : null}
          {help && !filed && <Label>{m.tip || 'What could you put out of reach?'}</Label>}
          <Label size={13} color={colors.muted}>
            {filed
              ? connected
                ? 'Saved to your record. This entry cannot be undone.'
                : !canUndo
                  ? 'This sighting is linked to a recovery mission.'
                  : jail
                    ? m.stage === 'Jailbreak'
                      ? 'Undo removes this sighting and any jailbreak it triggered.'
                      : 'Undo removes today’s sighting.'
                    : credited
                      ? 'Undo removes this note. Your training credit stays.'
                      : credited ? 'Undo removes the practice entry. Your training credit stays.' : 'Undo restores your previous XP and streak.'
              : jail
                ? 'Avoided and Close call stay on this device. Earn mission credits with successful missions.'
                : 'One page, one minute, one rep. Save a note without using today’s practice credit.'}
          </Label>
          {!!(children || undo) && (
            <View style={[row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
              {children && (
                <Label size={13} color={colors.muted}>
                  {m.name}
                </Label>
              )}
              {undo}
            </View>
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
            }
          }}
        />
      )}
      {caseFailure?.id === m.id && <Label color={colors.gold}>{caseFailure.text}</Label>}
    </View>
  );
}
