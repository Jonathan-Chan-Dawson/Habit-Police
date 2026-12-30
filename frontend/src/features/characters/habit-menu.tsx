import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, useWindowDimensions } from 'react-native';
import { View, paint, usePalette } from '@/components/themed';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '@/components/art/symbols';
import { ActionDialog, Button, ConfirmDialog, Label, center, row } from '@/components/ui';
import { colors, habitColors } from '@/constants/precinct';
import type { Member, Suspect } from '@/services/precinct';
import { useSession } from '../session';
import { trainedOn } from '../academy/demo-progress';
import { useRevealScale } from '../academy/rank';
import { CasePortrait } from './identity';
import { HabitIcon } from './habits';
import { checkInCue, checkInLabels, practiceIncrement, resistedLine } from './everyday-actions';
import { AmountSheet, Correction, skipDetail } from '../agenda/measure';
import { achieved, resisted, unitName } from '../agenda/model';
import { HabitSchedule } from './habit-schedule';
import { FocusButton } from '../agenda/focus-button';


const choices = [
  { value: 'Avoided', detail: 'I stayed clear of it. That counts as a win.', color: habitColors.academy },
  { value: 'Close call', detail: 'I stopped myself. That counts!', color: habitColors.resisted },
  { value: 'It happened', detail: 'I did it today.', color: colors.incident },
] as const;

export function checkInChoice(member: Suspect, status?: string) {
  const index = choices.findIndex(choice => choice.value === status);
  return index < 0 ? undefined : { ...choices[index], label: checkInLabels(member.habit, member.checkInLabel)[index] };
}

function SuspectReaction({ member, line }: { member: Suspect; line: string }) {
  const { motion } = useSession();
  const scale = useRevealScale(motion);
  return (
    <View style={[row, center, { gap: 6 }]}>
      <Animated.View style={{ transform: [{ scale }] }}><CasePortrait member={member} size={28} /></Animated.View>
      <Label style={{ flexShrink: 1 }} size={13} color={colors.paper}>{member.name} · “{line}”</Label>
    </View>
  );
}

function ActionTile({ label, name, hint, active, color, disabled, press, children }: {
  label: string; name?: string; hint?: string; active?: boolean; color: string;
  disabled?: boolean; press: () => void; children: React.ReactNode;
}) {
  const { width, fontScale } = useWindowDimensions();
  return (
    <Button accessibilityLabel={name ?? label} accessibilityHint={hint} accessibilityState={{ selected: active }}
      disabled={disabled} onPress={press} style={[s.tile, { backgroundColor: color + (active ? '28' : '10') }]}>
      {children}
      {active && <View pointerEvents="none" style={s.check}><Icon name="check" size={15} color={color} /></View>}
      <Label style={s.caption} weight="heavy" size={width / fontScale < 360 ? 13 : 14}
        color={active ? color : colors.paper}>{label}</Label>
    </Button>
  );
}

