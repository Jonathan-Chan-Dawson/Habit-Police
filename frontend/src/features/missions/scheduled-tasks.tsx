import { useState } from 'react';
import { View } from 'react-native';
import { colors } from '@/constants/precinct';
import { useSession } from '../session';
import { RoutineRow } from '../agenda/routine-row';
import { RoutineEditor } from '../agenda/routine-editor';
import type { Routine } from '../agenda/routines';

// The calendar and Dispatch share the same assignment and per-day check state.
export function ScheduledTasks() {
  const { planner, shift, preferences } = useSession();
  const [editing, edit] = useState<Routine>();
  return (
    <View style={{ backgroundColor: '#192941', borderRadius: 16, overflow: 'hidden' }}>
      {planner.personal.map((item, i) => (
        <View key={item.id} style={i ? { borderTopColor: colors.line, borderTopWidth: 1 } : undefined}>
          <RoutineRow row={{ item, entry: shift.entry(item.id) }} date={shift.day}
            edit={edit} log={({ item }, amount, rest, checked) => planner.log(item, shift.day, amount, rest, checked)} />
        </View>
      ))}
      {editing && <RoutineEditor initial={editing} day={shift.day} today={shift.day} sunday={preferences.sunday}
        onClose={() => edit(undefined)} onSave={item => { planner.save(item); edit(undefined); }} />}
    </View>
  );
}
