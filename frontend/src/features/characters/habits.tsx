import { Text, View, paint, usePalette } from '@/components/themed';
import { typeface } from '@/constants/precinct';
import Svg, { Circle, Path, Rect, G } from 'react-native-svg';

// A badge describes the habit, independently of the user's chosen portrait.
// Presets only prefill the intake form. Nothing here classifies evidence.
export const habits = [
  [
    'Sleep',
    /sleep|staying up late|snooz|bedtime|late nights?|alarm/i,
    'Staying up late',
    'Count Snoozula',
    'Consistent bedtime',
    'Agent Moonbeam',
    '#a894f8',
  ],
  [
    'Water',
    /water|hydrat|drink more/i,
    'Forgetting water',
    'The Dry Spy',
    'Drink water',
    'Captain Splash',
    '#66caff',
  ],
  [
    'Meals',
    /snack|food|meal|breakfast|lunch|dinner|eating|cook/i,
    'Skipping meals',
    'The Lunch Ghost',
    'Cook a meal',
    'Chef Pepper',
    '#ffad65',
  ],
  [
    'Movement',
    /sitting|sedentary|walk|stretch|run\b|exercise|workout|moving/i,
    'Sitting for hours',
    'Sofa Sam',
    'Take a walk',
    'Scout Stride',
    '#75dbb2',
  ],
  [
    'Money',
    /impulse|shopping|spend|budget|sav(e|ing) money|finance|purchase/i,
    'Impulse shopping',
    'Baron Buy Now',
    'Track spending',
    'Penny Wise',
    '#ffd067',
  ],
  [
    'Chores',
    /laundry|dishes|chores|clean|tidy|clutter|room reset/i,
    'Putting off laundry',
    'The Sock Thief',
    'Tidy my room',
    'Deputy Suds',
    '#91c8ff',
  ],
  [
    'Self-talk',
    /self[ -]talk|self[ -]critic|kind to myself|affirmation|ruminat/i,
    'Negative self-talk',
    'The Inner Critic',
    'Kind self-talk',
    'Officer Echo',
    '#ff9fb2',
  ],
  [
    'Screen',
    /scroll|social media|phone|binge|youtube|tiktok|streaming|gaming|screen break/i,
    'Binge watching',
    'The Autoplay Kid',
    'Screen breaks',
    'Agent Offline',
    '#b6a7ff',
  ],
  [
    'Planning',
    /schedule|planning|calendar|plan my|running late|deadline/i,
    'Running late',
    'Minute Mischief',
    'Plan my day',
    'Sergeant Schedule',
    '#ff9792',
  ],
  [
    'Focus',
    /homework|study|studyin|reading|procrastinat|focus|avoidance/i,
    'Avoiding homework',
    'Professor Later',
    'Focused study',
    'Inspector Index',
    '#8fc4fc',
  ],
  [
    'Connection',
    /interrupt|listen|friend|family|call home|conversation/i,
    'Interrupting others',
    'The Talkover',
    'Call a friend',
    'Officer Olive',
    '#8de2d4',
  ],
  [
    'Mindfulness',
    /journal|meditat|breath|worry|overthink/i,
    'Overthinking',
    'The What If',
    'Journal',
    'Scout Stillwater',
    '#85d6cb',
  ],
  [
    'Grooming',
    /nail bit|bit.*nails|floss|brush.*teeth/i,
    'Nail biting',
    'Sir Nibbles',
    'Floss',
    'Deputy Pearl',
    '#ffd197',
  ],
  [
    'Music',
    /music|piano|guitar|instrument|practice songs|rehearsal/i,
    'Skipping rehearsal',
    'The Missing Beat',
    'Practice guitar',
    'Riff Ranger',
    '#dfaeff',
  ],
  [
    'Rest',
    /overwork|working through breaks|taking breaks|take breaks|burnout|work late/i,
    'Working through breaks',
    'Chief Overtime',
    'Take breaks',
    'Agent Breather',
    '#f2b388',
  ],
] as const;

export function habitIndex(habit: string) {
  return habits.findIndex(([, match]) => match.test(habit));
}
// Split common habits that share a preset so neighboring rows are recognizable.
// These matches are visual only. They never change the user's habit or its goal.
const symbols = [
  [/impulse buy|impulse shop|shopping|online purchases/i, '#ffd067', 'M5 8h14l2 13H3L5 8ZM9 10V6a3 3 0 0 1 6 0v4'],
  [/procrastinat|putting off/i, '#ffbf75', 'M5 3h14M5 21h14M7 3v3c0 3 3 4 5 6-2 2-5 3-5 6v3M17 3v3c0 3-3 4-5 6 2 2 5 3 5 6v3M10 18h4'],
  [/oversleep|snooz|alarm/i, '#ff9ca4', 'M4.5 13a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0M12 9v4l3 1.5M3 6l3-3m12 0 3 3M7 19l-2 2m12-2 2 2'],
  [/daydream|mind wandering/i, '#8ddaff', 'M6 18a4 4 0 1 1 .3-8 6 6 0 0 1 11.6 1A3.5 3.5 0 1 1 18 18Z'],
  [/study|studies|homework|classwork/i, '#ffcf78', 'M2 9l10-5 10 5-10 5zM6 11v5q6 5 12 0v-5M22 9v6'],
  [/gym|exercise|weights?|work[ -]?out|lifting/i, '#ff9e8d', 'M7 12h10M2 10v4m20-4v4M4 7h3v10H4zM17 7h3v10h-3z'],
  [/clear.*desk|declutter|tidy|clean/i, '#78e6cc', 'M10 4Q10 12 2 13Q10 14 10 22Q11 14 18 13Q11 12 10 4ZM18 2v6m-3-3h6'],
  [/\b(read|books?)\b/i, '#8fc4fc', 'M12 6Q8 3 2 4.5v14Q8 17 12 20q4-3 10-1.5v-14Q16 3 12 6v14'],
] as const;

