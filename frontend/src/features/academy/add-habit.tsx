import { useState } from 'react';
import { Modal, TextInput, View } from 'react-native';

import { Portrait } from '@/components/art/portrait';
import { Button, Label, center, row } from '@/components/ui';
import { colors, palette, typeface } from '@/constants/precinct';
import type { Portrait as Face } from '@/services/precinct';
import { addCustomRecruit } from './custom-recruits';

const faces: Face[] = ['focus', 'books', 'riff', 'strong'];

const input = {
  color: colors.paper,
  backgroundColor: colors.ink,
  borderRadius: 14,
  padding: 14,
  fontSize: 16,
  fontFamily: typeface.body,
};

export function AddHabit() {
  const theme = palette.academy;
  const [open, setOpen] = useState(false);
  const [habit, setHabit] = useState('');
  const [name, setName] = useState('');
  const [face, setFace] = useState<Face>('focus');
  const ready = habit.trim().length > 0;

  function save() {
    if (!ready) return;
    addCustomRecruit({ habit, name, portrait: face });
    setHabit('');
    setName('');
    setFace('focus');
    setOpen(false);
  }

  return (
    <>
      <Button
        onPress={() => setOpen(true)}
        style={[center, { borderRadius: 14, borderWidth: 1.5, borderColor: theme.accent }]}
      >
        <Label weight="heavy" color={theme.accent}>
          ＋ Add my own habit
        </Label>
      </Button>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={[center, { flex: 1, backgroundColor: '#0a1420cc', padding: 24 }]}>
          <View
            style={{
              width: '100%',
              maxWidth: 420,
              padding: 22,
              borderRadius: 22,
              backgroundColor: theme.panel,
              gap: 12,
            }}
          >
            <Label size={22} weight="heavy" color={theme.accent}>
              New recruit
            </Label>
            <Label size={14} color={colors.muted}>
              Pick a good habit you want to build. Your recruit levels up as you practice.
            </Label>
            <TextInput
              accessibilityLabel="Habit"
              placeholder="Habit, e.g. Drink water"
              placeholderTextColor={colors.muted}
              value={habit}
              onChangeText={setHabit}
              maxLength={40}
              style={input}
            />
            <TextInput
              accessibilityLabel="Recruit name"
              placeholder="Recruit name (optional)"
              placeholderTextColor={colors.muted}
              value={name}
              onChangeText={setName}
              maxLength={30}
              style={input}
            />
            <Label size={14} weight="bold" color={colors.muted}>
              Choose a face
            </Label>
            <View style={[row, { justifyContent: 'space-between' }]}>
              {faces.map((f) => (
                <Button
                  key={f}
                  accessibilityLabel={`Face ${f}`}
                  accessibilityState={{ selected: face === f }}
                  onPress={() => setFace(f)}
                  style={{
                    borderRadius: 16,
                    borderWidth: 2,
                    borderColor: face === f ? theme.accent : 'transparent',
                    padding: 2,
                  }}
                >
                  <Portrait face={f} size={64} />
                </Button>
              ))}
            </View>
            <Button
              onPress={save}
              disabled={!ready}
              style={[
                center,
                { borderRadius: 14, backgroundColor: ready ? theme.accent : '#2c4d48' },
              ]}
            >
              <Label weight="heavy" color={ready ? colors.ink : colors.muted}>
                Add recruit
              </Label>
            </Button>
            <Button onPress={() => setOpen(false)} style={center}>
              <Label color={colors.muted}>Cancel</Label>
            </Button>
          </View>
        </View>
      </Modal>
    </>
  );
}