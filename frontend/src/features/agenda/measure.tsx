import { useState, type Ref } from 'react';
import { Modal, ScrollView, TextInput, View, type ViewStyle } from 'react-native';
import { Button, Label, center, row } from '@/components/ui';
import { Icon } from '@/components/art/symbols';
import { colors } from '@/constants/precinct';
import type { Member } from '@/services/precinct';
import { useSession } from '../session';
import { basic, goalSchema, achieved, nextStep, tier, unitName, type Goal } from './model';
import { field, GoalEditor } from './goal-editor';

const mint = '#8be5ce';
const chip: ViewStyle = { paddingHorizontal: 13, borderRadius: 13, backgroundColor: '#2d4661' };
export function Meter({
  member: m,
  options,
  optionsRef,
  expanded,
}: {
  member: Member;
  options?: () => void;
  optionsRef?: Ref<React.ComponentRef<typeof View>>;
  expanded?: boolean;
}) {
  const { shift, confirmChange } = useSession();
  const [edit, setEdit] = useState(false);
  const g = shift.goal(m.id),
    entry = shift.entry(m.id);
  const n = entry?.amount ?? 0,
    rest = entry?.note === 'Rest';
  const step = nextStep(g, n, shift.pace);
  // Light day changes the next step, not the target recorded in the calendar.
  const label = rest ? 'Rest today' : n + '/' + g.target + ' ' + unitName(g);
  const done = achieved(entry);
  return (
    <View style={{ flex: 1, gap: 3 }}>
      <View style={[row, { gap: 5 }]}>
        <Button
          accessibilityLabel={'Edit ' + m.habit + ' · ' + label}
          onPress={() => setEdit(true)}
          style={{ flex: 1, gap: 3 }}
        >
          <Label weight="heavy" size={15}>
            {m.habit}
          </Label>
          <Label weight="bold" size={13} color={done ? mint : colors.blue}>
            {done ? '✓ ' + tier(entry) + ' · ' : ''}
            {label}
            {shift.light && !rest && !done && !!g.minimum ? ' · Min ' + g.minimum : ''}
            {g.weekly ? ' · ' + shift.week(m.id) + '/' + g.weekly + ' days' : ''}
          </Label>
        </Button>
        {!rest && step > 0 && (
          <Button
            accessibilityLabel={'Add ' + step + ' to ' + m.habit}
            onPress={() => {
              shift.logAmount(m, shift.day, n + step);
              confirmChange(m.habit + ' · ' + (n + step) + ' ' + unitName(g, n + step));
            }}
            style={[
              center,
              { minWidth: 44, paddingHorizontal: 7, borderRadius: 13, backgroundColor: mint },
            ]}
          >
            <Label size={14} color={colors.ink} weight="heavy">
              +{step} {unitName(g, step)}
            </Label>
          </Button>
        )}
        {options && (
          <Button
            ref={optionsRef}
            accessibilityLabel={'Options for ' + m.habit}
            accessibilityState={{ expanded }}
            style={[center, { width: 44 }]}
            onPress={options}
          >
            <Icon name={expanded ? 'up' : 'down'} color={colors.blue} size={20} />
          </Button>
        )}
      </View>
      {!rest && (
        <View style={{ height: 5, backgroundColor: '#0d1b2c', borderRadius: 4 }}>
          <View
            style={{
              height: 5,
              borderRadius: 4,
              backgroundColor: done ? mint : colors.blue,
              width: (Math.min(100, (n / g.target) * 100) + '%') as `${number}%`,
            }}
          />
        </View>
      )}
      {edit && <AmountSheet member={m} day={shift.day} close={() => setEdit(false)} />}
    </View>
  );
}

