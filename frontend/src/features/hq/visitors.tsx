import { habits, habitIndex } from '../characters/habits';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import { Animated, AppState, Platform, View, useWindowDimensions } from 'react-native';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { planFor } from '@/services/attempt';
import { sensitive, sharedClues } from '@/services/guidance';
import { recordDay, reportLabel, type Member, type Report } from '@/services/precinct';
import { rememberVisitor } from './opening';
import { useSession } from '../session';
import type { Officer } from '@/components/art/officer';
import { Portrait } from '@/components/art/portrait';
import { useMemberPortrait } from '../jail/mission-state';
import { Prop } from './hidden-clue';
import { replayPlan } from '../missions/mission-card';
import { memberRef } from './composer';

// Only apply a scripted objective to its matching starter, never a vaguely related custom habit.
function training(habit: string) {
  const preset = habits.find((item) => item[4] === habit)?.[0];
  const ideas: Record<(typeof habits)[number][0], string> = {
    Sleep: 'Pick tonight’s bedtime and set a wind-down reminder',
    Water: 'Fill a glass of water and put it within reach',
    Meals: 'Choose one meal and lay out the ingredients',
    Movement: 'Walk to a nearby landmark and back',
    Money: 'Log one recent purchase in your budget',
    Chores: 'Return five loose items to their places',
    'Self-talk': 'Write one kind sentence to yourself',
    Screen: 'Put your screen down for one short break',
    Planning: 'Pick one priority and give it a place on today’s calendar',
    Focus: 'Open your notes and answer one practice question',
    Connection: 'Call a friend and ask about their day',
    Mindfulness: 'Write one line about how today felt',
    Grooming: 'Put the floss by your toothbrush and floss once',
    Music: 'Pick up the guitar and practice one chord change',
    Rest: 'Step away from your task for a quiet break',
  };
  return preset ? ideas[preset] : 'Take one small step toward ' + habit;
}

function firstMove(habit: string) {
  if (/scroll|phone|binge/i.test(habit)) return 'Put the phone out of reach for one short break';
  if (/staying up late|late nights|bedtime/i.test(habit))
    return 'Set a wind-down reminder before bedtime';
  if (/daydream/i.test(habit)) return 'Write down one stray thought, then return to the task';
  if (/laundry/i.test(habit)) return 'Put five loose items in the hamper';
  if (/sitting|sedentary/i.test(habit)) return 'Take a short movement break between tasks';
  if (/self[ -]talk/i.test(habit)) return 'Rewrite one harsh thought as advice to a friend';
  if (/shopping|spending/i.test(habit)) return 'Move one impulse buy to a wish list for tomorrow';
  return 'Pause and try a different first step · ' + habit;
}

function proof(habit: string, high = false) {
  if (/daydream/i.test(habit))
    return high
      ? 'Exhibit A, my rocket. Exhibit B, the pencil sharpener that destroyed it.'
      : 'Okay, the rocket was a pencil. But the countdown was real.';
  if (/snooz|sleep/i.test(habit))
    return 'My alarm called nine times. Surely one of those counts as a witness.';
  if (/scroll|phone/i.test(habit))
    return 'I took a screenshot. Give me a second. It’s 600 screenshots back.';
  if (/procrastin/i.test(habit)) return 'I made a folder called “Proof”. That’s most of the work.';
  if (/laundry/i.test(habit))
    return 'The sock was last seen entering the dryer. We’re looking at a second case.';
  return high
    ? 'The security footage is excellent. Unfortunately, so is my disguise.'
    : 'I have a signed statement. How important is it who signed it?';
}

function suspectReply(m: Member) {
  if (m.kind === 'academy') return 'Ready for a little fieldwork. Can I take the next shift?';
  if (/snooz|sleep/i.test(m.habit)) return 'Five more minutes, Officer. I’m in the middle of a very important dream.';
  if (/scroll|phone/i.test(m.habit)) return 'I plead the fifth. And maybe one more swipe.';
  if (/daydream/i.test(m.habit)) return 'I was on the moon. Ask Mission Control.';
  if (/procrastin/i.test(m.habit)) return 'My statement is almost ready. Can I file it tomorrow?';
  if (/laundry/i.test(m.habit)) return 'I have a witness. We just need to find the other sock.';
  return 'I was at the station, reporting myself missing.';
}

