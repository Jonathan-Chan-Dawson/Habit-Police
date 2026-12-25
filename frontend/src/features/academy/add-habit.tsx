import { academyPortraitChoices } from '../jail/mission-state';
import { useSession } from '../session';
import { useState } from 'react';
import { ScrollView, Modal, TextInput, View } from 'react-native';

import { Portrait } from '@/components/art/portrait';
import { Button, Label, center, row } from '@/components/ui';
import { colors, palette, typeface } from '@/constants/precinct';
import type { Portrait as Face } from '@/services/precinct';
import { addCustomRecruit } from './custom-recruits';

const faces: Face[] = academyPortraitChoices;

const input = {
  color: colors.paper,
  backgroundColor: colors.ink,
  borderRadius: 14,
  padding: 14,
  fontSize: 16,
  fontFamily: typeface.body,
};

export function AddHabit() {
  const { motion } = useSession();
  const theme = palette.academy;
  const [open, setOpen] = useState(false);
  const [habit, setHabit] = useState('');
  const [name, setName] = useState('');
  const [face, setFace] = useState<Face>(faces[0]);
  const ready = habit.trim().length > 0;

  function save() {
    if (!ready) return;
    addCustomRecruit({ habit, name, portrait: face });
    setHabit('');
    setName('');
    setFace(faces[0]);
    setOpen(false);
  }

  return (
    <>
      <Button
        onPress={() => setOpen(true)}
        style={[center, { borderRadius: 13, paddingHorizontal: 13, backgroundColor: colors.gold }]}
      >
        <Label weight="heavy" size={14} color={colors.ink}>
          ＋ Add recruit
        </Label>
      </Button>
      <Modal
        visible={open}
        transparent
        animationType={motion ? 'fade' : 'none'}
        onRequestClose={() => setOpen(false)}
      >
        <View style={[center, { flex: 1, backgroundColor: '#0a1420cc', padding: 24 }]}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={{ flexGrow: 0, width: '100%', maxWidth: 420, borderRadius: 22 }}
            contentContainerStyle={{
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
              Demo only · Add a habit to practice this session.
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
            <View style={[row, { justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }]}>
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
                  <Portrait face={f} size={46} />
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
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}
