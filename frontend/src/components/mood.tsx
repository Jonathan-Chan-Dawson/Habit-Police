import { useState } from 'react';
import { Icon } from './art/symbols';
import { View } from '@/components/themed';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { colors } from '@/constants/precinct';
import type { Mood } from '@/services/precinct';
import { Button, Label, center, row } from './ui';

const moods = [
  ['Awful', '#ff938a', 'M7 17q5-6 10 0'],
  ['Low', '#fca575', 'M7 17q5-4 10 0'],
  ['Meh', '#ffca72', 'M8 16h8'],
  ['Okay', '#ffe394', 'M8 15q4 3 8 0'],
  ['Good', '#92dec4', 'M7 14q5 6 10 0'],
  ['Great', '#65e0c4', 'M6 13h12q-6 12-12 0'],
] as const;

export function MoodFace({ value }: { value: Mood }) {
  const ink = '#222c40';
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={11.5} fill={moods[value][1]} />
      {value === 5 ? (
        <Path
          d="M5 10q2-4 5 0m4 0q2-4 5 0"
          stroke={ink}
          strokeWidth={1.8}
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        [8, 16].map((x) => <Ellipse key={x} cx={x} cy={10} rx={1.35} ry={1.8} fill={ink} />)
      )}
      {value === 0 && (
        <Path d="M5 8l4-2m6 0l4 2" strokeWidth={1.6} stroke={ink} strokeLinecap="round" />
      )}
      <Path
        d={moods[value][2]}
        stroke={ink}
        strokeWidth={1.65}
        fill={value === 5 ? ink : 'none'}
        strokeLinecap="round"
      />
    </Svg>
  );
}
export function MoodPicker({
  mode,
  expandedByDefault = false,
  value,
  select,
  disabled,
}: {
  expandedByDefault?: boolean;
  mode: React.ReactNode;
  value?: Mood;
  select: (mood?: Mood) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(expandedByDefault);
  const tint = value === undefined ? colors.muted : moods[value][1];
  return (
    <View style={{ gap: 4 }}>
      <View style={[row, { justifyContent: 'space-between', gap: 4, flexWrap: 'wrap' }]}>
        {mode}
        <Button
          disabled={disabled}
          accessibilityLabel={
            value === undefined ? 'Mood, optional' : 'Mood, ' + value + ' ' + moods[value][0]
          }
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
          style={[row, { gap: 5, paddingHorizontal: 6 }]}
        >
          {value === undefined ? (
            <Icon name="mood" size={19} color={tint} />
          ) : (
            <MoodFace value={value} />
          )}
          <Label size={14} weight="bold" color={tint}>
            {value === undefined ? 'Mood' : moods[value][0]}
          </Label>
          <Icon name={open ? 'up' : 'down'} size={13} color={tint} />
        </Button>
      </View>
      {open && (
        <View
          accessibilityRole="none"
          accessibilityLabel="Mood"
          style={[row, { gap: 5, flexWrap: 'wrap' }]}
        >
          {moods.map(([title, tint], index) => {
            const score = index as Mood;
            const checked = value === score;
            return (
              <Button
                key={title}
                accessibilityRole="checkbox"
                aria-checked={checked}
                accessibilityLabel={score + ' · ' + title}
                disabled={disabled}
                onPress={() => {
                  select(checked ? undefined : score);
                  if (!expandedByDefault) setOpen(false);
                }}
                style={[
                  center,
                  {
                    flex: 1,
                    minWidth: 38,
                    paddingVertical: 4,
                    gap: 1,
                    borderWidth: 1.5,
                    borderRadius: 13,
                    backgroundColor: checked ? tint + '25' : '#18263d',
                    borderColor: checked ? tint : 'transparent',
                  },
                ]}
              >
                <MoodFace value={score} />
                <Label weight="bold" size={12} color={checked ? tint : colors.muted}>
                  {score}
                </Label>
              </Button>
            );
          })}
        </View>
      )}
    </View>
  );
}
