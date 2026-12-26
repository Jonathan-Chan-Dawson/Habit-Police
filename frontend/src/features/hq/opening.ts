import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Portrait, Update } from '@/services/precinct';

export const scenes = {
  dawn: {
    image: () => require('@/assets/images/openings/academy/dawn.webp'),
    alt: 'A hedgehog hauls a giant coffee on a sunrise training run.',
    lines: [
      'One lap. Two shots of espresso.',
      'He thought we said coffee run.',
      'Nobody tell him it’s decaf.',
    ],
  },
  halloween: {
    image: () => require('@/assets/images/openings/atmosphere/halloween.webp'),
    alt: 'A horned raccoon rides a doughnut past jack-o’-lanterns with a rabbit officer in pursuit.',
    lines: [
      'He stole my badge. I stole his horns.',
      'The getaway vehicle is glazed.',
      'That’s the third Count Snackula tonight.',
    ],
  },
  winter: {
    image: () => require('@/assets/images/openings/atmosphere/winter.webp'),
    alt: 'A snowy pursuit through the precinct at Christmas.',
    lines: [
      'Dispatch, we’ve got a sleigh situation.',
      'The getaway driver left sleigh tracks.',
      'Silent night lasted eleven seconds.',
    ],
  },
  reverse: {
    image: () => require('@/assets/images/openings/rare/reverse.webp'),
    alt: 'The raccoon has the cuffs. A suspiciously moustached rabbit has the doughnut.',
    lines: [
      'Hang on. Who’s chasing who?',
      'That moustache was in my locker.',
      'Even the sloth woke up for this.',
    ],
  },
  breakout: {
    image: () => require('@/assets/images/openings/cases/breakout.webp'),
    alt: 'A raccoon skateboards through a jail wall with a rabbit officer in pursuit.',
    lines: [
      'That wall was under warranty.',
      'Who approved skateboards for yard time?',
      'We kept the case file. And the receipt.',
    ],
  },
  capture: {
    image: () => require('@/assets/images/openings/cases/capture.webp'),
    alt: 'A rabbit officer tiptoes past a raccoon sleeping on a doughnut pillow.',
    lines: [
      'Shh. We just got him down.',
      'Turns out the hammock was key.',
      'Quietest arrest on record.',
    ],
  },
  academy: {
    image: () => require('@/assets/images/openings/academy/academy.webp'),
    alt: 'A beaming hedgehog receives a shiny new Academy badge.',
    lines: [
      'Who’s cutting onions at roll call?',
      'The hat will fit by next Tuesday.',
      'That badge comes with snack privileges.',
    ],
  },
  parade: {
    image: () => require('@/assets/images/openings/academy/parade.webp'),
    alt: 'An officer raises a medal while a sleepy drummer leads the parade.',
    lines: [
      'We said a small celebration.',
      'The drummer is asleep. Still on beat.',
      'Who gave the suspect a trumpet?',
    ],
  },
  escape: {
    image: () => require('@/assets/images/openings/cases/escape.webp'),
    alt: 'A tabby slips through bent bars under a serving tray.',
    lines: [
      'Room service. Apparently.',
      'We need to stop issuing spoons.',
      'Good news. We know the shortcut.',
    ],
  },
  desk: {
    image: () => require('@/assets/images/openings/cases/desk.webp'),
    alt: 'A magnifying glass catches a little purple cloud mid-bite.',
    lines: [
      'The crumbs have led us to a cloud.',
      'The cookie has declined to comment.',
      'Enhance. Enhance. Yep, chocolate chip.',
    ],
  },
  night: {
    image: () => require('@/assets/images/openings/atmosphere/night.webp'),
    alt: 'A sleeping calico broadcasts snores from the night desk.',
    lines: [
      'Dispatch, your mic is still on.',
      'All units, disregard the purring.',
      'Our undercover nap is going well.',
    ],
  },
  donut: {
    image: () => require('@/assets/images/openings/everyday/donut.webp'),
    alt: 'A rabbit officer pursues a raccoon with a giant doughnut.',
    lines: [
      'Suspect is armed and glazed.',
      'That doughnut was evidence.',
      'Relax. I planted a tracking sprinkle.',
    ],
  },
  laundry: {
    image: () => require('@/assets/images/openings/everyday/laundry.webp'),
    alt: 'A raccoon flees the laundromat in a laundry basket with a stolen sock on his head.',
    lines: [
      'One sock missing. The other won’t talk.',
      'Money laundering? Worse. Whites with reds.',
      'Send backup. And fabric softener.',
    ],
  },
  snooze: {
    image: () => require('@/assets/images/openings/everyday/snooze.webp'),
    alt: 'A sloth sleeps through a high-speed chase on a runaway alarm clock.',
    lines: [
      'He’s resisting a rest.',
      'We’ve lost him. He’s in deep sleep.',
      'That’s his ninth final warning.',
    ],
  },
  ufo: {
    image: () => require('@/assets/images/openings/rare/ufo.webp'),
    alt: 'An alien beams the doughnut aboard a flying saucer.',
    lines: [
      'Dispatch, does our warrant cover space?',
      'They said “take me to your baker.”',
      'Great. Now it’s a federal pastry.',
    ],
  },
};