// These are props in the scene, never evidence. Each one leads to a real roster member.
const hints = {
  Peek: 'We have company!',
  Letter: 'Sealed by paw.',
  Crumbs: 'Crumb trail!',
  Banana: 'A slippery lead.',
  Tracks: 'Fresh tracks!',
  Badge: 'Lost property?',
  Radio: 'Incoming call.',
  Photo: 'Who’s this?',
  Key: 'A spare key?',
  Coffee: 'Still warm…',
  Note: 'A tiny tip.',
  Pencil: 'A pencil trail!',
  Ticket: 'Admit one.',
  Donut: 'One bite short.',
  Print: 'Whose print?',
  Plane: 'Air mail!',
  Bandage: 'Patched up?',
  Lens: 'Zoom in!',
  Dice: 'Lucky break?',
  Leaf: 'A fresh lead.',
  Bolt: 'Loose screw?',
  Stamp: 'Special delivery!',
  Balloon: 'Going up?',
};
export const entrances = Object.keys(hints);
type Entrance = keyof typeof hints;

const punchline: Partial<Record<Entrance, string>> = {
  Letter: 'I sealed it myself. The paw print is legally binding.',
  Crumbs: 'Those crumbs lead straight to… my other pocket.',
  Banana: 'I appeal! Sorry. A peel.',
  Tracks: 'I walked backwards to throw you off.',
  Badge: 'I found this on patrol. Recognize the symbol?',
  Radio: 'Testing, testing. Is this thing on, Detective?',
  Photo: 'My good side. Please file accordingly.',
  Key: 'Wrong key. It opens the snack drawer.',
  Coffee: 'That’s a double shot of probable cause.',
  Note: 'My whole statement fits on a sticky note.',
  Pencil: 'I brought a pencil. Let’s sketch a plan.',
  Ticket: 'One front-row seat to the next operation.',
  Donut: 'The middle was missing when I got here.',
  Print: 'The lab says it’s jam. Raspberry.',
  Plane: 'Flight 007, cleared for landing on your desk.',
  Bandage: 'Paper cut. The paperwork fought back.',
  Lens: 'You found me. In remarkable detail.',
  Dice: 'No rolling for progress. I checked.',
  Leaf: 'I turned over a new leaf. This one.',
  Bolt: 'Found it under the squad car. Should we be worried?',
  Stamp: 'First class, straight from the mailroom.',
  Balloon: 'Permission to float an idea?',
};

const callbacks: Record<string, string> = {
  challenge: 'I brought proof this time. Please don’t turn it over.',
  share: 'You shared the last doughnut. I remember my allies.',
  coffee: 'Same order as last time, Detective?',
  trail: 'You followed my trail last time. I’ve switched shoes.',
  deploy: 'Back from the planning desk. Ready for another brief?',
  clarify: 'You wanted a second look. I saved you a seat.',
  pass: 'I got the extension. I double-spaced the deadline.',
};
type Scene =
  | 'arrival'
  | 'trail'
  | 'found'
  | 'challenge'
  | 'share'
  | 'coffee'
  | 'pass'
  | 'quiet'
  | 'evidence'
  | 'alternate';
const actionIcons: Record<string, ComponentProps<typeof Icon>['name']> = {
  'Ask for proof': 'search',
  'Give more time': 'history',
  'Ask Bean': 'ask',
  'Investigate with Bean': 'search',
  'Inspect evidence': 'search',
  'Hide evidence': 'watch',
  'Plan a mission': 'target',
  'Explain to Bean': 'ask',
  Unrelated: 'close',
  'Review mission': 'target',
  'Another idea': 'idea',
  'No timer': 'play',
  '2-minute sprint': 'history',
  'Take a bow': 'academy',
  'Looks right': 'check',
  'Plan practice': 'academy',
  'Plan one step': 'target',
  'Follow trail': 'search',
  'Peek behind Bean': 'watch',
  'Ask Bean to simplify': 'ask',
};

