import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '@/components/art/symbols';
import { Animated, useWindowDimensions } from 'react-native';
import { View, usePalette } from '@/components/themed';
import { Button, Label, ConfirmDialog, center, row } from '@/components/ui';
import { colors, habitColors, palette } from '@/constants/precinct';
import type { Member, Recruit } from '@/services/precinct';
import { useSession } from '../session';
import { InsigniaPatch, RosterProgress, Streak, useRevealScale } from '../academy/rank';
import { activeStreak, allPracticedToday, trainedOn, useDemoProgress, type PracticeAward } from '../academy/demo-progress';
import { Correction, Meter } from '../agenda/measure';
import { ChecklistMark, checklistLead, checklistLine } from '../agenda/completion';
import { checklistTime } from '../agenda/schedule';
import { achieved, resisted, resistanceStreak, unitName } from '../agenda/model';
import { HabitProfileButton, departmentName } from './identity';
import { useRevealRow } from './habit-list';
import { checkInChoice, HabitActions } from './habit-menu';
import { dailyAmount } from './everyday-actions';

function LevelRibbon({ award }: { award: PracticeAward }) {
  const { motion } = useSession();
  const scale = useRevealScale(motion);
  const { rank, promoted, level } = award;
  const title = [promoted && 'Promoted to ' + rank, level && 'Level ' + level].filter(Boolean).join(' · ');
  return (
    <Animated.View accessibilityLiveRegion="polite" style={{ transform: [{ scale }] }}>
      <View style={[row, center, { gap: 7, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 9, backgroundColor: colors.gold + '12' }]}>
        <InsigniaPatch rank={rank} />
        <Label size={14} weight="heavy" color={colors.gold} style={{ flexShrink: 1 }}>{title}</Label>
      </View>
    </Animated.View>
  );
}

function StreakCount({ days, badge }: { days: number; badge: boolean }) {
  if (!days) return null;
  if (badge) return <Streak days={days} />;
  return (
    <View accessible accessibilityLabel={days + '-day streak'} style={[row, { gap: 2 }]}>
      <Icon name="flame" color={habitColors.jail} size={17} />
      <Label weight="bold" color={habitColors.jail} size={14}>{days}</Label>
    </View>
  );
}

function DemoStreak({ member, badge }: { member: Extract<Recruit, { source: 'demo' }>; badge: boolean }) {
  const progress = useDemoProgress(member.id, member);
  return <StreakCount days={activeStreak(progress)} badge={badge} />;
}

export function HabitStreak({ member, badge = false }: { member: Member; badge?: boolean }) {
  const { shift } = useSession();
  if (member.kind === 'academy' && member.source === 'demo') return <DemoStreak member={member} badge={badge} />;
  const days = member.kind === 'jail'
    ? resistanceStreak(shift.journal, member.id, shift.day, shift.status(member))
    : member.streak;
  return <StreakCount days={days} badge={badge} />;
}

function HabitTitle({ member, children }: { member: Member; children: ReactNode }) {
  return (
    <View style={[row, { flexWrap: 'wrap', columnGap: 7, rowGap: 2 }]}>
      <View style={{ maxWidth: '100%' }}>{children}</View>
      <HabitStreak member={member} />
    </View>
  );
}

