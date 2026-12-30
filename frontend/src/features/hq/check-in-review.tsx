import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { TextInput, View } from '@/components/themed';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { same } from '@/services/planner-sync';
import { openCalendar } from '../agenda/calendar-link';
import { achieved, goalFor, maxAmount, unitName, type Entry, type Goal, type Journal } from '../agenda/model';
import { HabitIcon } from '../characters/habits';
import { checkInCue, checkInLabels } from '../characters/everyday-actions';
import { Action, fieldStyle } from '../missions/mission-editor';
import { useSession } from '../session';
import { parseCheckIns, type CheckInDraft } from './parse-check-ins';

function prepare(draft: CheckInDraft, journal: Journal) {
  const { day, id } = draft;
  const original = journal.entries[day]?.[id];
  const goal = goalFor(journal, id, day);
  return { ...draft, original, goal, selected: !draft.ambiguous && draft.note !== 'It happened' };
}

type Item = ReturnType<typeof prepare>;
const stale = 'Your log changed. Review it again.';
const logged = 'Already logged.';
const mint = '#83e6c8';
function display(goal: Goal, amount: number, note?: Entry['note']) {
  if (note) return note === 'Close call' ? 'Resisted' : note;
  return goal.unit === 'Check' ? amount ? 'Done' : 'Unchecked' : amount + ' ' + unitName(goal, amount);
}

