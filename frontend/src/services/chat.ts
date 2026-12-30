import { sensitive, support } from './guidance.ts';
import type { ChatMessage, ChatRequest, Lead, Member, Mission } from './precinct';

export const maxMessage = 1000;
// The server accepts 20 messages. Older ones are dropped first, so a long chat keeps working.
const maxTurns = 16;
const maxCharacters = 6000;

const line = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 200);

/** What Bean may know about this player's game. Never includes report text or identifiers. */
export function caseFile(members: Member[], missions: Mission[], leads: Lead[]) {
  const people = members
    .filter((m) => !m.archived)
    .map((m) => {
      const progress =
        m.kind === 'jail'
          ? 'suspect, ' + m.stage + (m.cleanDays ? ', clean days: ' + m.cleanDays : '')
          : m.source === 'server'
            ? 'recruit, badge ' + m.rank + ', streak: ' + m.streak
            : 'recruit, level ' + m.level;
      return m.name + ' (' + m.habit + '): ' + progress;
    });
  const open = missions
    .filter((m) => m.active)
    .map((m) => {
      const owner = members.find((member) => member.id === m.memberId);
      return 'Open mission' + (owner ? ' for ' + owner.name : '') + ': ' + m.title;
    });
  const found = leads.map(
    (l) =>
      'Lead: ' + l.label + ', ' + (l.kind === 'bad' ? 'unwanted' : 'helpful') + ' habit, days seen: ' +
      l.days + (l.tracking ? '' : ', ready for the player to decide'),
  );
  return [...found.slice(0, 8), ...open.slice(0, 8), ...people]
    .map(line)
    .filter((text) => text && !sensitive(text))
    .slice(0, 30);
}

/** The recent part of a chat that may leave the device, starting with a user message. */
export function outgoing(messages: ChatMessage[], file: string[]): ChatRequest {
  const recent: ChatRequest['messages'] = [];
  let size = 0;
  for (const { role, text, onDevice } of [...messages].reverse()) {
    if (onDevice) continue;
    size += text.length;
    if (recent.length && (recent.length === maxTurns || size > maxCharacters)) break;
    recent.unshift({ role, text });
  }
  while (recent.length > 1 && recent[0].role === 'bean') recent.shift();
  return { messages: recent, case_file: file };
}

// Prewritten answers for the demo without AI. They must match the game's real rules.
const guide: [RegExp, string][] = [
  [
    /\bmissions?\b|\btimer\b/i,
    'A mission is a small experiment, usually a few minutes long. Start it, try it, then tell me if it worked. Only “worked” moves a case forward. You’ll find them all in Dispatch, top right.',
  ],
  [
    /\bjailbreak|\bcontained?\b|\bclosed?\b|\bclean days?\b/i,
    'Three clean days contain a suspect. Seven close the case. A clean day needs a mission that worked. If the habit comes back later, that’s a jailbreak, but your notes stay on file.',
  ],
  [
    /\blevels?\b|\bxp\b|\branks?\b|\bstreaks?\b|\bbadges?\b/i,
    'Each day of practice earns a recruit 25 XP, and 100 XP is a level. Practice 3, 5 or 7 days in a row for the Private, Corporal and Sergeant badges. A missed day resets the streak, never the badge.',
  ],
  [
    /\bacademy\b|\brecruits?\b|\bgood habits?\b/i,
    'Recruits are habits you want to keep. Open Academy and log practice to train them. They work for snacks.',
  ],
  [
    /\bjail\b|\bsuspects?\b|\bcases?\b|\bcatch\b|\bbad habits?\b/i,
    'Suspects are habits you want to change. File reports at HQ, and when the same habit shows up on three days I’ll have a lead. You decide whether to open the case. You can also add one yourself in Jail.',
  ],
  [
    /\breports?\b|\blog\b|\bfile\b/i,
    'At HQ, open the chat style picker, choose File a report and write what happened. I look for habits in it. Chatting here never files anything.',
  ],
  [
    /\bshift\b|\bplan\b|\bcalendar\b|\blight day\b/i,
    'Open Today to see your tasks and scheduled habits. Tap the calendar to pick a date. Light day suggests a smaller step while keeping your goal.',
  ],
  [
    /\b(?:jokes?|funny|laugh|riddle|fun)\b/i,
    'I arrested an alarm clock once. The charge was resisting a rest.',
  ],
  [
    /\b(?:who are you|your name|about you|bean)\b/i,
    'Officer Bean. Desk officer, hat enthusiast, sworn enemy of the snooze button.',
  ],
  [
    /\b(?:play|start|works?|game|rules|help|do here)\b/i,
    'Habits you want to change are suspects. Habits you want to keep are recruits. File reports to gather evidence, try small missions, and watch who ends up in Jail or the Academy.',
  ],
  [/^\s*(?:hi|hey|hello|yo|salam|good (?:morning|evening))\b/i, 'Hello, Detective! Ask me how the game works, or demand a joke.'],
];

export function sampleAnswer(text: string) {
  return (
    guide.find(([topic]) => topic.test(text))?.[1] ??
    'That one needs the live AI. Without it I only know the rulebook: suspects, recruits, missions, badges and reports. Also one joke.'
  );
}

/** Sensitive messages get a fixed, serious answer and never leave the device. */
export const answerOnDevice = (text: string) => (sensitive(text) ? support : undefined);
