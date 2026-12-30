import { typeface } from '@/constants/precinct';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Pressable, Text, View } from '@/components/themed';
import { useSession } from '../session';
import { schedule } from './schedule';
import { accent, ink, line, muted, surface } from './theme';
import { unitName } from './model';
import { SmallAction } from './small-action';
import type { Routine } from './routines';
import { recoverItem, recoveryItems } from './task-helpers';

type Props = {
  archived?: boolean;
  edit: (item: Routine) => void;
  notify: (message: string) => void;
};

export function TaskRecovery({ archived = false, edit, notify }: Props) {
  const { planner, shift: { journal, day } } = useSession();
  const [open, expand] = useState(false);
  const items = recoveryItems(planner.routines, journal, day, archived);
  if (!items.length) return null;
  const heading = archived ? 'Archive' : 'Unfinished items';
  return (
    <View style={s.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={heading + ', ' + items.length}
        onPress={() => expand(!open)}
        style={s.heading}
      >
        <Text style={s.title}>{heading} ({items.length})</Text>
        <Text style={s.link}>{open ? 'Hide' : 'Show'}</Text>
      </Pressable>
      {open && items.map((item) => {
        const next = recoverItem(item, journal, day, planner.focus?.id);
        const moves = next && next.start !== item.start;
        const action = !archived ? 'Move to today' : moves ? 'Restore to today' : 'Restore';
        const entry = item.once && journal.entries[item.start]?.[item.id];
        const date = new Date(item.start + 'T12:00:00').toLocaleDateString(undefined, {
          month: 'short', day: 'numeric', year: 'numeric',
        });
        return (
          <View key={item.id} style={s.item}>
            <Text style={s.title}>{item.title}</Text>
            <Text style={s.detail}>
              {item.once ? 'Due ' + date : schedule(item) + (item.start > day ? ' from ' + date : '')}
              {item.time ? ' · ' + item.time : ''}
            </Text>
            {entry && entry.amount > 0 && moves && (
              <Text style={s.detail}>{entry.amount} {unitName(entry.goal, entry.amount)} will stay on {date}.</Text>
            )}
            {!next ? (
              <Text style={s.detail}>Finish or discard this focus session to make changes.</Text>
            ) : (
              <View style={s.buttons}>
                <SmallAction label={action} name={action + ', ' + item.title} action={() => {
                  planner.save(next);
                  notify(item.title + (archived ? ' restored' : ' moved to today'));
                }} />
                {!archived && (
                  <>
                    <SmallAction label="Edit" name={'Reschedule ' + item.title} action={() => edit(item)} />
                    <SmallAction label="Archive" name={'Archive ' + item.title}
                      action={() => {
                        planner.save({ ...item, archived: true });
                        notify(item.title + ' archived');
                      }} />
                  </>
                )}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 16, borderColor: line, borderWidth: 1, backgroundColor: surface },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 14 },
  title: { color: ink, fontSize: 15, fontFamily: typeface.bold, flexGrow: 1, flexShrink: 1 },
  link: { color: accent, fontFamily: typeface.bold, fontSize: 14 },
  item: { borderTopWidth: 1, borderColor: line, paddingHorizontal: 14, paddingVertical: 12, gap: 4 },
  detail: { fontFamily: typeface.body, color: muted, fontSize: 13, lineHeight: 18 },
  buttons: { marginTop: 4, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
