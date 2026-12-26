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
export function HabitBadge({ index, size = 28 }: { index: number; size?: number }) {
  const item = habits[index];
  if (!item) return null;
  const ink = '#18283f',
    tint = item[6];
  const glyphs = {
    Sleep: <Path d="M24 4Q8 7 10 23Q13 40 31 35Q39 32 41 24Q30 28 24 21Q18 14 24 4Z" />,
    Water: <Path d="M24 4C20 11 10 21 10 29A14 14 0 0 0 38 29Q38 22 24 4Z" />,
    Meals: (
      <>
        <Path d="M6 22h36Q39 40 24 40T6 22" />
        <Path fill="#fff4d4" d="M9 22Q6 12 17 13Q23 2 30 12Q42 11 39 22Z" />
      </>
    ),
    Movement: <Path d="M7 12h14l4 10 15 6q5 2 2 10H6Z M6 33h36M20 16l-6 3M22 22l-6 3" />,
    Money: (
      <>
        <Rect x="5" y="11" width="38" height="28" rx="7" />
        <Path d="M43 20H32Q22 25 32 31H43Z" fill="#fff2c1" />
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
      <G fill={tint} stroke={ink} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
        {glyphs[item[0]]}
      </G>
      {![0, 3, 4, 9, 13].includes(index) && (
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
