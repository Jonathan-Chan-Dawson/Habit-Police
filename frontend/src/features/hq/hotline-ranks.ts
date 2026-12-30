import type { Journal } from '../agenda/model';

// Costume changes only. No rewards or coaching features are gated on these ranks.
export const ranks = [
  { days: 0, name: 'The Bean', look: 'a tiny bean with a sticker badge', line: 'I said I was in charge. I never said I was large.' },
  { days: 1, name: 'Rookie', look: 'a bean with a crooked blue cap', line: 'They let me wear the hat. I’m basically management.' },
  { days: 3, name: 'Detective', look: 'a detective with a magnifying glass', line: 'I found a suspect. Hang on. That’s my reflection.' },
  { days: 7, name: 'Partner', look: 'a uniformed bean with a headset', line: 'You take the stairs. I’ll ride in your pocket.' },
  { days: 14, name: 'Specialist', look: 'a bean in a gold cap, lab coat and round glasses', line: 'I’ve studied the data. We need a smaller phone.' },
  { days: 30, name: 'Your Bean', look: 'a caped bean with a winged gold cap', line: 'You made me a hero. My family still thinks I’m a side dish.' },
  { days: 60, name: 'Classified', look: 'a bean in a charcoal fedora, dark glasses and false moustache', line: 'Officer Bean? Never heard of him. I’m a lentil.' },
] as const;

export function hotlineProgress(journal: Journal, chats: string[], today: string, earned = 0) {
  const dates = new Set(chats);
  for (const [day, entries] of Object.entries(journal.entries)) {
    if (day <= today && Object.values(entries).some(e => e.amount > 0 || e.note || e.checked?.length))
      dates.add(day);
  }
  const level = Math.max(earned, ranks.findLastIndex(rank => rank.days <= dates.size));
  return { level, remaining: (ranks[level + 1]?.days ?? dates.size) - dates.size };
}
