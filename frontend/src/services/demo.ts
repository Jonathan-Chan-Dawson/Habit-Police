import { localDay } from './attempt.ts';
import {observations,sensitive,support} from './guidance.ts';
import type { Lead, Mission, Dossier, PrecinctService, Snapshot, Suspect } from './precinct';

// Reserved for discovery. Never include undiscovered characters in the visible roster.
export const scrollfather: Suspect = {
  id: 'scroll',
  leadId: 'scroll',
  portrait: 'scroll',
  kind: 'jail',
  name: 'The Scrollfather',
  habit: 'Doomscrolling',
  stage: 'Investigating',
  quote: 'One more swipe.',
  tip: 'Leave the phone out of reach for a minute.',
};
const seed: Snapshot = {
  detective: 'Detective Riley',
  history: [
    { id: 'c3', memberId: 'cloud', summary: 'Case contained' },
    { id: 'c2', memberId: 'snooze', summary: 'Investigation opened' },
    { id: 'c1', memberId: 'later', summary: 'Investigation opened' },
  ],
  missions: [],
  leads: [],
  reports: [],
  members: [
    {
      id: 'later',
      portrait: 'later',
      kind: 'jail',
      name: 'Professor Later',
      habit: 'Procrastination',
      stage: 'Investigating',
      quote: 'Tomorrow sounds perfect.',
      tip: 'Pick the smallest part of the task. Try just opening the document.',
    },
    {
      id: 'snooze',
      portrait: 'snooze',
      kind: 'jail',
      name: 'Snooze Bandit',
      habit: 'Oversleeping',
      stage: 'Investigating',
      quote: 'Five more minutes…',
      tip: 'Put the alarm far enough away to stand up to turn it off.',
    },
    {
      id: 'cloud',
      portrait: 'cloud',
      kind: 'jail',
      name: 'Captain Cloudhead',
      habit: 'Daydreaming',
      stage: 'Contained',
      quote: 'Sorry, where were we?',
      tip: 'Keep a scrap of paper nearby to park a stray idea.',
    },
    {
      id: 'midnight',
      portrait: 'mugshot-cat',
      kind: 'jail',
      name: 'The Midnight Prowler',
      habit: 'Staying up late',
      stage: 'Investigating',
      quote: 'The night shift needs me.',
      tip: 'Set a wind-down alarm and dim the lights when it rings.',
    },
    {
      id: 'cart',
      portrait: 'mugshot-rabbit',
      kind: 'jail',
      name: 'The Cart Hopper',
      habit: 'Impulse buying',
      stage: 'Closed',
      quote: 'The cart said one more item for free shipping!',
      tip: 'Park the item on a wish list until tomorrow.',
    },
    {
      id: 'focus',
      portrait: 'focus',
      kind: 'academy',
      name: 'Captain Focus',
      habit: 'Studying',
      source: 'demo',
      level: 5,
      xp: 75,
      quote: 'One question at a time.',
      ability: 'Quick Start',
      tip: 'Give the first question two minutes of attention.',
    },
    {
      id: 'books',
      portrait: 'books',
      kind: 'academy',
      name: 'Inspector Bookworm',
      habit: 'Reading',
      source: 'demo',
      level: 3,
      xp: 48,
      quote: 'Every page is a clue.',
      ability: 'Page Turner',
      tip: 'Leave a book open to the next page where you eat breakfast.',
    },
    {
      id: 'riff',
      portrait: 'riff',
      kind: 'academy',
      name: 'Officer Riff',
      habit: 'Guitar practice',
      source: 'demo',
      level: 2,
      xp: 32,
      quote: 'Let’s take it from the top!',
      ability: 'Slow Jam',
      tip: 'Play one bar slowly before trying it at full speed.',
    },
    {
      id: 'strong',
      portrait: 'strong',
      kind: 'academy',
      name: 'Sergeant Strong',
      habit: 'Exercise',
      source: 'demo',
      level: 4,
      xp: 60,
      quote: 'Every step counts.',
      ability: 'Warm Up',
      tip: 'Take a short walk while your tea brews.',
    },
    {
      id: 'tidy',
      portrait: 'academy-raccoon',
      kind: 'academy',
      name: 'Cadet Tidy',
      habit: 'Clearing the desk',
      source: 'demo',
      level: 1,
      xp: 8,
      quote: 'Every pen accounted for.',
      ability: 'Clean Sweep',
      tip: 'Return three things to their homes after work.',
    },
    {
      id: 'fresh',
      portrait: 'academy-sloth',
      kind: 'academy',
      name: 'Chief Evergreen',
      habit: 'Morning walks',
      source: 'demo',
      level: 8,
      xp: 84,
      quote: 'Slow patrol. Sharp eyes.',
      ability: 'Foot Patrol',
      tip: 'Put your shoes by the door before bed. Walk one block after breakfast.',
    },
  ],
};
// Session-only pins use real roster members. No sample completions, chores or timers.
export function initialCalendarPins(connected: boolean): string[] {
  return connected ? [] : ['later', 'midnight', 'focus', 'books', 'strong'];
}