function CheckIn({ member, afterSave }: { member: Suspect; afterSave?: () => void }) {
  const { shift, connected, changeCase, logPractice, busy, cue, appearance, preferences } = useSession();
  const [confirm, ask] = useState(false);
  const status = shift.status(member);
  const theme = usePalette();
  const labels = checkInLabels(member.habit, member.checkInLabel);
  const locked = status === 'It happened' && !shift.canUndo(member);
  const reopens = member.stage === 'Closed' || member.stage === 'Contained';
  // Only a new, deliberate choice can trigger feedback. Loading a saved status never does.
  const touched = useRef(!!status);
  const [fresh, flash] = useState<typeof choices[number]['value']>();
  useEffect(() => {
    if (!fresh) return;
    const timer = setTimeout(() => flash(undefined), 2200);
    return () => clearTimeout(timer);
  }, [fresh]);
  const saved = fresh && status === fresh;
  const wins = resisted(status) ? shift.week(member.id) : 0;
  const playful = saved && status === 'Close call' && wins === 1 && !appearance.minimal
    && preferences.humor !== 'Off' && appearance.names && appearance.portraits && !!member.name
    && resistedLine(member.habit);

  function feedback(value: typeof choices[number]['value']) {
    if (!status && !touched.current && !appearance.minimal) flash(value);
    touched.current = true;
  }

  async function report() {
    ask(false);
    if (connected) {
      if (await logPractice(member.id, true)) {
        feedback('It happened');
        afterSave?.();
      }
    } else {
      const event = changeCase(member);
      shift.annotate(member.id, 'It happened', event);
      if (!event) {
        cue('tick');
        feedback('It happened');
      }
    }
  }
  function choose(value: typeof choices[number]['value']) {
    if (locked || busy) return;
    flash(undefined);
    ask(false);
    if (value === status) shift.undo(member, null);
    else if (value === 'It happened') {
      if (connected || reopens) ask(!confirm);
      else void report();
    } else if (status === 'It happened') shift.undo(member, value);
    else {
      shift.annotate(member.id, value);
      feedback(value);
      cue(checkInCue(value));
    }
  }

  return (
    <>
      <View style={s.tiles}>
        {choices.map(({ value, detail, color }, index) => {
          const label = labels[index];
          const selected = value === status;
          return (
            <ActionTile key={value} label={label} color={color} active={selected}
              hint={selected && !locked ? 'Tap again to clear today’s check-in'
                : index === 2 && (connected || reopens) ? 'Review this incident before saving' : detail}
              disabled={locked || !!busy} press={() => choose(value)}>
              {value === 'Avoided' ? <Icon name="shieldCheck" color={color} size={24} />
                : value === 'Close call' ? (
                  <Svg width={24} height={24} viewBox="0 0 24 24">
                    <Path d="M8 12V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 1 1 3 0v7-5.5a1.5 1.5 0 1 1 3 0V11 8a1.5 1.5 0 1 1 3 0v6a8 8 0 0 1-14.3 5L2 13a1.6 1.6 0 0 1 2.6-2l3.4 4z"
                      fill="none" stroke={paint(theme, color)} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" />
                  </Svg>
                ) : <HabitIcon habit={member.habit} size={24} ink={color} />}
            </ActionTile>
          );
        })}
      </View>
      {confirm && !locked && (
        <View style={{ gap: 5 }}>
          <Label accessibilityLiveRegion="polite" size={14} style={s.caption}>
            Log “{labels[2]}”? {resisted(status) && 'This replaces today’s win. '}
            {connected ? 'This report is permanent and can reset mission credits or reopen the case.'
              : 'This reopens the case. You can undo it until you start a recovery mission.'}
          </Label>
          <View style={[row, { gap: 8 }]}>
            <Button style={s.action} onPress={() => ask(false)}>
              <Label weight="bold" size={14}>Cancel</Label>
            </Button>
            <Button style={s.action} disabled={!!busy} onPress={report}>
              <Label style={s.wrap} weight="heavy" color={choices[2].color} size={14}>{connected ? 'File report' : 'Reopen case'}</Label>
            </Button>
          </View>
        </View>
      )}
      {playful && <SuspectReaction member={member} line={playful} />}
      {!confirm && !locked && !!status && <Label accessibilityLiveRegion="polite" size={13} color={colors.muted} style={s.caption}>
        {resisted(status) && <Label weight="bold" color={choices[0].color} size={13}>
          {!appearance.minimal && (wins === 3 || wins === 5 || wins === 7) ? wins + ' wins this week' : 'Daily win'} · </Label>}
        {saved && status === 'It happened' && 'Fresh start tomorrow · '}Tap again to clear
      </Label>}
      {locked && <Label accessibilityLiveRegion="polite" color={colors.muted} size={13} style={{ textAlign: 'center' }}>
        {connected ? 'Report filed. This check-in is permanent.' : 'Linked to a recovery mission. This check-in is locked.'}
      </Label>}
    </>
  );
}