// Keep a frozen before-state. Editing, syncing or saving elsewhere invalidates
// the affected row instead of silently rebasing an increment on the new total.
export function CheckInReview({ text, drafts, onClose }: {
  text: string; drafts: CheckInDraft[]; onClose: () => void;
}) {
  const { shift, roster, planner, busy, setDraft, connected, cue } = useSession();
  const { journal } = shift;
  const [items, setItems] = useState(() => drafts.map(d => prepare(d, journal)));
  const [editor, edit] = useState<number>();
  const [input, type] = useState('');
  const [saved, receipt] = useState<Item[]>();
  const locked = useRef(false);
  const [problem, warn] = useState('');
  function patch(index: number, change: Partial<Item>) {
    setItems(current => current.map((item, i) => i === index ? { ...item, ...change } : item));
    warn('');
  }
  function memberFor(item: Item) {
    return roster.find(m => m.id === item.id && !m.archived);
  }
  function check(item: Item) {
    const { id, day, goal, note, amount, original } = item;
    const member = memberFor(item);
    if (!member || day > shift.day) return 'This entry is unavailable.';
    if (!same(original, journal.entries[day]?.[id]) || !same(goal, goalFor(journal, id, day))) return stale;
    if (member.kind === 'jail' && (note === 'It happened' || member.lastSeen === day || original?.note === 'It happened')) {
      return 'Confirm incidents and corrections in the case file.';
    }
    if (member.kind === 'academy' && member.lastSeen === day && goal.unit === 'Check') return 'Practice already filed.';
    if (amount < 0 || amount > maxAmount || !Number.isInteger(amount)) return 'Edit the total before saving.';
    if (note === original?.note && amount === (original?.amount ?? 0)) return logged;
  }
  const chosen = items.filter(item => item.selected && !item.ambiguous && item.id && !check(item));
  const finished = items.every(item => !item.ambiguous && check(item) === logged);
  function recheck(index: number, member: NonNullable<ReturnType<typeof memberFor>>) {
    const { day } = items[index];
    const match = parseCheckIns(text, shift.day, [member], journal).find(d => d.day === day && d.id === member.id);
    if (!match) return warn('Reopen this habit to check the date and goal.');
    edit(undefined);
    setItems(current => current.map((item, i) => i === index ? prepare(match, journal) : item));
    warn('Updated from your latest log. Check the new total before saving.');
  }
  function apply(item: Item, reverse = false) {
    const member = memberFor(item);
    if (!member) return;
    const { day, id, original } = item;
    const note = reverse ? original?.note : item.note;
    if (member.kind === 'academy') {
      shift.logAmount(member, day, reverse ? original?.amount ?? 0 : item.amount, reverse && note === 'Rest');
    } else if (!note || note === 'Close call' || note === 'Avoided') {
      if (day === shift.day) shift.annotate(id, note);
      else shift.logPastCheckIn(id, day, note);
    }
  }
  function save() {
    if (locked.current || busy || !chosen.length || editor !== undefined || planner.conflict || !planner.hydrated) return;
    if (new Set(chosen.map(item => item.day + '/' + item.id)).size !== chosen.length) {
      warn('Two rows refer to the same habit and date. Pick one total.');
      return;
    }
    locked.current = true;
    chosen.forEach(item => apply(item));
    setDraft('');
    edit(undefined);
    receipt(chosen);
    if (chosen.every(item => !!item.note)) {
      cue(chosen.every(item => item.note === chosen[0].note) ? checkInCue(chosen[0].note) : 'worked');
    }
  }
  function seeToday() {
    onClose();
    openCalendar('today');
  }
  if (saved) {
    const reversible = saved.every(item => {
      const entry = journal.entries[item.day]?.[item.id];
      const member = memberFor(item);
      return member && member.lastSeen !== item.day && item.original?.note !== 'Small step' &&
        (entry?.amount ?? 0) === item.amount && entry?.note === item.note &&
        same(goalFor(journal, item.id, item.day), item.goal);
    });
    return (
      <View style={s.card}>
        <Label accessibilityLiveRegion="polite" weight="heavy" color={mint} size={18}>
          {saved.length} {saved.length === 1 ? 'update' : 'updates'} {connected ? 'recorded' : 'in this demo'}
        </Label>
        {saved.map(item => (
          <View key={item.id + item.day} style={row}>
            <Icon name="check" color={mint} size={18} />
            <Label weight="bold" style={s.flex}>{memberFor(item)?.habit}{item.day !== shift.day && ' · ' + item.day} · {display(item.goal, item.amount, item.note)}</Label>
          </View>
        ))}
        {shift.storageError && <Label color={colors.gold}>Device storage is unavailable. Keep this screen open and retry from Today.</Label>}
        <Action primary title="See Today" onPress={seeToday} />
        {reversible && <Action title="Undo updates" icon="undo" onPress={() => {
          if (!locked.current) return;
          locked.current = false;
          saved.forEach(item => apply(item, true));
          receipt(undefined);
          warn('Updates undone. Review before saving again.');
        }} />}
      </View>
    );
  }
  return (
    <View style={s.card}>
      <Label size={18} weight="heavy">Does this look right?</Label>
      <Label color={colors.muted} size={14}>Only selected changes will be saved. No police report.</Label>
      {items.map((item, index) => {
        const { id, day, goal, note, amount, before, original, ambiguous, increment } = item;
        const member = memberFor(item);
        if (!member) return (
          <View key={index} style={s.section}>
            <Label weight="bold">{item.detail || 'Which habit did you mean?'}</Label>
            {roster.filter(m => !m.archived && item.candidates?.includes(m.id)).map(m => (
              <Action key={m.id} title={m.habit} onPress={() => {
                const match = parseCheckIns(text, shift.day, [m], journal).find(d => d.day === day && d.id === m.id);
                if (match) patch(index, { ...prepare(match, journal), ambiguous: !!match.ambiguous, candidates: undefined });
                else warn('Use the habit’s own check-in to choose a total.');
              }} />
            ))}
          </View>
        );
        const isJail = member.kind === 'jail';
        const reason = check(item);
        const blocked = ambiguous && reason === logged ? undefined : reason;
        const selected = item.selected && !blocked && !ambiguous;
        const name = member.habit;
        const stamp = day === shift.day ? 'Today' : new Date(day + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        const loses = achieved(original) && !achieved({ goal, amount, note });
        const previous = original ? display(goal, before, original.note) : isJail ? 'No check-in' : display(goal, 0);
        const label = display(goal, amount, note);
        const summary = ambiguous || blocked === logged ? previous + ' saved' : previous + ' → ' + label;
        return (
          <View style={s.section} key={index}>
            <View style={[row, { gap: 7 }]}>
              <Button style={[row, s.flex, { gap: 8 }]} accessibilityRole="checkbox"
                accessibilityState={{ checked: !!selected }} accessibilityLabel={name + ', ' + stamp + ', ' + summary}
                disabled={!!blocked || !!ambiguous} onPress={() => patch(index, { selected: !selected })}>
                <View style={[center, s.mark, !!selected && s.selected]}>
                  {selected && <Icon name="check" size={16} color={colors.ink} />}
                </View>
                <HabitIcon habit={name} />
                <View style={s.flex}>
                  <Label weight="heavy">{name}</Label>
                  <Label color={colors.muted} size={13}>{stamp}</Label>
                  <Label color={selected ? mint : colors.muted} weight="bold" size={14}>
                    {summary}
                  </Label>
                </View>
              </Button>
              <Button disabled={blocked === stale} accessibilityLabel={'Edit ' + name} accessibilityState={{ expanded: editor === index }}
                style={[center, { width: 44 }]} onPress={() => {
                  edit(editor === index ? undefined : index);
                  type(String(amount));
                }}>
                <Icon name={editor === index ? 'up' : 'pencil'} color={colors.blue} size={18} />
              </Button>
            </View>
            {!blocked && !!item.detail && <Label size={13} color={colors.muted}>{item.detail}</Label>}
            {blocked === stale ? <Action title="Review latest total" onPress={() => recheck(index, member)} />
              : editor === index ? isJail ? (
              <View style={row}>
                {(['Avoided', 'Close call', 'It happened'] as const).map((value, i) => (
                  <Button key={value} style={[center, s.flex, s.option]} onPress={() => {
                    patch(index, { note: value, selected: value !== 'It happened', ambiguous: false });
                    edit(undefined);
                  }}>
                    <Label size={13} weight="bold" color={value === note ? mint : colors.paper}>
                      {checkInLabels(name, member.checkInLabel)[i]}
                    </Label>
                  </Button>
                ))}
              </View>
            ) : goal.unit === 'Check' ? (
              <Action title={amount ? 'Mark incomplete' : 'Mark done'} onPress={() => {
                patch(index, { amount: amount ? 0 : 1, selected: true });
                edit(undefined);
              }} />
            ) : (
              <View style={row}>
                <TextInput style={[fieldStyle, s.flex]} accessibilityLabel={'New total for ' + name} keyboardType="number-pad"
                  selectTextOnFocus maxLength={5} value={input} onChangeText={v => type(v.replace(/\D/g, ''))} />
                <Action title="Apply total" disabled={!input} onPress={() => {
                  patch(index, { amount: Number(input), selected: true, ambiguous: false, detail: undefined });
                  edit(undefined);
                }} />
              </View>
            ) : ambiguous && increment ? (
              <View style={row}>
                <View style={s.flex}><Action title="Same session" onPress={() => patch(index, { selected: false, ambiguous: false, detail: undefined, amount: before })} /></View>
                <View style={s.flex}><Action title={increment + ' more ' + unitName(goal, increment)} onPress={() =>
                  patch(index, { selected: true, ambiguous: false, detail: undefined, amount: before + increment })} /></View>
              </View>
            ) : null}
            {blocked ? <Label size={13} color={colors.gold}>{blocked}</Label>
              : selected && loses ? <Label size={13} color={colors.gold}>This removes the daily win.</Label> : null}
            {isJail && note === 'It happened' && <Action title="Open case" onPress={() => {
              onClose();
              router.push({ pathname: '/character', params: { id } });
            }} />}
          </View>
        );
      })}
      {!!problem && <Label accessibilityRole="alert" color={colors.gold}>{problem}</Label>}
      {!!planner.conflict && <Label color={colors.gold}>Resolve the sync conflict in Today before saving.</Label>}
      {!!chosen.length && <Action primary icon="check" title={'Save ' + chosen.length + (chosen.length === 1 ? ' update' : ' updates')}
        disabled={!!busy || !!planner.conflict || !planner.hydrated || editor !== undefined} onPress={save} />}
      <Action primary={finished} title={finished ? "Done" : "Cancel"} onPress={onClose} />
    </View>
  );
}
const s = StyleSheet.create({
  card: { backgroundColor: '#20314a', padding: 13, borderRadius: 18, gap: 9 },
  flex: { flex: 1 },
  section: { borderTopWidth: 1, borderColor: '#ffffff22', paddingVertical: 8, gap: 7 },
  mark: { width: 22, height: 22, borderRadius: 8, borderWidth: 1, borderColor: mint },
  selected: { backgroundColor: mint },
  option: { backgroundColor: '#17283e', borderRadius: 10 },
});