export type Scene = keyof typeof scenes;
export const collection = {
  'Everyday adventures': ['donut', 'laundry', 'snooze'],
  'Case files': ['desk', 'breakout', 'escape', 'capture'],
  'Academy & victories': ['dawn', 'academy', 'parade'],
  'After hours': ['night', 'winter', 'halloween'],
  'Rare sightings': ['ufo', 'reverse'],
} as const;
export function isScene(value: unknown): value is Scene {
  return typeof value === 'string' && Object.hasOwn(scenes, value);
}

// Keep only the illustration and its importance. No names, habit text or case IDs.
const key = (owner: string) => 'habit-police:opening:' + owner;
type Callback = { scene: Scene; priority: number; at: number };
function recent(raw: string | null): Callback | undefined {
  if (!raw) return;
  try {
    const { scene, at, priority = 2 } = JSON.parse(raw);
    const age = Date.now() - at;
    // Older builds also saved these images after routine missions or enlistment.
    if ((scene === 'parade' && priority !== 4) || (scene === 'academy' && priority !== 3)) return;
    if (isScene(scene) && age >= 0 && age < 86400000 && Number.isFinite(priority))
      return { scene, at, priority };
  } catch {
    /* Ignore invalid artwork hints. */
  }
}

// Preserve the latest case transition even when it resolves a higher urgency escape.
let writes = Promise.resolve();
export function rememberOpening(
  owner: string,
  updates: Update[],
  fallback?: 'desk' | 'dawn' | 'night' | 'laundry' | 'snooze',
  reason: 'discovery' | 'mission' | 'visitor' = 'discovery',
) {
  const escape = updates.find((u) => u.event === 'jailbreak');
  const scene = escape
    ? ['mugshot-cat', 'scroll'].includes(escape.member.portrait)
      ? 'escape'
      : 'breakout'
    : updates.some((u) => u.event === 'closed')
      ? 'parade'
      : updates.some((u) => u.event === 'contained')
        ? 'capture'
        : updates.some((u) => u.event === 'rank_up')
          ? 'academy'
          : fallback;
  if (!scene) return;
  const priority = updates.some((u) => u.event !== 'rank_up')
    ? 4
    : updates.length
      ? 3
      : reason === 'visitor'
        ? 0
        : reason === 'mission'
          ? 1
          : 2;
  writes = writes
    .then(async () => {
      const previous = recent(await AsyncStorage.getItem(key(owner)));
      if (previous && previous.priority > priority) return;
      await AsyncStorage.setItem(key(owner), JSON.stringify({ scene, priority, at: Date.now() }));
    })
    .catch(() => {
      /* Gameplay is independent of storage. */
    });
  return writes;
}

export function rememberVisitor(owner: string, portrait: Portrait) {
  const cameos: Partial<Record<Portrait, Parameters<typeof rememberOpening>[2]>> = {
    cloud: 'desk',
    snooze: 'snooze',
    'mugshot-sloth': 'snooze',
    later: 'laundry',
    'mugshot-raccoon': 'laundry',
    riff: 'night',
    'academy-cat': 'night',
    focus: 'dawn',
    strong: 'dawn',
    'academy-rabbit': 'dawn',
  };
  return rememberOpening(owner, [], cameos[portrait], 'visitor');
}

export function pickScene(
  last: Scene | undefined,
  hint: Callback | undefined,
  season: string,
  hour: number,
  roll = Math.random(),
): Scene {
  if (!last) return 'donut';
  const choose = (ids: readonly Scene[]) => {
    const options = ids.filter((id) => id !== last);
    return options[Math.floor(Math.random() * options.length)];
  };
  if (hint && (hint.priority > 0 || roll < 0.45)) {
    if (hint.scene !== last) return hint.scene;
    if (last === 'escape' || last === 'breakout') return last === 'escape' ? 'breakout' : 'escape';
    // A second award must not imply a different achievement.
  }
  if (roll < 0.07 && last !== 'ufo' && last !== 'reverse')
    return choose(collection['Rare sightings']);
  if (season === 'Halloween' && last !== 'halloween' && roll < 0.56) return 'halloween';
  if (season === 'Christmas' && last !== 'winter' && roll < 0.56) return 'winter';
  if (roll < 0.24) {
    if ((hour >= 19 || hour < 5) && last !== 'night') return 'night';
    if (hour >= 5 && hour < 11 && last !== 'dawn') return 'dawn';
  }
  return choose(collection['Everyday adventures']);
}

export async function nextOpening(owner: string, season: string) {
  await writes;
  const history = key(owner) + ':last';
  try {
    const [last, raw] = await Promise.all([
      AsyncStorage.getItem(history),
      AsyncStorage.getItem(key(owner)),
    ]);
    const previous = isScene(last) ? last : undefined;
    const scene = pickScene(previous, recent(raw), season, new Date().getHours());
    await AsyncStorage.setItem(history, scene);
    if (previous && raw) await AsyncStorage.removeItem(key(owner));
    return scene;
  } catch {
    return 'donut' as const;
  }
}
