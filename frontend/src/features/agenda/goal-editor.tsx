import { useState } from 'react';
import { TextInput, View } from '@/components/themed';
import { Button, Label, center, row } from '@/components/ui';
import { colors, typeface } from '@/constants/precinct';
import { basic, goalSchema, unitName, units, type Goal } from './model';

export const field = {
  backgroundColor: '#101d30',
  color: colors.paper,
  borderRadius: 12,
  fontFamily: typeface.body,
  fontSize: 16,
  minHeight: 44,
  paddingHorizontal: 11,
};

export function GoalEditor({ value, change, allowWeekly = true, standalone = false }: { standalone?: boolean; value: Goal; allowWeekly?: boolean; change: (goal: Goal) => void }) {
  const [more, expand] = useState(value.unit !== 'Check' || !!value.weekly);
  const { unit, weekly } = value;
  const valid = goalSchema.safeParse(value).success;
  const heading = unit === 'Check' ? 'Check off' : value.target + ' ' + unitName(value);
  return (
    <View style={{ gap: 7 }}>
      {!standalone && <Button
        accessibilityState={{ expanded: more }}
        accessibilityLabel="Goal and frequency"
        onPress={() => expand(!more)}
        style={[
          row,
          { paddingHorizontal: 12, gap: 6, backgroundColor: '#13263a', borderRadius: 13 },
        ]}
      >
        <Label weight="bold" size={14} color="#93ead3" style={{ flex: 1 }}>
          Goal · {heading}
          {weekly ? ' · ' + weekly + ' days/week' : ''}
        </Label>
        <Label color={colors.blue} size={14}>
          {more ? 'Hide' : 'Edit'}
        </Label>
      </Button>}
      {(standalone || more) && (
        <>
          <View style={[row, { gap: 5, flexWrap: 'wrap' }]}>
            {units.map((u) => (
              <Button
                key={u}
                accessibilityState={{ selected: unit === u }}
                onPress={() =>
                  change({
                    ...basic,
                    unit: u,
                    weekly,
                    target:
                      u === 'Glasses'
                        ? 8
                        : u === 'Minutes' || u === 'Pages'
                          ? 10
                          : u === 'Count'
                            ? 3
                            : 1,
                  })
                }
                style={[
                  center,
                  {
                    paddingHorizontal: 10,
                    borderRadius: 12,
                    backgroundColor: u === unit ? '#87e6ce' : '#17263a',
                  },
                ]}
              >
                <Label weight="bold" size={14} color={u === unit ? colors.ink : colors.paper}>
                  {u}
                </Label>
              </Button>
            ))}
          </View>
          {unit !== 'Check' && (
            <>
              <View style={[row, { gap: 7, flexWrap: 'wrap' }]}>
                {(['minimum', 'target', 'stretch'] as const).map((key, i) => (
                  <View key={key} style={{ flex: 1, minWidth: 72, gap: 4 }}>
                    <Label size={13} color={colors.muted}>
                      {['Minimum', 'Target', 'Stretch'][i]}
                    </Label>
                    <TextInput
                      style={field}
                      accessibilityLabel={key + ' amount'}
                      keyboardType="number-pad"
                      maxLength={4}
                      selectTextOnFocus
                      placeholder={key === 'target' ? '1' : '—'}
                      placeholderTextColor={colors.muted}
                      value={String(value[key] || '')}
                      onChangeText={(s) =>
                        change({ ...value, [key]: Number(s.replace(/\D/g, '')) })
                      }
                    />
                  </View>
                ))}
              </View>
              <Label size={13} color={valid ? colors.muted : colors.gold}>
                {valid
                  ? 'Minimum and stretch are optional. A minimum counts as a practice day.'
                  : 'Set a positive target above the minimum and below the stretch goal.'}
              </Label>
            </>
          )}
          {allowWeekly && <Button
            accessibilityRole="switch"
            accessibilityState={{ checked: !!weekly }}
            onPress={() => change({ ...value, weekly: weekly ? 0 : 3 })}
            style={[row, { gap: 8 }]}
          >
            <Label weight="bold" size={14} style={{ flex: 1 }}>
              Flexible days per week
            </Label>
            <Label color={colors.blue}>{weekly ? 'On' : 'Off'}</Label>
          </Button>}
          {!!weekly && (
            <View style={[row, { gap: 4, flexWrap: 'wrap' }]}>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <Button
                  key={n}
                  accessibilityLabel={n + ' days per week'}
                  accessibilityState={{ selected: n === weekly }}
                  style={[
                    center,
                    {
                      minWidth: 34,
                      flexGrow: 1,
                      borderRadius: 10,
                      backgroundColor: n === weekly ? colors.gold : colors.ink,
                    },
                  ]}
                  onPress={() => change({ ...value, weekly: n })}
                >
                  <Label weight="bold" color={n === weekly ? colors.ink : colors.paper}>
                    {n}
                  </Label>
                </Button>
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}