export function useVisitors() {
  const {
    encounters: { book, signal, consume, activity },
    previewEntrance,
    shift,
    setPreviewEntrance,
    onDuty,
    data,
    preferences,
    chatOwner,
    featured,
    panel,
    reply,
    draft,
    mood,
    references,
    pending,
    failure,
    uncertain,
    missions,
    editor,
    thread,
    cue,
    editPlan,
    setDraft,
    setIntent,
    setReferences,
    choosingStyle,
    busy,
    reviews,
  } = useSession();
  const [scene, step] = useState<Scene>();
  const [focused, focus] = useState(false);
  useFocusEffect(
    useCallback(() => {
      focus(true);
      signal('return');
      const subscription = AppState.addEventListener('change', (state) =>
        focus(state === 'active'),
      );
      return () => {
        subscription.remove();
        focus(false);
        step(undefined);
      };
    }, [signal]),
  );
  const available =
    !!book &&
    focused &&
    preferences.viewMode === 'Detective' && preferences.visitors &&
    !featured &&
    !panel &&
    !choosingStyle &&
    !reply?.flagged &&
    !editor &&
    !pending &&
    !draft &&
    !references.length &&
    !failure &&
    !uncertain &&
    !busy &&
    (mood === undefined || mood > 1) &&
    !thread.some((t) => sensitive(t.note)) &&
    !onDuty.some((m) => m.kind === 'jail' && m.stage === 'Jailbreak');
  // A quiet desk gets one surprise per stretch of foreground use. No polling or automatic opening.
  const [waited, wait] = useState(false);
  useEffect(() => {
    if (!available || waited || activity.points >= 3 || previewEntrance) return;
    const timer = setTimeout(() => {
      wait(true);
      signal('idle');
    }, 90000);
    return () => clearTimeout(timer);
  }, [available, activity.points, waited, signal, previewEntrance]);
  const preview = entrances.find((x) => x === previewEntrance) as Entrance | undefined;
  if (scene && !available) step(undefined);
  if (!book || !available || (!preview && activity.points < 3)) return;
  const roster = onDuty.filter((m) => !sensitive(m.habit + ' ' + m.name));
  if (!roster.length) return;
  const { history, count } = book;
  const recent = history.slice(0, 3);
  // Locally disputed evidence must not reappear as a fresh connection.
  const reports = (data?.reports ?? []).filter(
    (r) =>
      r.counted &&
      !r.flagged &&
      !r.visitor &&
      !sensitive(r.text) &&
      !Object.entries(reviews).some(
        ([key, v]) => key.includes(r.id) && ['Corrected', 'Dismissed', 'Unsure'].includes(v.status),
      ),
  );
  const pair = roster.length > 1 ? sharedClues(roster, reports, book.declined, reply) : undefined;
  const reason = preview ? 'return' : activity.reason;
  const link =
    pair &&
    (preview === 'Letter' ||
      (!preview &&
        !recent.some((h) => h.prop === 'Letter') &&
        !['win', 'retry', 'taps', 'practice', 'arrival'].includes(reason)))
      ? pair
      : undefined;
  const fresh = roster.filter((m) => m.id !== history[0]?.id);
  const candidates = fresh.length ? fresh : roster;
  const note = reason === 'chat' ? thread.at(-1)?.note.toLowerCase() : '';
  const guest =
    link?.people[0] ??
    roster.find((m) => m.id === activity.member) ??
    roster.find((m) => note && m.habit.length > 3 && note.includes(m.habit.toLowerCase())) ??
    candidates.find((m) => !recent.some((h) => h.id === m.id)) ??
    candidates[count % candidates.length];
  const recruit = guest.kind === 'academy';
  const friend = roster.find((m) => m.kind !== guest.kind);
  const record = reports.find((r) => guest.leadId && r.evidenceLeads?.includes(guest.leadId));
  const last = missions.find((m) => m.memberId === guest.id && m.result);
  const strategy = last?.result === 'worked' && !sensitive(last.title) ? last.title : undefined;
  // Undo and midnight can invalidate a queued demo commendation.
  const practiced =
    reason === 'practice' &&
    guest.kind === 'academy' &&
    (guest.source === 'server' || shift.status(guest) === 'Practiced');
  const win = (reason === 'win' || practiced) && activity.member === guest.id;
  const index = habitIndex(guest.habit);
  const preferred: Entrance[] = [
    'Coffee',
    'Badge',
    'Crumbs',
    'Tracks',
    'Ticket',
    'Key',
    'Note',
    'Radio',
    'Pencil',
    'Plane',
    'Letter',
    'Leaf',
    'Bandage',
    'Radio',
    'Coffee',
  ];
  const choices: Entrance[] = [
    'Peek',
    'Crumbs',
    'Radio',
    'Dice',
    'Photo',
    'Banana',
    'Note',
    'Tracks',
    'Coffee',
    'Plane',
    'Print',
    'Lens',
    'Pencil',
    'Bolt',
    'Donut',
    'Ticket',
    'Leaf',
    'Badge',
    'Stamp',
    'Bandage',
  ];
  const previous = history.find((h) => h.id === guest.id);
  const pool: Entrance[] = [
    ...(reason === 'chat' ? (['Radio', 'Dice', 'Tracks'] as const) : []),
    ...(reason === 'retry' ? (['Bandage'] as const) : []),
    ...(reason === 'report' && record ? (['Photo'] as const) : []),
    ...(previous && callbacks[previous.choice] && count % 2 === 0 ? (['Peek'] as const) : []),
    ...(strategy && count % 3 === 1 ? (['Key'] as const) : []),
    ...(count % 4 === 2 && preferred[index] ? [preferred[index]] : []),
    ...choices.slice(count % choices.length),
    ...choices.slice(0, count % choices.length),
  ];
  const entrance: Entrance =
    preview ??
    (link
      ? 'Letter'
      : win
        ? 'Balloon'
        : reason === 'taps'
          ? 'Donut'
          : reason === 'arrival'
            ? 'Peek'
            : (pool.find(
                (item) =>
                  !recent.some((h) => h.prop === item) &&
                  (item !== 'Photo' || record) &&
                  (item !== 'Key' || strategy) &&
                  (item !== 'Letter' || link),
              ) ?? 'Peek'));
  const team =
    friend && (entrance === 'Note' || entrance === 'Badge') ? [guest, friend] : undefined;
  const people = link?.people ?? team ?? [guest];
  const trail = ['Crumbs', 'Tracks', 'Print'].includes(entrance);
  const hidden = trail && (scene === 'arrival' || scene === 'trail');
  const reward = entrance === 'Balloon' && (win || !!strategy);
  const color = link
    ? '#ff9ca5'
    : reward
      ? '#ffd076'
      : entrance === 'Radio'
        ? '#8bcfff'
        : palette[guest.kind].accent;
  const playful = preferences.humor !== 'Off';
  // Keep facts, choices and mission text independent of the character's delivery.
  const say = (plain: string, balanced: string, high: string) =>
    !playful ? plain : preferences.humor === 'High' ? high : balanced;
  const lastChoice =
    previous?.choice === 'challenge' && /daydream/i.test(guest.habit)
      ? 'Good news. Mission Control sent a note. Bad news. It’s in my handwriting.'
      : previous && callbacks[previous.choice];
  const objective = recruit ? training(guest.habit) : firstMove(guest.habit);
  function close(choice = 'later', reject = false) {
    step(undefined);
    setPreviewEntrance(undefined);
    if (!preview) consume(guest.id, entrance, choice, reject ? link?.key : undefined);
  }
  function replay() {
    if (!last || !strategy) return;
    close('deploy');
    editPlan({ ...replayPlan(last, roster), recovery: undefined });
  }
  function plan(goal = objective, timed = false, cast = people) {
    close('deploy');
    const draft = planFor(goal, cast.map(memberRef));
    if (timed) draft.minutes = 2;
    if ((team || link) && cast.length === 2)
      draft.steps = cast.map((m) =>
        m.kind === 'academy' ? training(m.habit) : firstMove(m.habit),
      );
    editPlan(draft);
  }
  function investigate(message: string, original?: Report) {
    close('clarify');
    setIntent('Investigate');
    setReferences([
      ...people.map(memberRef),
      ...(original
        ? [
            {
              kind: 'report' as const,
              id: original.id,
              title: reportLabel(original),
              preview: original.text,
            },
          ]
        : []),
    ]);
    setDraft(message);
  }
  const ask = () => investigate('Help me identify one cue for ' + guest.habit + '. ');
  const actions: { text: string; run: () => void }[] = [];
  function action(text: string, run: () => void) {
    actions.push({ text, run });
  }
  function beat(to: Scene) {
    cue(to === 'found' ? 'clue' : 'bean');
    step(to);
  }
  let title = guest.name;
  let line = playful ? (punchline[entrance] ?? suspectReply(guest)) : guest.habit;
  let detail = guest.habit;
  let done = 'Later';
  let decision = 'later';
  let evidence: Report[] = [];
  if (link) {
    title = 'POSSIBLE CONNECTION';
    line = people.map((m) => m.habit).join('  +  ');
    detail =
      link.days.size === 1
        ? 'You mentioned both in one report. Do they feel connected?'
        : 'Both came up on ' + link.days.size + ' different days. Do you see a link?';
    if (scene === 'evidence') {
      evidence = [...link.days.values()].slice(0, 2);
      action('Hide evidence', () => step('arrival'));
    } else action('Inspect evidence', () => beat('evidence'));
    action('Plan a mission', () => plan());
    action('Explain to Bean', () =>
      investigate('I want to clarify the possible link between these habits. '),
    );
    action('Unrelated', () => close('unrelated', true));
  } else if (hidden) {
    title = scene === 'arrival' ? 'FOLLOW THE CLUES' : 'ONE LAST CLUE';
    line =
      scene === 'arrival'
        ? entrance === 'Crumbs'
          ? 'A trail across the desk…'
          : entrance === 'Tracks'
            ? 'Tiny prints on the floor.'
            : 'A smudge on the case file.'
        : recruit
          ? 'It leads toward the Academy.'
          : 'It leads toward Jail.';
    detail = say(
      'Find the visitor at HQ.',
      'Who’s hiding behind Bean?',
      'Who leaves a trail in a police station?',
    );
    action(scene === 'arrival' ? 'Follow trail' : 'Peek behind Bean', () =>
      beat(scene === 'arrival' ? 'trail' : 'found'),
    );
  } else if (trail) {
    title = guest.name;
    line = say(
      'You found me.',
      'You found me! Was it the ' +
        (entrance === 'Crumbs' ? 'crumbs' : entrance === 'Print' ? 'fingerprint' : 'tracks') +
        '?',
      punchline[entrance] ?? 'Caught me!',
    );
    detail = guest.habit;
    action('Look for a trigger', ask);
    decision = 'trail';
    done = 'Done';
  } else if (scene === 'challenge' || scene === 'pass') {
    line =
      scene === 'challenge'
        ? say('I don’t have a witness.', proof(guest.habit), proof(guest.habit, true))
        : say(
            'Thanks for the extra time.',
            /daydream/i.test(guest.habit)
              ? 'Great. The next flight leaves in five minutes.'
              : 'An extra day? I’ll start tomorrow.',
            'Excellent. I’ll explain everything tomorrow. Probably.',
          );
    detail = 'Just for fun · Your case file stays the same.';
    decision = scene;
    done = 'Done';
    if (scene === 'challenge') action('Investigate with Bean', ask);
  } else if (scene === 'share' || scene === 'coffee' || scene === 'quiet') {
    line =
      scene === 'share'
        ? say(
            'Thanks for sharing.',
            'Half for you, half for me.',
            'Half for you, half for me. Dispatch gets the hole.',
          )
        : scene === 'coffee'
          ? say(
              'Your coffee is ready.',
              'Two cups. One quiet stakeout.',
              'Two coffees. One stakeout. Zero chance of a nap.',
            )
          : say(
              'Take a moment for yourself.',
              'The radio can wait.',
              'I’ve told the radio to use its indoor voice.',
            );
    detail = 'Officer Bean · Off duty';
    decision = scene;
    done = 'Back to work';
  } else if (entrance === 'Donut' || entrance === 'Coffee' || (entrance === 'Balloon' && !reward)) {
    title = 'OFFICER BEAN · BREAK ROOM';
    line =
      reason === 'taps'
        ? say(
            'Time for a break?',
            'That’s quite a few taps. Doughnut break?',
            'Eight fingerprints on my badge. You’re under a-rest. Doughnut?',
          )
        : say(
            'Would you like a quick break?',
            entrance === 'Coffee' ? 'Coffee break, Detective?' : 'Want to split a doughnut?',
            entrance === 'Coffee'
              ? 'The coffee is strong. My case for a break is stronger.'
              : 'Someone left a doughnut in evidence. We should investigate.',
          );
    detail = 'A quick break with ' + guest.name;
    action(entrance === 'Coffee' ? 'Pour two cups' : 'Split a doughnut', () =>
      beat(entrance === 'Coffee' ? 'coffee' : 'share'),
    );
    action('Take a breather', () => beat('quiet'));
  } else if (reward) {
    title = 'COMMENDATION · ' + guest.name;
    line =
      reason === 'practice'
        ? say(
            'Practice recorded.',
            'Practice logged. Nice work, Detective!',
            'Practice logged! Even the filing cabinet is applauding.',
          )
        : say(
            'You marked this strategy as helpful.',
            'That worked. Nice work, Detective!',
            'That worked! I’m putting your name on the good clipboard.',
          );
    detail = strategy ?? guest.habit;
    action(playful ? 'Take a bow' : 'Done', () => {
      cue('badge');
      close('celebrate');
    });
    if (strategy) action('Use again', replay);
  } else if (entrance === 'Photo' || entrance === 'Lens' || entrance === 'Letter') {
    title = 'CASE REVIEW · ' + guest.name;
    line = record ? 'Does this still sound right?' : 'What should Bean know about this habit?';
    detail = record ? 'Original report · ' + reportLabel(record) : guest.habit;
    if (record) evidence = [record];
    action(record ? 'Clarify with Bean' : 'Add context', () =>
      investigate('I want to clarify something about ' + guest.habit + '. ', record),
    );
    if (record) action('Looks right', () => close('review'));
  } else if (entrance === 'Key' || entrance === 'Bandage') {
    title = strategy ? 'WHAT WORKED LAST TIME' : 'PLAN B · ' + guest.name;
    line = strategy ?? 'What would make the next try easier?';
    detail = strategy ? guest.name : 'Try one step or ask Bean for a simpler plan.';
    if (strategy) action('Reuse strategy', replay);
    action('Ask Bean to simplify', () =>
      investigate(
        'Help me simplify this plan for ' + guest.habit + ': ' + (strategy ?? objective) + '. ',
      ),
    );
    if (!strategy) action('Try one step', () => plan());
  } else if (team) {
    const helper = team.find((m) => m.kind === 'academy')!;
    const suspect = team.find((m) => m.kind === 'jail')!;
    title = 'BACKUP · ' + helper.name;
    line = say(
      'Try both habits in one mission?',
      'Try both habits together or practice just one?',
      'Permission to bring backup? I’ve got a badge and a spare snack.',
    );
    detail = suspect.habit + '  +  ' + helper.habit;
    action('Team up', () =>
      plan('Joint patrol · ' + suspect.habit + ' + ' + helper.habit, false, [suspect, helper]),
    );
    action('Train solo', () => plan(training(helper.habit), false, [helper]));
  } else if (['Dice', 'Ticket', 'Bolt'].includes(entrance)) {
    title = 'CHOOSE A PACE · ' + guest.name;
    line = objective;
    detail = say(
      'Choose a timer or go at your own pace.',
      'Your pace or a two-minute sprint?',
      'Take your time or race my two-minute stopwatch?',
    );
    action('No timer', () => plan());
    action('2-minute sprint', () => plan(objective, true));
  } else if (['Radio', 'Plane', 'Stamp'].includes(entrance)) {
    title = 'DISPATCH · ' + guest.name;
    line =
      scene === 'alternate'
        ? 'Write one thing that would make ' + guest.habit + ' easier to manage'
        : objective;
    detail = say(
      '2 minutes · Review before starting',
      '2-minute mission · Ready when you are.',
      '2 minutes. I’ve cleared the airwaves.',
    );
    action('Review mission', () => plan(line, true));
    action(scene === 'alternate' ? 'Original' : 'Another idea', () =>
      beat(scene === 'alternate' ? 'arrival' : 'alternate'),
    );
  } else if (!recruit && ['Peek', 'Banana'].includes(entrance) && playful) {
    line =
      lastChoice ??
      say(
        'Can I explain?',
        suspectReply(guest),
        entrance === 'Banana'
          ? 'I demand an appeal. Actually, that’s my banana peel.'
          : suspectReply(guest),
      );
    detail = guest.habit + ' · Question the excuse or let it go? No report is filed.';
    action('Ask for proof', () => beat('challenge'));
    action('Give more time', () => beat('pass'));
  } else {
    line =
      playful && lastChoice
        ? lastChoice
        : recruit
          ? say(
              'Would you like to practice?',
              'Want to plan a practice session, Detective?',
              'Reporting for duty. I even polished my shoelaces.',
            )
          : 'What would you like to try?';
    detail = objective;
    action(recruit ? 'Plan practice' : 'Plan one step', () => plan());
    action('Ask Bean', ask);
  }

  if (
    playful &&
    scene === 'arrival' &&
    lastChoice &&
    !hidden &&
    !link &&
    !reward &&
    !team &&
    ['Radio', 'Dice', 'Key', 'Ticket', 'Plane'].includes(entrance)
  ) {
    // A callback only changes the greeting. It never becomes a report or mission objective.
    if (detail === guest.name || preferences.humor === 'High') detail = lastChoice;
  }
  const reaction = reward
    ? 'stars'
    : scene === 'challenge'
      ? 'startled'
      : scene === 'share' || scene === 'found'
        ? 'laugh'
        : hidden
          ? 'startled'
          : scene === 'quiet'
            ? 'sleepy'
            : scene === 'coffee' || scene === 'pass'
              ? 'wink'
              : undefined;
  const open = !!scene;
  const breakRoom =
    entrance === 'Coffee' || entrance === 'Donut' || (entrance === 'Balloon' && !reward);
  const choiceColors = [
    color,
    breakRoom ? '#ffb7cd' : recruit || entrance === 'Radio' ? '#ffda8a' : '#91dafa',
    '#97edd6',
    '#f4b7cc',
  ];
  const prop = entrance === 'Coffee' ? 'Coffee' : 'Donut';
  return {
    guest,
    open,
    link,
    people,
    hidden,
    accent: color,
    backdrop: breakRoom ? '#302238' : link ? '#242043' : recruit ? '#112f35' : '#252039',
    entrance,
    reaction: reaction as ComponentProps<typeof Officer>['reaction'],
    trail: scene === 'trail',
    hint: !playful
      ? 'A visitor.'
      : link
        ? 'Two files!'
        : win
          ? 'A salute!'
          : reason === 'away' && count
            ? 'Welcome back!'
            : hints[entrance],
    spot: entrances.indexOf(entrance) % 4,
    callback: !!lastChoice,
    enter: () => {
      if (!previewEntrance) rememberVisitor(chatOwner, guest.portrait);
      step('arrival');
      cue(
        link || trail
          ? 'clue'
          : reward
            ? 'worked'
            : entrance === 'Radio'
              ? 'radio'
              : entrance === 'Letter' || entrance === 'Photo'
                ? 'file'
                : recruit
                  ? 'watch'
                  : 'bean',
      );
    },
    body: (
      <View style={{ alignSelf: 'center', width: '100%', maxWidth: 470, gap: 9 }}>
        <View
          style={{
            backgroundColor: breakRoom
              ? '#483043'
              : link
                ? '#383360'
                : recruit
                  ? '#1b4547'
                  : '#38304e',
            borderRadius: 21,
            padding: 15,
            borderWidth: 1,
            borderColor: color + '80',
            borderBottomWidth: 3,
            gap: 7,
            alignItems: 'center',
          }}
        >
          <View style={[row, { justifyContent: 'center', gap: 6 }]}>
            {breakRoom ? (
              <View
                style={{ width: 32, height: 29, alignItems: 'center', justifyContent: 'center' }}
              >
                <View style={{ transform: [{ scale: 0.65 }] }}>
                  <Prop visit={{ guest, entrance: prop, accent: color }} />
                </View>
              </View>
            ) : (
              <Icon name={link ? 'search' : reward ? 'academy' : 'ask'} size={17} color={color} />
            )}
            <Label
              weight="heavy"
              size={13}
              color={color}
              style={{ letterSpacing: 0.7, textAlign: 'center', flexShrink: 1 }}
            >
              {title}
            </Label>
          </View>
          <Label
            accessibilityLiveRegion="polite"
            weight="heavy"
            size={19}
            style={{ textAlign: 'center', lineHeight: 25 }}
          >
            {line}
          </Label>
          {detail !== line && (
            <Label size={14} color={colors.muted} style={{ textAlign: 'center' }}>
              {detail}
            </Label>
          )}
          {evidence.map((r) => (
            <View
              key={r.id}
              style={{
                borderLeftWidth: 3,
                borderLeftColor: color,
                paddingHorizontal: 12,
                alignSelf: 'stretch',
              }}
            >
              <Label size={14}>
                {link ? recordDay(r.day).toLocaleDateString() + ' · ' : ''}“{r.text}”
              </Label>
            </View>
          ))}
        </View>
        <View style={[row, { flexWrap: 'wrap', gap: 8, alignItems: 'stretch' }]}>
          {actions.map(({ text, run }, i) => (
            <Button
              key={text}
              onPress={run}
              style={[
                row,
                {
                  flexGrow: 1,
                  flexBasis: 138,
                  minHeight: 48,
                  justifyContent: 'center',
                  paddingHorizontal: 9,
                  paddingVertical: 8,
                  gap: 6,
                  borderRadius: 15,
                  backgroundColor: choiceColors[i % choiceColors.length],
                  borderBottomWidth: 4,
                  borderBottomColor: '#0c172b55',
                },
              ]}
            >
              <Icon
                name={
                  actionIcons[text] ?? (breakRoom ? (i ? 'heart' : 'mood') : i ? 'right' : 'send')
                }
                size={17}
                color={colors.ink}
              />
              <Label
                style={{ textAlign: 'center', flexShrink: 1 }}
                size={15}
                color={colors.ink}
                weight="heavy"
              >
                {text}
              </Label>
            </Button>
          ))}
        </View>
        <Button
          style={[
            row,
            {
              gap: 6,
              justifyContent: 'center',
              alignSelf: actions.length ? 'center' : 'stretch',
              paddingHorizontal: 18,
              borderRadius: 15,
              backgroundColor: actions.length ? 'transparent' : color,
            },
          ]}
          onPress={() => close(decision)}
        >
          <Icon
            name={done === 'Later' ? 'history' : done === 'Done' ? 'check' : 'hq'}
            size={17}
            color={actions.length ? colors.muted : colors.ink}
          />
          <Label color={actions.length ? colors.muted : colors.ink} weight="heavy" size={15}>
            {done === 'Later' ? 'Maybe later' : done}
          </Label>
        </Button>
      </View>
    ),
  };
}