let nextId = 0;
// Keep the guided case scoped to one provider. Other demo characters keep
// their daily practice and portrait controls from the original roster.
export function createDemo(): PrecinctService {
  let opened = false;
  const evidence: Dossier['evidence'] = [];
  const missions: Mission[] = [];
  const history = [...seed.history];
  const plan = [
    'Put your phone out of reach. Open the task you meant to start.',
    'Mute one distracting app. Work on your task for five minutes.',
  ];
  function assign() {
    const title = plan[missions.length];
    if (!title) return;
    const next = {
      id: 'scroll-' + missions.length,
      memberId: scrollfather.id,
      title,
      active: true,
      minutes: 5,
    };
    missions.unshift(next);
    return next;
  }
  return {
    cases: {
      async promote(id) {
        if (id !== 'scroll') throw Error('Unknown demo lead');
        if (!opened) {
          opened = true;
          history.unshift({
            id: 'opened',
            memberId: id,
            summary: 'Investigation opened',
            at: new Date().toISOString(),
          });
          assign();
        }
        return { member: scrollfather, assigned: [...missions], history: [...history] };
      },
      async dismiss() {
        evidence.length = 0;
        return {};
      },
      async dossier() {
        return {
          triggers: ['Phone within reach'],
          evidence: [...evidence],
          missions: [...missions],
        };
      },
      async start(id) {
        const i = missions.findIndex((m) => m.id === id && m.active);
        if (i < 0) throw Error('Mission unavailable');
        const mission = missions[i];
        return (missions[i] = {
          ...mission,
          startedAt: mission.startedAt ?? new Date().toISOString(),
        });
      },
      async finish(id, result) {
        const i = missions.findIndex((m) => m.id === id);
        if (i < 0) throw Error('Unknown mission');
        if (missions[i].active) {
          missions[i] = { ...missions[i], active: false, result, finishedOn: localDay(new Date()) };
          history.unshift({
            id,
            memberId: 'scroll',
            mission: true,missionId:id,
            at: new Date().toISOString(),
            summary:
              'Mission done · ' +
              { worked: 'It worked', partly: 'Partly', didnt: 'Didn’t help' }[result],
          });
          assign();
        }
        return {
          missions: [...missions],
          history: [...history],
          next: missions.find((m) => m.active),
          updates: [],
        };
      },
    },
    mode: 'demo',
    async load() {
      return seed;
    },

    // Prewritten, like every other demo reply. Nothing is saved.
    async ask({ intent, followUpTo }) {
      if (followUpTo) return { reply: 'Useful detail. That could be the trigger.', flagged: false };
      const replies = {
        Mission: 'Try this: put your phone in another room and do the first five minutes.',
        Advice: 'Make the first step embarrassingly small. Bean started with one shoelace.',
        Investigate: 'My theory: it starts right before something boring. Watch for that moment.',
      };
      return { reply: replies[intent], flagged: false };
    },
    async submit({ text, mood }, previous) {
      const id = String(++nextId);
      const flagged=sensitive(text);const reply = flagged?support:
        mood !== null && mood <= 1
          ? 'Thanks for checking in. Take things at your own pace today.'
          : mood !== null && mood >= 4
            ? 'Glad to hear from you, Detective. I’ve saved your note.'
            : 'Got it, Detective. Your note is in the session log.';
      const report = { id, text, mood, reply, flagged, createdAt: new Date().toISOString() };
      const match=observations(text).includes('Scrolling');
      if (match) evidence.unshift({ id, reportId:id,quote: text,day:new Date().toLocaleDateString('sv-SE'),at:report.createdAt });
      const habit = { key: 'scroll', kind: 'bad' as const, label: scrollfather.habit };
      const leads: Lead[] =
        match && !opened
          ? [
              {
                ...habit,
                id: 'scroll',
                days: new Set(evidence.map((e) => e.day)).size,
                count: evidence.length,
                firstSeen: evidence[evidence.length - 1].day,
                lastSeen: evidence[0].day,
                announcement: 'Suspect found!',
              },
            ]
          : [];
      if (match)
        report.reply = opened
          ? 'I added your note to the Scrollfather’s file.'
          : 'I spotted a scrolling pattern. Does it sound familiar?';
      return {
        response: {
          id,
          reply: report.reply,
          type: match ? 'evidence_added' : 'reply_only',
          flagged,
          habits: match ? [{ ...habit, leadId: 'scroll', quote: text, confidence: 1 }] : [],
          leads,
          updates: [],
          missionsDone: [],
          counted: true,
          // One question at a time: a new suspect already asks for a decision.
          followUp: match && !leads.length ? 'What were you avoiding just before that?' : undefined,
        },
        reports: [report, ...previous],
      };
    },
  };
}
export const demo = createDemo();
