import { habits, habitIndex } from '../characters/habits';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Animated, Platform, View, useWindowDimensions } from 'react-native';
import { Button, Label, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { planFor } from '@/services/attempt';
import { sensitive } from '@/services/guidance';
import { recordDay, type Member, type Report } from '@/services/precinct';
import { useSession } from '../session';
import { CasePortrait } from '../characters/identity';
import { memberRef } from './composer';

// Require two independent days of linked evidence. Never infer a link from a badge or keyword.
export function sharedClues(roster: Member[], reports: Report[]) {
  const pairs = new Map<string, { people: Member[]; days: Map<string, Report> }>();
  for (const r of reports) {
    if (
      !r.counted ||
      !r.day ||
      r.visitor ||
      r.flagged ||
      !r.evidenceLeads?.length ||
      sensitive(r.text)
    )
      continue;
    const cast = roster.filter((m) => m.leadId && r.evidenceLeads?.includes(m.leadId));
    for (const [i, first] of cast.entries()) {
      for (const second of cast.slice(i + 1)) {
        if (first.kind === 'academy' && second.kind === 'academy') continue;
        const key = [first.id, second.id].sort().join('|');
        const pair = pairs.get(key) ?? {
          people: first.kind === 'jail' ? [first, second] : [second, first],
          days: new Map<string, Report>(),
        };
        pair.days.set(r.day, r);
        pairs.set(key, pair);
      }
    }
  }
  return [...pairs.values()]
    .filter((p) => p.days.size >= 2)
    .sort((a, b) => b.days.size - a.days.size)[0];
}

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

function alibi(m: Member) {
  if (m.kind === 'academy') return 'Ready for a little fieldwork. Can I take the next shift?';
  if (/snooz|sleep/i.test(m.habit)) return 'Five more minutes, Officer. My alibi is still asleep.';
  if (/scroll|phone/i.test(m.habit)) return 'I plead the fifth. And maybe one more swipe.';
  if (/daydream/i.test(m.habit)) return 'I had a flawless alibi. Where were we?';
  if (/procrastin/i.test(m.habit)) return 'My statement is almost ready. Can I file it tomorrow?';
  if (/laundry/i.test(m.habit)) return 'I have a witness. We just need to find the other sock.';
  return 'I brought a lawyer. He’s a very small rubber duck.';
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

export function useVisitors() {
  const {
    previewEntrance,
    setPreviewEntrance,
    onDuty,
    data,
    preferences,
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
  } = useSession();
  const [round, setRound] = useState(0);
  const [next, defer] = useState(0);
  const [open, show] = useState(false);
  const [inspect, read] = useState(false);
  const [rejected, reject] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setRound((n) => n + 1);
      return () => show(false);
    }, []),
  );
  const available =
    preferences.visitors &&
    !featured &&
    !panel &&
    !reply?.flagged &&
    !editor &&
    !pending &&
    !draft &&
    !references.length &&
    !failure &&
    !uncertain &&
    (mood === undefined || mood > 1) &&
    !thread.length &&
    !onDuty.some((m) => m.kind === 'jail' && m.stage === 'Jailbreak');
  const roster = available
    ? onDuty.filter(
        (m) =>
          (m.kind === 'academy' || m.stage !== 'Jailbreak') && !sensitive(m.habit + ' ' + m.name),
      )
    : [];
  const link =
    !rejected && roster.length >= 2 ? sharedClues(roster, data?.reports ?? []) : undefined;
  const turn = Math.max(0, Math.floor((round - 1) / 4));
  const guest = link?.people[0] ?? roster[turn % Math.max(1, roster.length)];
  const preview = entrances.find((x) => x === previewEntrance) as Entrance | undefined;
  const visible =
    !!guest &&
    (!!preview || (round >= next && (open || round % 4 === 1 || (!!link && round === next))));
  // A draft or a higher-priority event takes over immediately, even if it is later cleared.
  if (open && !visible) show(false);
  if (!guest || !visible) return;
  const index = habitIndex(guest.habit);
  const favorite: Partial<Record<number, Entrance>> = {
    0: 'Coffee',
    1: 'Badge',
    2: 'Crumbs',
    3: 'Tracks',
    4: 'Ticket',
    5: 'Key',
    6: 'Note',
    7: 'Radio',
    8: 'Pencil',
    9: 'Plane',
    10: 'Letter',
    11: 'Leaf',
    12: 'Bandage',
    13: 'Radio',
    14: 'Coffee',
  };
  const entrance =
    preview ??
    (link
      ? 'Letter'
      : turn === 0
        ? 'Peek'
        : turn === 1 && index >= 0
          ? (favorite[index] ?? 'Badge')
          : (entrances[(turn * 7) % entrances.length] as Entrance));
  const people = link?.people ?? [guest];
  const recruit = guest.kind === 'academy';
  const last = missions.find((m) => m.memberId === guest.id && m.result);
  const strategy = last?.result === 'worked' && !sensitive(last.title) ? last.title : undefined;
  const accent = link ? '#ff9ca5' : palette[guest.kind].accent;
  function close() {
    show(false);
    read(false);
    setPreviewEntrance(undefined);
    defer(round + 3);
  }
  function review() {
    close();
    const goal = strategy ?? (recruit ? training(guest.habit) : firstMove(guest.habit));
    editPlan(
      planFor(
        goal,
        people.map(memberRef),
        strategy || recruit ? [] : ['Notice the cue for ' + guest.habit, firstMove(guest.habit)],
      ),
    );
  }
  function clarify() {
    close();
    setIntent('Investigate');
    setReferences(people.map(memberRef));
    setDraft(
      link
        ? 'I want to clarify the possible link between these habits. '
        : 'Let’s investigate ' + guest.habit + '. ',
    );
  }
  const line = link
    ? link.people.map((m) => m.habit).join('  +  ')
    : preferences.humor !== 'Off' && punchline[entrance]
      ? punchline[entrance]
      : strategy
        ? 'This worked before. Another round?'
        : preferences.humor === 'Off'
          ? 'Shall we plan a field exercise?'
          : alibi(guest);
  const replyLine = link
    ? 'Filed together on ' + link.days.size + ' days. Connected, or coincidence?'
    : strategy
      ? 'Worked before · “' + strategy + '”'
      : guest.habit;
  const action = { borderRadius: 15, paddingHorizontal: 14, backgroundColor: accent };
  return {
    guest,
    open,
    accent,
    entrance,
    hint: preferences.humor === 'Off' ? 'A visitor.' : link ? 'Two files!' : hints[entrance],
    spot: entrances.indexOf(entrance) % 4,
    callback: !!strategy,
    link,
    enter: () => {
      read(false);
      show(true);
      cue(
        link
          ? 'clue'
          : entrance === 'Radio'
            ? 'radio'
            : entrance === 'Letter' || entrance === 'Photo'
              ? 'file'
              : recruit
                ? 'watch'
                : 'clue',
      );
    },
    body: (
      <View style={{ alignItems: 'center', gap: 5, width: '100%' }}>
        <Label weight="heavy" size={13} color={accent} style={{ letterSpacing: 1 }}>
          {link ? 'CLASSIFIED  /  POSSIBLE LINK' : guest.name}
        </Label>
        <Label weight="heavy" size={18} style={{ textAlign: 'center' }}>
          {line}
        </Label>
        <Label size={14} color={colors.muted} style={{ textAlign: 'center' }}>
          {replyLine}
        </Label>
        {link && (
          <Button onPress={() => read(!inspect)} accessibilityState={{ expanded: inspect }}>
            <Label color={colors.blue} weight="bold">
              {inspect ? 'Hide evidence' : 'Inspect evidence'}
            </Label>
          </Button>
        )}
        {inspect &&
          link &&
          [...link.days.values()].slice(0, 2).map((r) => (
            <Label key={r.id} size={14}>
              {recordDay(r.day).toLocaleDateString()} · “{r.text}”
            </Label>
          ))}
        <View style={[row, { justifyContent: 'center', flexWrap: 'wrap', gap: 6 }]}>
          <Button style={action} onPress={review}>
            <Label color={colors.ink} weight="heavy" size={14}>
              {link ? 'Looks right · Plan' : strategy ? 'Review strategy' : 'Plan mission'}
            </Label>
          </Button>
          <Button onPress={clarify} style={{ paddingHorizontal: 7 }}>
            <Label color={colors.blue} weight="bold" size={14}>
              {link ? 'Clarify' : 'Investigate'}
            </Label>
          </Button>
          <Button
            onPress={() => {
              if (link) reject(true);
              close();
            }}
          >
            <Label color={colors.muted} weight="bold" size={14}>
              {link ? 'Unrelated' : 'Later'}
            </Label>
          </Button>
        </View>
      </View>
    ),
  };
}

export type Visit = NonNullable<ReturnType<typeof useVisitors>>;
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
    const step = Animated.spring(slide, {
      toValue: 1,
      delay: open ? 0 : 340,
      friction: 8,
      tension: 58,
      useNativeDriver: Platform.OS !== 'web',
    });
    step.start();
    return () => step.stop();
  }, [slide, motion, open]);
  const width = Math.round(
    open ? Math.min(125, size * 0.9) : Math.max(50, Math.min(size * 0.255, 84)),
  );
  const cast = open && link ? link.people : [guest];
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
                outputRange: [left ? 32 : -32, 0],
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
          <View
            style={[
              center,
              {
                borderRadius: width,
                borderWidth: 3,
                borderColor: accent,
                overflow: 'hidden',
                backgroundColor: '#1d2c44',
              },
            ]}
          >
            <CasePortrait member={m} size={width} badge={false} />
          </View>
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
  if (open) return portraits;
  // The image peeks out behind Bean. Only the hit area sits in front of his hat.
  const spot = {
    position: 'absolute',
    top: size < 190 ? -13 : size * 0.135,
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
