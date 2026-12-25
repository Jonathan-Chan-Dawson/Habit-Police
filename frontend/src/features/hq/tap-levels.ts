// This is a temporary HQ game. It never changes Academy XP or ranks.
export const tapsPerLevel = 10;
const levels = [
  ['dizzy', 'radio', 'How many detectives are in here?', '#8bd3ff'],
  ['shades', 'worked', 'Undercover. You saw nothing.', '#72e2cd'],
  ['disguise', 'clue', 'Bean? Never heard of him.', '#ffb77e'],
  ['sleepy', 'pause', 'Just resting my… evidence…', '#c2b0ff'],
  ['gold', 'promotion', 'Fifty taps. One shiny promotion.', '#ffce64'],
  ['stars', 'worked', 'I can see the whole precinct!', '#7ce6ff'],
  ['imp', 'clue', 'I confess. I ate the evidence.', '#ff9992'],
  ['vip', 'promotion', 'Dispatch, roll out the red carpet.', '#ffb363'],
  ['gold', 'worked', 'Does a crown fit over a hat?', '#ffe497'],
  ['crown', 'badge', 'Case closed. You caught the tap king.', '#ffce4b'],
] as const;
export const crownAt = levels.length * tapsPerLevel;

const greetings = [
  { at: 5, sound: 'clue', face: 'startled', line: 'Easy on the badge!' },
  { at: 3, sound: 'reply', face: 'laugh', line: 'That tickles, Detective.' },
  { at: 1, sound: 'bean', face: 'wink', line: 'Fingerprint received, Detective.' },
] as const;

export function tapStage(count: number) {
  const level = Math.min(levels.length, Math.floor(count / tapsPerLevel));
  const entry = levels[level - 1];
  if (!entry) {
    const greeting = greetings.find((g) => count >= g.at);
    return {
      level: 0,
      face: greeting?.face,
      line: greeting?.line,
      accent: '#95ccff',
      sound: greeting?.at === count ? greeting.sound : undefined,
    };
  }
  const [face, sound, line, accent] = entry;
  return { level, face, line, accent, sound: count === level * tapsPerLevel ? sound : undefined };
}