export function AmountSheet({
  member,
  day,
  close,
}: {
  member: Member;
  day: string;
  close: () => void;
}) {
  const { shift, connected, motion, appearance, confirmChange } = useSession();
  const original = shift.journal.entries[day]?.[member.id];
  const goal = original?.goal ?? shift.journal.goals[member.id] ?? basic;
  const [amount, setAmount] = useState(String(original?.amount ?? 0));
  const [editGoal, setGoal] = useState<Goal>(shift.journal.goals[member.id] ?? goal);
  const isToday = day === shift.day;
  const binary = goal.unit === 'Check';
  function save(value: number, rest = false) {
    if (
      isToday &&
      shift.promotion?.id === member.id &&
      (rest || !value || value < (goal.minimum || goal.target))
    ) {
      shift.dismissPromotion();
    }
    shift.logAmount(member, day, value, rest);
    confirmChange(member.habit + ' · ' + (rest ? 'Rest recorded' : !value ? 'Entry cleared' : binary ? 'Done' : value + ' ' + unitName(goal, value)));
    close();
  }
  return (
    <Modal transparent animationType={motion ? 'fade' : 'none'} onRequestClose={close}>
      <View style={[center, { flex: 1, backgroundColor: '#060e1cd9', padding: 14 }]}>
        <ScrollView
          style={{
            maxWidth: 440,
            width: '100%',
            flexGrow: 0,
            borderRadius: 22,
            backgroundColor: '#20334c',
          }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 18, gap: 12 }}
        >
          <Label size={13} weight="heavy" color={colors.gold}>
            {isToday ? 'TODAY' : day} · {original ? tier(original) : 'Not logged'}
          </Label>
          <Label size={22} weight="heavy">
            {member.habit}
          </Label>
          {!binary && (
            <>
              <Label size={14}>Total {unitName(goal)} for the day</Label>
              <TextInput
                accessibilityLabel="Daily total"
                value={amount}
                onChangeText={(s) => setAmount(s.replace(/\D/g, ''))}
                keyboardType="number-pad"
                maxLength={5}
                selectTextOnFocus
                style={field}
              />
              <View style={[row, { gap: 6, flexWrap: 'wrap' }]}>
                {[goal.minimum, goal.target, goal.stretch].map(
                  (v, i) =>
                    !!v && (
                      <Button
                        key={i}
                        style={[center, chip, { flexGrow: 1 }]}
                        onPress={() => setAmount(String(v))}
                      >
                        <Label weight="bold" size={14}>
                          {['Minimum', 'Target', 'Stretch'][i]} · {v}
                        </Label>
                      </Button>
                    ),
                )}
              </View>
            </>
          )}
          <Label size={13} color={colors.muted}>
            {!appearance.showXP ? 'Your calendar records the total you enter. Filed reports stay unchanged.' : connected
              ? 'File practice separately for Academy credit. Changes here never edit a filed report.'
              : isToday
                ? 'Today’s practice earns XP once, even if you add more.'
                : 'Past entries update your calendar only. XP and reports stay unchanged.'}
          </Label>
          <Button
            style={[center, chip, { backgroundColor: mint }]}
            disabled={!binary && !amount}
            onPress={() => save(binary ? 1 : Number(amount))}
          >
            <Label weight="heavy" color={colors.ink}>
              {binary ? 'Mark done' : 'Save total'}
            </Label>
          </Button>
          <View style={[row, { gap: 10, flexWrap: 'wrap' }]}>
            <Button onPress={() => save(0, true)} style={[center, chip, { flexGrow: 1 }]}>
              <Label size={14}>Planned rest</Label>
            </Button>
            {!!original && (
              <Button onPress={() => save(0)} style={[center, chip, { flexGrow: 1 }]}>
                <Label size={14}>Clear entry</Label>
              </Button>
            )}
          </View>
          {isToday && (
            <>
              <GoalEditor value={editGoal} change={setGoal} />
              <Button
                disabled={!goalSchema.safeParse(editGoal).success}
                style={[center, chip]}
                onPress={() => {
                  shift.configure(member.id, editGoal);
                  confirmChange(member.habit + (original ? ' · Goal updated for tomorrow' : ' · Goal updated'));
                  close();
                }}
              >
                <Label weight="bold">{original ? 'Apply goal from tomorrow' : 'Apply goal'}</Label>
              </Button>
            </>
          )}
          <Button onPress={close} style={center}>
            <Label color={colors.blue}>Cancel</Label>
          </Button>
        </ScrollView>
      </View>
    </Modal>
  );
}