export function HabitIcon({ habit, size = 30, ink }: { habit: string; size?: number; ink?: string }) {
  const symbol = symbols.find(([pattern]) => pattern.test(habit));
  const index = habitIndex(habit);
  const key = habit.trim().toLowerCase();
  const hash = Array.from(key).reduce((n, ch) => (31 * n + ch.codePointAt(0)!) >>> 0, 0);
  const color = ink ?? symbol?.[1] ?? habits[index]?.[6] ?? habits[hash % habits.length][6];
  const tint = paint(usePalette(), color);
  const glyph = ink ? size : Math.round(size * 0.68);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      aria-hidden style={{ width: size, height: size, borderRadius: Math.round(size * 0.32),
        alignItems: 'center', justifyContent: 'center', backgroundColor: ink ? 'transparent' : tint + '19' }}>
      {symbol ? (
        <Svg width={glyph} height={glyph} viewBox="0 0 24 24">
          <Path d={symbol[2]} stroke={tint} strokeWidth={1.9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      ) : index >= 0 ? (
        <HabitBadge index={index} size={glyph} simple color={tint} />
      ) : (
        <Text allowFontScaling={false} style={{ fontFamily: typeface.heavy, fontSize: Math.round(size * 0.51), color: tint }}>
          {(key.match(/[\p{L}\p{N}]/u)?.[0] ?? '•').toUpperCase()}
        </Text>
      )}
    </View>
  );
}

export function HabitBadge({ index, size = 28, simple = false, color }: { index: number; size?: number; simple?: boolean; color?: string }) {
  const item = habits[index];
  if (!item) return null;
  const ink = '#18283f',
    tint = color ?? item[6];
  const glyphs = {
    Sleep: <Path d="M24 4Q8 7 10 23Q13 40 31 35Q39 32 41 24Q30 28 24 21Q18 14 24 4Z" />,
    Water: <Path d="M24 4C20 11 10 21 10 29A14 14 0 0 0 38 29Q38 22 24 4Z" />,
    Meals: (
      <>
        <Path d="M6 22h36Q39 40 24 40T6 22" />
        <Path fill={simple ? 'none' : '#fff4d4'} d="M9 22Q6 12 17 13Q23 2 30 12Q42 11 39 22Z" />
      </>
    ),
    Movement: <Path d="M7 12h14l4 10 15 6q5 2 2 10H6Z M6 33h36M20 16l-6 3M22 22l-6 3" />,
    Money: (
      <>
        <Rect x="5" y="11" width="38" height="28" rx="7" />
        <Path d="M43 20H32Q22 25 32 31H43Z" fill={simple ? 'none' : '#fff2c1'} />
      </>
    ),
    Chores: <Path d="M16 7L4 15l6 10 5-3v19h19V22l5 3 5-10L32 7Q24 19 16 7Z" />,
    'Self-talk': <Path d="M24 41L7 23Q-1 7 16 7Q22 7 24 14Q30 2 40 10Q48 19 35 30Z" />,
    Screen: (
      <>
        <Rect x="10" y="4" width="28" height="40" rx="6" />
        <Path d="M20 9h8M22 39h4" />
      </>
    ),
    Planning: (
      <>
        <Rect x="6" y="10" width="36" height="32" rx="5" />
        <Path d="M7 19h34M16 5v9M32 5v9" />
      </>
    ),
    Focus: <Path d="M5 9Q14 6 24 12Q35 6 43 9v29Q33 35 24 41Q15 35 5 38ZM24 12V39" />,
    Connection: <Path d="M6 22Q6 6 24 6T42 22Q42 37 24 37L11 43l2-9Q6 31 6 22Z" />,
    Mindfulness: <Path d="M24 40Q6 35 5 16l9 4Q17 9 24 4Q32 10 34 20l9-4Q40 39 24 40Z" />,
    Grooming: <Path d="M24 10C5-2 5 19 11 34Q16 49 21 34Q24 25 27 34Q33 50 38 32Q47-1 24 10Z" />,
    Music: (
      <>
        <Path fill="none" strokeWidth={5} d="M19 32V12l21-6v23" />
        <Circle cx={13} cy={34} r={7} />
        <Circle cx={34} cy={29} r={7} />
      </>
    ),
    Rest: (
      <>
        <Path fill="none" d="M35 21Q50 20 38 32H34M16 11V6M26 11V6" />
        <Path d="M6 16h30v11Q35 41 21 41Q6 41 6 27Z" />
      </>
    ),
  };
  const y = [14, 20, 30, 30, 25, 26, 21, 24, 28, 24, 21, 26, 20, 24, 26][index];
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <G fill={simple ? 'none' : tint} stroke={simple ? tint : ink} strokeWidth={simple ? 3.8 : 3} strokeLinejoin="round" strokeLinecap="round">
        {glyphs[item[0]]}
      </G>
      {!simple && ![0, 3, 4, 9, 13].includes(index) && (
        <G fill={ink}>
          <Circle cx={18} cy={y} r={2} />
          <Circle cx={30} cy={y} r={2} />
          <Path
            d={'M21 ' + (y + 3) + 'q3 4 6 0'}
            stroke={ink}
            strokeWidth={2}
            fill="none"
            strokeLinecap="round"
          />
        </G>
      )}
    </Svg>
  );
}
