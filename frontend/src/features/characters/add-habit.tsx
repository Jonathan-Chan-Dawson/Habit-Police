import { HabitChoice } from './habit-choice';
import { basic, goalSchema } from '../agenda/model';
import { GoalEditor } from '../agenda/goal-editor';
import { habits, HabitBadge } from './habits';
import { Icon } from '@/components/art/symbols';
import { IdentityStrip } from './update-card';
import { academyPortraitChoices, jailPortraitChoices } from '../jail/mission-state';
import { useSession } from '../session';
import { useState } from 'react';
import { ScrollView, Modal, TextInput, View } from 'react-native';

import { CharacterPhoto } from './identity';
import { Button, Label, center, row } from '@/components/ui';
import { colors, palette, typeface } from '@/constants/precinct';
import type { Portrait as Face } from '@/services/precinct';
import { addCustomMember } from './custom-members';

const input = {
  color: colors.paper,
  backgroundColor: colors.ink,
  borderRadius: 14,
  padding: 14,
  fontSize: 16,
  fontFamily: typeface.body,
};

export function AddHabit({ kind, compact = false, onAdded }: { kind: 'jail' | 'academy'; compact?: boolean; onAdded?: () => void }) {
  const [goal, setGoal] = useState(basic);
  const jail = kind === 'jail';
  const { cue, motion, roster, connected, cases, createCharacter, busy, uncertain, shift, appearance } =
    useSession();
  const { minimal, names, portraits } = appearance;
  const faces: Face[] = connected
    ? jail
      ? ['later', 'snooze', 'cloud', 'scroll']
      : ['focus', 'books', 'riff', 'strong']
    : jail
      ? jailPortraitChoices
      : academyPortraitChoices;
  const role = jail ? 'Suspect' : 'Recruit';
  const [customize, expand] = useState(false);
  const [days, select] = useState<number[]>([]);
  const [browse, setBrowse] = useState(false);
  const [customFace, setCustomFace] = useState(false);
  const [thinking, think] = useState(false);
  const [error, fail] = useState('');
  const blocked = thinking || !!busy || !!uncertain;
  const theme = palette[kind];
  const [open, setOpen] = useState(false);
  const [habit, setHabit] = useState('');
  const [name, setName] = useState('');
  const [face, setFace] = useState<Face>(faces[0]);
  const duplicate = roster.find(
    (member) => member.kind === kind && member.habit.toLowerCase() === habit.trim().toLowerCase(),
  );
  const ready = goalSchema.safeParse(goal).success && !duplicate && /[\p{L}\p{N}]/u.test(habit);

  async function suggest() {
    if (!ready || blocked || !cases?.suggestCharacter) return;
    think(true);
    fail('');
    try {
      const suggestion = await cases.suggestCharacter({
        kind: jail ? 'suspect' : 'recruit',
        habit: habit.trim(),
      });
      if (!faces.includes(suggestion.portrait_key)) throw Error();
      setName(suggestion.name);
      setCustomFace(true);
      setFace(suggestion.portrait_key);
    } catch {
      fail('Bean is offline. Choose a name or leave it blank.');
    } finally {
      think(false);
    }
  }
  async function save() {
    if (!ready || blocked) return;
    fail('');
    if (connected) {
      if (
        !(await createCharacter(
          {
            kind: jail ? 'suspect' : 'recruit',
            habit: habit.trim(),
            name: name.trim(),
            portrait_key: face,
          },
          days,
          goal,
        ))
      ) {
        fail('Couldn’t confirm the save. Check the roster or retry.');
        return;
      }
    } else {
      const member = addCustomMember({ kind, habit, name, portrait: face });
      shift.watchDaily(member.id, days, goal);
      cue('watch');
    }
    setGoal(basic);
    select([]);
    expand(false);
    setHabit('');
    setName('');
    setFace(faces[(roster.length + 1) % faces.length]);
    setCustomFace(false);
    setBrowse(false);
    setOpen(false);
    onAdded?.();
  }

  function start() {
    fail('');
    setOpen(true);
  }

  return (
    <>
      {compact ? (
        <HabitChoice kind={kind} face={face} onPress={start} />
      ) : (
        <Button
          onPress={start}
          style={[center, row, {
            alignSelf: 'stretch', gap: 5, borderRadius: 14,
            backgroundColor: jail ? theme.accent : colors.gold,
          }]}
        >
          <Icon name="plus" size={20} color={colors.ink} />
          <Label weight="heavy" color={colors.ink}>
            {minimal ? 'Add habit' : jail ? 'Add habit to avoid' : 'Add habit to practice'}
          </Label>
        </Button>
      )}
      {open && (
        <Modal
          visible={open}
          transparent
          animationType={motion ? 'fade' : 'none'}
          onRequestClose={() => {
            if (!busy && !thinking) setOpen(false);
          }}
        >
          <View style={[center, { flex: 1, backgroundColor: '#0a1420cc', padding: 14 }]}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={{ flexGrow: 0, width: '100%', maxWidth: 420, borderRadius: 22 }}
              contentContainerStyle={{
                width: '100%',
                maxWidth: 420,
                padding: 16,
                borderRadius: 22,
                backgroundColor: theme.panel,
                gap: 9,
              }}
            >
              {minimal ? (
                <Label size={20} weight="heavy">{jail ? 'Habit to reduce' : 'Habit to build'}</Label>
              ) : <IdentityStrip
                key={face}
                face={face}
                kind={kind}
                motion={motion}
                title={jail ? 'Jail · Intake' : 'Academy · Intake'}
                name={name.trim() || 'New ' + role.toLowerCase()}
                habit={habit.trim() || (jail ? 'Identify the habit' : 'Choose a skill to train')}
              />}
              {!connected && <Label size={14} color={colors.muted}>
                Demo · This habit stays in this session.
              </Label>}
              <TextInput
                accessibilityLabel="Habit"
                placeholder={jail ? 'Habit to cut back on' : 'Habit to practice'}
                placeholderTextColor={colors.muted}
                value={habit}
                onChangeText={setHabit}
                editable={!blocked}
                maxLength={40}
                style={input}
              />
              {!jail && <GoalEditor value={goal} change={setGoal} />}
              {duplicate && (
                <Label color={colors.gold}>
                  {duplicate.archived ? 'Archived. Restore from Manage.' : 'Already on the roster.'}
                </Label>
              )}
              <Button
                style={[row, { justifyContent: 'space-between' }]}
                onPress={() => setBrowse(!browse)}
                accessibilityState={{ expanded: browse }}
              >
                <Label weight="bold" color={theme.accent}>
                  {browse ? 'Choose a starter' : 'Browse habit ideas'}
                </Label>
                <View style={row}>
                  {!minimal && !browse && [0, 1, 2].map((i) => <HabitBadge key={i} index={i} size={23} />)}
                  <Icon name={browse ? 'up' : 'down'} size={16} color={theme.accent} />
                </View>
              </Button>
              {browse && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {habits.map(([label, , bad, suspect, good, recruit], i) => {
                    const idea = jail ? bad : good;
                    return (
                      <Button
                        key={label}
                        accessibilityLabel={label + ' · ' + idea}
                        disabled={blocked}
                        style={{
                          width: '31.5%',
                          alignItems: 'center',
                          paddingVertical: 7,
                          gap: 2,
                          borderRadius: 14,
                          backgroundColor: habit === idea ? theme.accent + '33' : '#ffffff0c',
                        }}
                        onPress={() => {
                          setHabit(idea);
                          if (!name.trim() || habits.some((h) => name === h[jail ? 3 : 5]))
                            setName(jail ? suspect : recruit);
                          if (!customFace) setFace(faces[i % faces.length]);
                          setBrowse(false);
                          cue('watch');
                        }}
                      >
                        {!minimal && <HabitBadge index={i} />}
                        <Label weight="bold" size={12}>
                          {label}
                        </Label>
                      </Button>
                    );
                  })}
                </View>
              )}
              <Button
                onPress={() => expand(!customize)}
                accessibilityState={{ expanded: customize }}
              >
                <Label color={theme.accent} weight="bold">
                  {goal.weekly ? goal.weekly + ' days of your choice' : days.length
                    ? days.length + (days.length === 1 ? ' day a week' : ' days a week')
                    : 'Daily'}{' '}
                  · {customize ? 'Hide options' : minimal ? 'More options' : 'Schedule & character settings'}
                </Label>
              </Button>
              {customize && (
                <>
                  {!goal.weekly && <DayPicker days={days} select={select} />}
                  {names && <TextInput
                    accessibilityLabel={role + ' name'}
                    placeholder={role + ' name (optional)'}
                    placeholderTextColor={colors.muted}
                    value={name}
                    onChangeText={setName}
                    editable={!blocked}
                    maxLength={30}
                    style={input}
                  />}
                  {portraits && <>
                  <Label size={14} weight="bold" color={colors.muted}>
                    Choose a face
                  </Label>
                  <View
                    style={[row, { justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }]}
                  >
                    {faces.map((f) => (
                      <Button
                        key={f}
                        disabled={blocked}
                        accessibilityLabel={`Face ${f}`}
                        accessibilityState={{ selected: face === f }}
                        onPress={() => {
                          setFace(f);
                          setCustomFace(true);
                        }}
                        style={{
                          borderRadius: 16,
                          borderWidth: 2,
                          borderColor: face === f ? theme.accent : 'transparent',
                          padding: 2,
                        }}
                      >
                        <CharacterPhoto
                          portrait={f}
                          name={f}
                          phase={jail ? 'Investigating' : undefined}
                          size={46}
                        />
                      </Button>
                    ))}
                  </View>
                  </>}
                  {names && portraits && cases?.suggestCharacter && (
                    <Button disabled={!ready || blocked} style={center} onPress={suggest}>
                      <Label size={14} weight="bold" color={ready ? theme.accent : colors.muted}>
                        {thinking ? 'Checking aliases…' : 'Suggest name & face with AI'}
                      </Label>
                    </Button>
                  )}
                </>
              )}
              {!!error && (
                <Label accessibilityRole="alert" color={colors.gold}>
                  {error}
                </Label>
              )}
              <View style={[row, { gap: 10, marginTop: 3 }]}>
                <Button
                  disabled={!!busy || thinking}
                  onPress={() => setOpen(false)}
                  style={[
                    row,
                    center,
                    {
                      gap: 5,
                      borderRadius: 14,
                      paddingHorizontal: 12,
                      backgroundColor: '#ff71851a',
                      opacity: busy || thinking ? 0.5 : 1,
                    },
                  ]}
                >
                  <Icon name="close" color="#ff9aa8" size={17} />
                  <Label weight="bold" color="#ff9aa8" size={15}>
                    Cancel
                  </Label>
                </Button>
                <Button
                  onPress={save}
                  disabled={!ready || blocked}
                  style={[
                    center,
                    {
                      flex: 1,
                      borderRadius: 14,
                      backgroundColor: ready ? theme.accent : '#ffffff10',
                    },
                  ]}
                >
                  <Label weight="heavy" color={ready ? colors.ink : colors.muted}>
                    {minimal ? 'Save' : compact ? (jail ? 'Open case' : 'Enlist recruit') : 'Add habit'}
                  </Label>
                </Button>
              </View>
            </ScrollView>
          </View>
        </Modal>
      )}
    </>
  );
}

export function DayPicker({ days, select }: { days: number[]; select: (v: number[]) => void }) {
  return (
    <View style={{ gap: 5 }}>
      <Label size={13} color={colors.muted}>
        Choose practice or check-in days. Leave blank for every day.
      </Label>
      <View style={[row, { flexWrap: 'wrap', gap: 4 }]}>
        {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(
          (name, i) => {
            const selected = days.includes(i);
            return (
              <Button
                key={name}
                accessibilityLabel={name}
                accessibilityState={{ selected }}
                onPress={() => select(selected ? days.filter((d) => d !== i) : [...days, i])}
                style={[
                  center,
                  {
                    flex: 1,
                    minWidth: 29,
                    backgroundColor: selected ? colors.blue : colors.ink,
                    borderRadius: 10,
                  },
                ]}
              >
                <Label size={13} color={selected ? colors.ink : colors.paper}>
                  {name.slice(0, 2)}
                </Label>
              </Button>
            );
          },
        )}
      </View>
    </View>
  );
}
