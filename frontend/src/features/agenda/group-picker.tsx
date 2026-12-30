import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Text, TextInput, View } from '@/components/themed';
import { Icon } from '@/components/art/symbols';
import { Button, row } from '@/components/ui';
import { colors, typeface } from '@/constants/precinct';
import { useSession } from '../session';
import { groupOptions, groupingNames, groupingNamesKeys, itemGroup, itemKey, type DayItem, type Labels } from './groups';
import { accent, ink, line, muted, soft, surface } from './theme';

export function GroupPicker({ items, close }: { items: DayItem[]; close: () => void }) {
  const { preferences, prefer } = useSession();
  const { grouping = 'time', groupLabels = {} } = preferences;
  const [editing, edit] = useState(false);
  const [key, select] = useState('');
  const [draft, setDraft] = useState('');
  const mode = grouping === 'type' || grouping === 'list' ? undefined : grouping;
  const editable = mode === 'time' ? items.filter(part => !part.time) : items;
  function assign(label?: string) {
    if (!mode || !key) return;
    const next: Labels = { ...groupLabels };
    const previous = { ...next[key] };
    delete previous[mode];
    if (label) next[key] = { ...previous, [mode]: label };
    else if (Object.keys(previous).length) next[key] = previous;
    else delete next[key];
    prefer({ groupLabels: Object.keys(next).length ? next : undefined });
    select('');
  }
  return (
    <View style={s.menu}>
      <View style={[row, { gap: 8 }]}>
        <Text style={[s.label, { flex: 1 }]}>{editing ? 'Choose a group for each item' : 'Group by'}</Text>
        <Button onPress={close} style={s.choice}><Text style={s.link}>Done</Text></Button>
      </View>
      {editing && mode ? (
        <>
          {mode === 'time' && <Text style={s.detail}>Items with a set time follow their schedule.</Text>}
          {editable.map(part => {
            const id = itemKey(part);
            const title = 'row' in part ? part.row.item.title : part.mission.title;
            const selected = itemGroup(part, mode, groupLabels);
            return (
              <View key={id} style={s.section}>
                <Button accessibilityLabel={'Change group for ' + title + ', ' + selected}
                  accessibilityState={{ expanded: id === key }} style={[row, { gap: 8 }]}
                  onPress={() => { select(key === id ? '' : id); setDraft(''); }}>
                  <Text style={[s.label, { flex: 1 }]}>{title}</Text>
                  <Text style={[s.detail, { maxWidth: '42%' }]}>{selected}</Text>
                  <Icon name={id === key ? 'up' : 'down'} color={colors.blue} size={16} />
                </Button>
                {id === key && (
                  <>
                    <View style={s.wrap}>
                      {groupOptions(mode, groupLabels).map(option => (
                        <Button key={option} accessibilityState={{ selected: option === selected }}
                          onPress={() => assign(option)} style={[s.choice, selected === option && s.active]}>
                          <Text style={s.label}>{option}</Text>
                        </Button>
                      ))}
                      {groupLabels[id]?.[mode] && <Button style={s.choice} onPress={() => assign()}>
                        <Text style={s.link}>Reset</Text>
                      </Button>}
                    </View>
                    {mode === 'area' && (
                      <View style={[row, { gap: 6, paddingVertical: 6 }]}>
                        <TextInput accessibilityLabel={'New area for ' + title} style={s.input} maxLength={32}
                          value={draft} placeholder="New area" placeholderTextColor={muted} onChangeText={setDraft} />
                        <Button disabled={!draft.trim()} style={s.choice} onPress={() => assign(draft.trim())}>
                          <Text style={s.link}>Assign</Text>
                        </Button>
                      </View>
                    )}
                  </>
                )}
              </View>
            );
          })}
        </>
      ) : (
        <>
          <View style={s.wrap}>
            {groupingNamesKeys().map(by => (
              <Button key={by} accessibilityState={{ selected: grouping === by }}
                style={[s.choice, by === grouping && s.active]} onPress={() => {
                  prefer({ grouping: by });
                  if (by === grouping || by === 'list' || by === 'type') close();
                }}>
                {by === grouping && <Icon name="check" size={15} color={accent} />}
                <Text style={s.label}>{groupingNames[by]}</Text>
              </Button>
            ))}
          </View>
          {!!mode && !!editable.length && (
            <Button style={[row, { gap: 7 }]} onPress={() => edit(true)}>
              <Icon name="pencil" size={16} color={colors.blue} />
              <Text style={s.link}>{mode === 'area' ? 'Assign areas' : mode === 'time' ? 'Set time of day' : 'Set commitments'}</Text>
            </Button>
          )}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  menu: { padding: 12, borderRadius: 16, backgroundColor: surface, gap: 8, borderWidth: 1, borderColor: line },
  section: { borderTopWidth: 1, borderColor: line, paddingTop: 4 },
  wrap: { ...row, flexWrap: 'wrap', gap: 6, paddingVertical: 4 },
  choice: { ...row, gap: 5, paddingHorizontal: 11, backgroundColor: soft, borderRadius: 12, maxWidth: '100%' },
  active: { backgroundColor: '#1c4948', borderColor: accent, borderWidth: 1 },
  label: { color: ink, fontFamily: typeface.bold, fontSize: 14, flexShrink: 1 },
  detail: { color: muted, fontFamily: typeface.body, fontSize: 14 },
  link: { color: colors.blue, fontFamily: typeface.heavy, fontSize: 14 },
  input: { flex: 1, fontFamily: typeface.body, fontSize: 16, color: ink, backgroundColor: '#142138',
    borderRadius: 10, minHeight: 44, paddingHorizontal: 10 },
});
