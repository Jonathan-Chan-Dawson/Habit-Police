import { View } from 'react-native';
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
      {value === 0 && <Path d="M5 8l4-2m6 0l4 2" strokeWidth={1.6} stroke={ink} strokeLinecap="round" />}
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
  value,
  select,
  disabled,
}: {
  value?: Mood;
  select: (mood: Mood) => void;
  disabled: boolean;
}) {
  return (
    <View style={{ gap: 5 }}>
      <View style={[row, { justifyContent: 'space-between' }]}>
        <Label weight="bold" size={14}>
          How are you feeling?
        </Label>
        <Label size={13} color={value === undefined ? colors.muted : moods[value][1]} weight="bold">
          {value === undefined ? 'Pick one' : moods[value][0]}
        </Label>
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Mood"
        style={[row, { gap: 3, flexWrap: 'wrap' }]}
      >
        {moods.map(([title, tint], index) => {
          const score = index as Mood;
          const checked = value === score;
          return (
            <Button
              key={title}
              accessibilityRole="radio"
              aria-checked={checked}
              accessibilityLabel={score + ' · ' + title}
              disabled={disabled}
              onPress={() => select(score)}
              style={[
                center,
                {
                  flexGrow: 1,
                  minWidth: 44,
                  paddingVertical: 4,
                  gap: 1,
                  borderWidth: 1.5,
                  borderRadius: 15,
                  backgroundColor: checked ? tint + '25' : '#1e2c42',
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
    </View>
  );
}