export function HabitSettings({ member }: { member: Member }) {
  const [section, show] = useState<'tip' | 'schedule' | 'goal'>();
  const { shift } = useSession();
  const close = () => show(undefined);
  return (
    <>
      <View style={[row, s.divider, { gap: 8, paddingTop: 5 }]}>
        {member.kind === 'academy' && <Button style={s.action} onPress={() => show('goal')}>
          <Icon name="pencil" size={18} color={colors.blue} />
          <Label weight="bold" color={colors.blue} size={14} style={s.wrap}>Edit goal</Label>
        </Button>}
        {member.kind === 'jail' && (
          <Button style={s.action} onPress={() => show('tip')}>
            <Icon name="idea" color={colors.blue} size={18} />
            <Label weight="bold" color={colors.blue} size={14} style={s.wrap}>Bean’s tip</Label>
          </Button>
        )}
        <Button style={s.action} onPress={() => show('schedule')}>
          <Icon name="schedule" color={colors.blue} size={18} />
          <Label weight="bold" color={colors.blue} size={14} style={s.wrap}>
            Schedule
          </Label>
        </Button>
      </View>
      {section === 'goal' && <AmountSheet editingGoal member={member} day={shift.day} close={close} />}
      {section === 'schedule' && <HabitSchedule member={member} close={close} />}
      {section === 'tip' && member.kind === 'jail' && (
        <ActionDialog title="Bean’s tip" onCancel={close}>
          <View style={row}>
            <Icon name="idea" color={colors.gold} size={23} />
            <Label color={colors.gold} weight="bold" style={{ flex: 1 }}>{member.habit}</Label>
          </View>
          <Label style={{ lineHeight: 23 }}>{member.tip || 'What could you put out of reach for a minute?'}</Label>
          <Button style={[center, { backgroundColor: colors.blue, borderRadius: 14 }]} onPress={close}>
            <Label weight="heavy" color={colors.ink}>Got it</Label>
          </Button>
        </ActionDialog>
      )}
    </>
  );
}

function PracticeAction({ icon, ...action }: {
  label: string; icon: React.ComponentProps<typeof Icon>['name']; press: () => void;
  name?: string; active?: boolean; disabled?: boolean;
}) {
  const tint = habitColors.academy;
  return (
    <ActionTile {...action} color={tint}>
      <Icon name={icon} color={tint} size={24} />
    </ActionTile>
  );
}