export type Visit = NonNullable<ReturnType<typeof useVisitors>>;
// Use the transparent character drawings on stage. Keep custom portraits for detectives
// who selected an alternate face. The case file retains its custody-specific artwork.
function Actor({ member, size }: { member: Member; size: number }) {
  const { connected } = useSession();
  const face = useMemberPortrait(member, connected) ?? member.portrait;
  return <Portrait face={face} size={size} />;
}
export function Visitor({ visit, size, motion }: { visit: Visit; size: number; motion: boolean }) {
  const { guest, accent, enter, open, link } = visit;
  const left = guest.kind === 'jail';
  const screen = useWindowDimensions();
  const [slide] = useState(() => new Animated.Value(motion ? 0 : 1));
  useEffect(() => {
    if (!motion) {
      slide.setValue(1);
      return;
    }
    slide.setValue(0);
    const step = Animated.spring(slide, {
      toValue: 1,
      delay: open ? 0 : 340,
      friction: 8,
      tension: 58,
      useNativeDriver: Platform.OS !== 'web',
    });
    step.start();
    return () => step.stop();
  }, [slide, motion, open, visit.hidden, visit.trail]);
  const width = Math.round(
    open ? Math.min(125, size * 0.9) : Math.max(50, Math.min(size * 0.255, 84)),
  );
  const cast = open ? visit.people : [guest];
  if (open && visit.hidden)
    return (
      <Animated.View
        style={[
          center,
          {
            width: size,
            height: size,
            opacity: slide,
            transform: [
              { translateX: visit.trail ? (left ? -16 : 16) : 0 },
              { scale: visit.trail ? 1.35 : 1 },
            ],
          },
        ]}
      >
        <Prop visit={visit} />
        <View style={[row, { gap: 6 }]}>
          {[0, 1, 2].map((i) => (
            <View
              key={i}
              style={{
                width: 6,
                height: 6,
                borderRadius: 4,
                backgroundColor: i <= (visit.trail ? 1 : 0) ? accent : '#40526b',
              }}
            />
          ))}
        </View>
      </Animated.View>
    );
  const portraits = (
    <Animated.View
      style={[
        row,
        {
          gap: 0,
          opacity: slide,
          transform: [
            {
              translateX: slide.interpolate({
                inputRange: [0, 1],
                outputRange: [open ? (left ? -65 : 65) : left ? 32 : -32, 0],
              }),
            },
            { rotate: open ? '0deg' : left ? '-12deg' : '12deg' },
          ],
        },
      ]}
    >
      {cast.map((m, i) => (
        <View key={m.id} style={[row, { gap: 0 }]}>
          {i > 0 && <View style={{ width: 16, height: 3, backgroundColor: accent }} />}
          <Actor member={m} size={width + 6} />
        </View>
      ))}
      {!open && (
        <View
          style={[
            center,
            {
              position: 'absolute',
              top: -6,
              [left ? 'left' : 'right']: -3,
              width: 24,
              height: 24,
              backgroundColor: accent,
              borderRadius: 13,
            },
          ]}
        >
          <Label weight="heavy" color={colors.ink}>
            {link ? '!' : '?'}
          </Label>
        </View>
      )}
    </Animated.View>
  );
  if (open)
    return (
      <View style={[center, { transform: [{ rotate: left ? '-4deg' : '4deg' }] }]}>
        {portraits}
      </View>
    );
  // The image peeks out behind Bean. Only the hit area sits in front of his hat.
  const spot = {
    position: 'absolute',
    top: size < 190 ? 2 : size * 0.135,
    [left ? 'left' : 'right']:
      size < 190 ? 0 : -Math.max(0, Math.min(28, (screen.width - size) / 2 - 14)),
    width: width + 6,
    height: width + 6,
  } as const;
  return (
    <>
      <View pointerEvents="none" style={[spot, { opacity: 0.84 }]}>
        {portraits}
      </View>
      <Button
        silent
        accessibilityLabel={'Meet ' + guest.name}
        onPress={enter}
        style={[spot, { zIndex: 2 }]}
      />
    </>
  );
}