export function QuickLog({
  member: m,
  afterSave,
  profile = false,
  calendar = false,
  open,
  onOpenChange,
  expanded,
  onExpand,
  children,
}: {
  member: Member;
  profile?: boolean;
  calendar?: boolean;
  open?: boolean;
  onOpenChange?: (show: boolean) => void;
  expanded?: boolean;
  onExpand?: (next: boolean) => void;
  afterSave?: () => void;
  children?: ReactNode;
}) {
  const {
    appearance: { showXP, minimal, names, layout },
    onDuty,
    pins,
    preferences,
    confirmChange,
    shift,
    busy,
    caseFailure,
    connected,
    logPractice,
    cue,
    planner: { reminders },
  } = useSession();
  const theme = usePalette();
  const reminderTime = reminders.times['habit:' + m.id];
  const { width, fontScale } = useWindowDimensions();
  const narrow = width / fontScale < 360;
  const item = useRef<React.ComponentRef<typeof View>>(null);
  const reveal = useRevealRow();
  const roster = !!onExpand;
  const cards = roster && layout === 'Cards';
  const file = cards && !minimal;
  const everyday = roster || profile;
  const [localOpen, expand] = useState(false);
  const setExpanded = onExpand ?? onOpenChange ?? expand;
  const [undoing, setUndoing] = useState(false);
  const [explaining, explain] = useState(false);
  useEffect(() => {
    if (!explaining) return;
    const timer = setTimeout(() => explain(false), 6000);
    return () => clearTimeout(timer);
  }, [explaining]);
  const more = profile || (expanded ?? open ?? localOpen);
  function openMenu() {
    explain(false);
    setUndoing(false);
    setExpanded(!more);
  }
  const [confirm, ask] = useState(false);
  if (m.archived) return null;
  const jail = m.kind === 'jail';
  const showLink = calendar && !minimal;
  const department = departmentName(m.kind, minimal);
  function openProfile() {
    cue('file');
    router.push({ pathname: '/character', params: { id: m.id } });
  }
  const goal = shift.goal(m.id);
  const entry = shift.entry(m.id);
  const measured = !jail && goal.unit !== 'Check';
  const compact = calendar || everyday;
  const rest = entry?.note === 'Rest';
  const amount = entry?.amount ?? 0;
  const status = shift.status(m);
  const filed = status === 'Credit earned' || status === 'It happened' || status === 'Practiced';
  const credited =
    m.kind === 'academy' &&
    (m.source === 'server' ? m.lastPractice === shift.day : trainedOn(m.id, shift.today));
  const ink = habitColors[m.kind];
  const done = filed || achieved(entry);
  function primary() {
    if ((everyday || calendar) && !jail && done && (!filed || shift.canUndo(m))) {
      setUndoing(true);
      return;
    }
    if (jail || done || rest) {
      openMenu();
      return;
    }
    // Keep awards with the journal when Today moves a row to Completed.
    if (calendar || measured || everyday || m.source === 'demo') {
      const earned = shift.logAmount(m, shift.day, goal.target);
      const squadDone = !minimal && m.source === 'demo' && allPracticedToday(
        onDuty.filter(r => r.kind === 'academy' && r.source === 'demo').map(r => r.id),
        shift.today.toDateString(),
      );
      if (squadDone) confirmChange('Full roster! Every recruit practiced today.');
      else if (!earned || !showXP) confirmChange(m.habit + ' · Done today');
    } else ask(true);
  }
  // Check-ins and completed practices already open the menu. Give them one tap target.
  const disclosure = jail || done || rest;
  const earnsXp = showXP && !connected && !jail && !done && !credited && !entry?.note;
  const choice = jail ? checkInChoice(m, status) : undefined;
  const statusColor = choice?.color ?? ink;
  const action = jail
    ? choice?.label ?? 'Check in'
    : filed
      ? status === 'Credit earned'
        ? status
        : 'Practiced today'
      : entry?.note === 'Rest'
        ? 'Skipped today · Undo'
        : connected && achieved(entry)
          ? 'Done locally · File practice'
          : status
            ? 'Small step · Finish'
            : credited && showXP
              ? 'Log practice · XP earned'
              : 'Log practice';
  const panel = calendar || roster ? 'transparent' : profile ? jail ? '#292b39' : '#1b3639'
    : children ? '#192941' : jail ? '#292a38' : '#153331';
  const checkedIn = !!choice;
  const actionLabel = action + (earnsXp ? ' · +25 XP' : '') + ' · ' + m.habit;
  const scheduled = calendar && pins.includes(m.id);
  const when = scheduled ? checklistTime(reminderTime, shift.weekdays[m.id] ?? [], goal.weekly) : '';
  const detail = measured && connected && achieved(entry) && !filed ? 'Done locally'
    : measured && achieved(entry) && amount < goal.target ? 'Minimum met'
    : status === 'Small step' ? 'Started'
    : when;
  const logged = jail ? checkedIn : done;
  const partial = !jail && !done && !rest && (amount > 0 || entry?.note === 'Small step' || status === 'Small step');
  const total = measured && !rest ? dailyAmount(goal, amount) : undefined;
  const title = total ?? choice?.label ?? (logged ? 'Done' : rest ? 'Skipped' : partial ? 'Update' : 'Check in');
  const paper = file && jail;
  const tint = paper ? status === 'It happened' ? '#942e25' : logged ? '#165c43' : '#75471b'
    : logged ? statusColor : partial ? theme?.blue ?? '#a9c8ef' : roster && !rest ? ink : '#c5cedb';
  const checkbox = (
    <Button accessibilityRole="checkbox" accessibilityState={{ checked: done }}
      accessibilityLabel={(done ? 'Review ' : 'Complete ') + m.habit}
      accessibilityHint={measured && !done ? 'Set today’s total to ' + goal.target + ' ' + unitName(goal, goal.target) : undefined}
      disabled={!!busy} onPress={primary} style={checklistLead}>
      <ChecklistMark done={done} fraction={measured ? amount / goal.target : 0} />
    </Button>
  );
  const options = (
    <Button accessibilityLabel={'Options for ' + m.habit} accessibilityState={{ expanded: more }}
      onPress={openMenu}
      style={[row, { gap: 4, paddingHorizontal: 10, borderRadius: 13, backgroundColor: ink + (more ? '2b' : '16') }]}>
      <Label size={14} weight="bold" color={ink}>Options</Label>
      <Icon name={more ? 'up' : 'down'} size={14} color={ink} />
    </Button>
  );
  const idleFill = calendar
    ? (logged || partial ? '24' : '1c')
    : logged || rest ? '13' : roster ? '18' : '21';
  const actionWidth = narrow ? (width < 334 && !total ? 84 : 96) : width / fontScale < 380 ? 100 : 110;
  const rosterWidth = total ? (narrow ? 96 : 106) : narrow ? 82 : 92;
  const logButton = (
    <Button accessibilityLabel={total ? m.habit + ', ' + amount + ' of ' + goal.target + ' ' + unitName(goal, goal.target)
        : title + ' · ' + m.habit} accessibilityState={{ expanded: more }}
      accessibilityHint={more ? 'Hide daily actions' : total ? 'Show options to log or correct the total' : 'Show daily actions'} onPress={openMenu}
      style={[center, { width: calendar ? actionWidth : rosterWidth, maxWidth: '42%' }]}>
      <View style={[row, center, {
        minHeight: cards ? 40 : 35, width: '100%', borderRadius: 11, paddingVertical: 5, paddingHorizontal: narrow ? 3 : 5, gap: 3,
        backgroundColor: tint + (more ? '26' : file ? '20' : idleFill),
        borderWidth: 1, borderColor: more ? tint + '96' : calendar || file ? 'transparent' : tint + '38',
      }]}>
        {logged && !jail && !calendar && !narrow && !total && <Icon name="check" color={tint} size={13} />}
        <Label color={tint} size={narrow ? 13 : 14} weight="heavy"
          style={{ textAlign: 'center', flexShrink: 1 }}>
          {busy === m.id ? 'Saving…' : title}
        </Label>
        <Icon name={more ? 'up' : 'down'} size={15} color={tint} />
      </View>
    </Button>
  );
  const ribbon = showXP && shift.promotion?.id === m.id && shift.promotion.day === shift.day
    ? <LevelRibbon award={shift.promotion} /> : null;
  const actions = (
    <HabitActions key={m.id + shift.day} member={m} profile={profile} afterSave={afterSave} complete={primary} ribbon={ribbon} />
  );
  const divider = jail ? '#f5bd682f' : '#84f2c42b';
  return (
    <View ref={item}
      style={{
        backgroundColor: file ? jail ? '#2c3242' : '#1d3e3d' : cards ? palette[m.kind].panel : more && (calendar || roster) ? '#ffffff08' : panel,
        borderRadius: calendar ? 14 : cards ? 16 : roster ? 0 : 18,
        borderWidth: profile || cards || (!compact && children) ? 1 : 0,
        borderColor: divider,
        overflow: 'hidden',
      }}
    >
      {undoing && (
        <Correction title={'Clear ' + m.habit + '?'} message={credited ? 'Your training credit stays.' : 'This removes today’s win.'}
          cancel={() => setUndoing(false)}
          confirm={() => {
            if (shift.canUndo(m)) shift.undo(m);
            else shift.logAmount(m, shift.day, 0);
            setUndoing(false);
            setExpanded(false);
          }} />
      )}
      {profile ? null : roster ? (
        <View style={[row, { paddingHorizontal: narrow ? 8 : 10, paddingVertical: cards ? 12 : 8, gap: 6,
          backgroundColor: paper ? '#ffedce' : 'transparent', borderRadius: paper ? 14 : 0 }]}>
          {children}
          {logButton}
        </View>
      ) : calendar ? (
        <View style={checklistLine(narrow)}>
          {jail ? resisted(status) ? (
            <Button accessibilityLabel={'Review ' + m.habit + ' check-in'} accessibilityState={{ expanded: more }}
              onPress={openMenu} style={checklistLead}><ChecklistMark done /></Button>
          ) : (
            <Button accessibilityLabel={'Why does ' + m.habit + ' have a lock?'} accessibilityState={{ expanded: explaining }}
              onPress={() => explain(!explaining)} onBlur={() => explain(false)} style={checklistLead}>
              <Icon name="lock" size={20} color={explaining ? ink : colors.muted} />
            </Button>
          ) : rest ? <View style={checklistLead}><Icon name="pause" size={20} color={colors.muted} /></View> : checkbox}
          <HabitProfileButton member={m} size={narrow ? 28 : 32} onPress={openProfile}
            label={['Open ' + m.habit + ' profile', department, detail].filter(Boolean).join(', ')}>
            <View style={{ flex: 1, gap: 3 }}>
              <HabitTitle member={m}>
                <Label weight="bold" size={narrow ? 14 : 16} style={(jail ? resisted(status) : done) ? { color: colors.muted, textDecorationLine: 'line-through' } : undefined}>
                  {m.habit}
                </Label>
              </HabitTitle>
              {preferences.unopenedProfiles.includes(m.id)
                ? <Label size={13} weight="bold" color={colors.blue}>View habit</Label>
                : !!detail && detail !== 'Daily' && <Label size={13} color={colors.muted} style={{ lineHeight: 19 }}>{detail}</Label>}
            </View>
          </HabitProfileButton>
          {logButton}
        </View>
      ) : measured ? (
        <View style={[row, { gap: 10, padding: 10 }]}>
          {children}
          <Meter member={m} expanded={more} options={openMenu} />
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
                  {!jail && <ChecklistMark done={done} />}
                  <Label weight="bold" size={14} color={ink} style={{ flexShrink: 1 }}>
                    {busy === m.id ? 'Saving…' : action}
                    {earnsXp ? ' · +25 XP' : ''}
                  </Label>
                </View>
              </View>
            ) : (
              <>
                {jail && !resisted(status) ? <Icon name="missions" size={18} color={statusColor} />
                  : <ChecklistMark done={done || checkedIn} />}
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
      {calendar && jail && explaining && !resisted(status) && (
        <View style={{ marginHorizontal: 9, marginBottom: 8, borderRadius: 12, padding: 11, backgroundColor: '#283b59' }}>
          <View style={{ position: 'absolute', top: -5, left: 11, transform: [{ rotate: '45deg' }],
            width: 12, height: 12, backgroundColor: '#283b59' }} />
          <Label accessibilityLiveRegion="polite" size={14}>
            {checkedIn ? 'Bad habits use a check-in. Tap your result to review it.'
              : 'For bad habits, tap Check in. Avoided and Resisted both count as wins.'}
          </Label>
        </View>
      )}
      {more && (
        <View onLayout={() => { if ((roster || calendar) && item.current) reveal(item.current); }} style={{
          padding: profile ? 14 : 10, paddingBottom: roster ? 6 : undefined,
          gap: 9, borderTopWidth: profile ? 0 : 1, borderColor: divider,
          backgroundColor: profile ? 'transparent' : '#0c192a70',
        }}>
          {actions}
          {showLink && (
            <Button onPress={openProfile} accessibilityHint={'Open the linked ' + department + ' profile'}
              style={[row, center, { gap: 6, borderTopWidth: 1, borderColor: divider, paddingTop: 6 }]}>
              <Icon name={m.kind} size={16} color={ink} />
              <Label size={14} weight="bold" color={ink} style={{ flexShrink: 1 }}>
                View profile · {names && m.name && m.name !== m.habit ? m.name : department}
              </Label>
              <Icon name="right" size={14} color={ink} />
            </Button>
          )}
        </View>
      )}
      {cards && showXP && m.kind === 'academy' && <RosterProgress member={m} />}
      {!!goal.weekly && !compact && !measured && (
        <Label size={13} style={{ paddingHorizontal: 12, paddingBottom: 8 }} color={ink}>
          {shift.week(m.id)} of {goal.weekly} days this week
        </Label>
      )}
      {!more && ribbon}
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
      {!more && caseFailure?.id === m.id && <Label color={colors.gold}>{caseFailure.text}</Label>}
    </View>
  );
}