export function HabitActions({ member, profile, afterSave, complete, ribbon }: {
  member: Member;
  ribbon?: React.ReactNode;
  afterSave?: () => void;
  complete?: () => void;
  profile?: boolean;
}) {
  const { shift, caseFailure, busy, connected, cue, logPractice, appearance } = useSession();
  const [confirm, ask] = useState(false);
  const [editing, edit] = useState(false);
  const [pending, change] = useState<0 | 'rest'>();
  const { id } = member;
  const goal = shift.goal(id);
  const entry = shift.entry(id);
  const amount = entry?.amount ?? 0;
  const status = shift.status(member);
  const measured = goal.unit !== 'Check';
  const filed = status === 'Practiced' || status === 'Credit earned';
  const done = filed || achieved(entry);
  const small = status === 'Small step' || entry?.note === 'Small step';
  const rest = entry?.note === 'Rest';
  const tint = habitColors[member.kind];
  const next = practiceIncrement(goal, amount);
  const total = amount + ' / ' + goal.target + ' ' + unitName(goal, goal.target);
  const focus = goal.unit === 'Minutes' || goal.unit === 'Pages';
  const locked = filed && !shift.canUndo(member);
  const credited = member.kind === 'academy' && (member.source === 'server' ? member.lastPractice === shift.day : trainedOn(id, shift.today));

  function apply(n: number) {
    ask(false);
    if (n === 0) change(0);
    else {
      change(undefined);
      shift.logAmount(member, shift.day, n);
    }
  }

  function correct() {
    if (pending === 'rest') shift.logAmount(member, shift.day, 0, true);
    else if (shift.canUndo(member)) shift.undo(member);
    else shift.logAmount(member, shift.day, 0);
    change(undefined);
  }

  return (
    <>
      {profile && <>
        <View style={[row, { gap: 7, flexWrap: 'wrap' }]}>
          <Icon name="calendar" color={tint} size={21} />
          <Label weight="heavy" color={tint} size={18} style={{ flexGrow: 1 }}>
            {member.kind === 'jail' ? 'Today’s check-in' : 'Today'}
          </Label>
          {measured && !rest && <Label size={15} weight="bold" accessibilityLiveRegion="polite">{total}</Label>}
        </View>
        {measured && !rest && (
          <View style={s.track} accessibilityRole="progressbar" accessibilityLabel="Today’s practice"
            accessibilityValue={{ min: 0, max: goal.target, now: Math.min(amount, goal.target), text: total }}>
            <View style={{ height: 8, backgroundColor: tint, borderRadius: 4, width: `${Math.min(100, amount * 100 / goal.target)}%` }} />
          </View>
        )}
        <View style={s.divider} />
      </>}
      {member.kind === 'jail' ? <CheckIn member={member} afterSave={afterSave} /> : (
        <>
          {measured ? (
            <View style={s.tiles}>
              {next && !rest && <PracticeAction disabled={!!busy} label={next.label} icon="plus"
                name={'Add 1 ' + unitName(goal, 1) + ' to ' + member.habit} press={() => apply(next.total)} />}
              <PracticeAction icon="pencil" press={() => { change(undefined); ask(false); edit(true); }}
                label="Set total" />
              {focus && !rest && (
                <FocusButton row={{ item: { id, title: member.habit, goal }, entry }}
                  render={(start, name, running, label) => <PracticeAction name={name} icon={running ? 'clock' : 'play'}
                    label={label} press={start} />} />
              )}
            </View>
          ) : !locked && (
            <View style={s.tiles}>
              <PracticeAction label={done ? 'Undo' : rest ? 'Undo skip' : 'Done'} icon={done || rest ? 'undo' : 'check'}
                active={done || rest} disabled={!!busy} press={() => {
                  change(undefined);
                  ask(false);
                  if (done || rest) apply(0);
                  else if (complete) complete();
                  else apply(1);
                }} />
              {!done && !rest && <>
                <PracticeAction label={small ? 'Started' : 'Small step'} active={small} icon="footprints"
                  disabled={!!busy} press={() => {
                    if (small) return apply(0);
                    shift.annotate(id, 'Small step');
                    cue('tick');
                  }} />
                <PracticeAction label="Skip today" icon="pause" disabled={!!busy} press={() => change('rest')} />
              </>}
            </View>
          )}
          {pending !== undefined && <Correction
            title={pending === 'rest' ? 'Skip ' + member.habit + ' today?' : rest ? 'Undo skip?' : 'Clear ' + member.habit + '?'}
            action={pending === 'rest' ? 'Skip today' : rest ? 'Undo skip' : 'Clear entry'}
            message={pending === 'rest' ? (small ? 'This replaces today’s small step. ' : '') + skipDetail :
              rest ? member.habit + ' will count toward today’s goal again.' : small ? 'This removes today’s small step.' :
              'This removes today’s practice.' + (credited ? ' Your mission credit stays.' : ' This removes today’s win.')}
            cancel={() => change(undefined)} confirm={correct} />}
          {small && <Label size={13} style={s.caption} color={colors.muted}>Tap Done when you finish or Started to clear.</Label>}
          {rest && profile && <Label style={s.caption} color={colors.muted} size={14}>Skipped for today</Label>}
          {connected && achieved(entry) && !filed && (
            <>
              <Button style={[row, center, s.divider]} disabled={!!busy} onPress={() => ask(true)}>
                <Label style={s.wrap} color={colors.gold}>File practice</Label>
              </Button>
              {confirm && <ConfirmDialog title={'File practice for ' + member.habit + '?'}
                detail="This adds a permanent Academy report. You can still edit your calendar total."
                action="File practice" icon="check" disabled={!!busy} onCancel={() => ask(false)}
                onConfirm={async () => {
                  ask(false);
                  if (await logPractice(id)) afterSave?.();
                }} />}
            </>
          )}
          {ribbon ?? (filed && (locked || credited || appearance.showXP) && <Label color={colors.muted} size={13} style={s.caption}>
            {locked ? 'Today’s practice is on your record.' : credited ? 'Your training credit stays.' : 'Practice saved · XP earned'}
          </Label>)}
          {editing && <AmountSheet member={member} day={shift.day} close={() => edit(false)} />}
        </>
      )}
      {!!goal.weekly && <Label color={colors.muted} size={13}>{shift.week(id)} of {goal.weekly} days this week</Label>}
      {busy === id && <Label color={colors.muted}>Saving…</Label>}
      {caseFailure?.id === id && <Label color={colors.gold}>{caseFailure.text}</Label>}
      {!profile && <HabitSettings member={member} />}
    </>
  );
}

const s = StyleSheet.create({
  track: { height: 8, borderRadius: 4, backgroundColor: '#0b1d27', marginVertical: 4 },
  tiles: { flexDirection: 'row', alignItems: 'stretch', gap: 6 },
  tile: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', borderRadius: 12,
    gap: 5, minHeight: 62, paddingHorizontal: 3, paddingVertical: 8 },
  check: { position: 'absolute', right: 5, top: 5 },
  caption: { textAlign: 'center' },
  divider: { borderTopWidth: 1, borderColor: '#ffffff14' },
  action: { ...row, ...center, flex: 1, gap: 5, borderRadius: 12, paddingHorizontal: 4 },
  wrap: { flexShrink: 1, textAlign: 'center' },
});
