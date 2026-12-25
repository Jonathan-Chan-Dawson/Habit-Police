import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Update } from '@/services/precinct';

export const scenes = {
  breakout: {
    image: require('@/assets/images/chase-breakout.webp'),
    alt: 'A raccoon skateboards through a jail wall with a rabbit officer in pursuit.',
    lines: [
      'That wall was under warranty.',
      'Who approved skateboards for yard time?',
      'We kept the case file. And the receipt.',
    ],
  },
  capture: {
    image: require('@/assets/images/chase-capture.webp'),
    alt: 'A rabbit officer tiptoes past a raccoon sleeping on a doughnut pillow.',
    lines: [
      'Shh. We just got him down.',
      'Turns out the hammock was key.',
      'Quietest arrest on record.',
    ],
  },
  academy: {
    image: require('@/assets/images/chase-academy.webp'),
    alt: 'A beaming hedgehog receives a shiny new Academy badge.',
    lines: [
      'Who’s cutting onions at roll call?',
      'The hat will fit by next Tuesday.',
      'That badge comes with snack privileges.',
    ],
  },
  parade: {
    image: require('@/assets/images/chase-parade.webp'),
    alt: 'An officer raises a medal while a sleepy drummer leads the parade.',
    lines: [
      'We said a small celebration.',
      'The drummer is asleep. Still on beat.',
      'Who gave the suspect a trumpet?',
    ],
  },
  escape: {
    image: require('@/assets/images/chase-escape.webp'),
    alt: 'A tabby slips through bent bars under a serving tray.',
    lines: [
      'Room service. Apparently.',
      'We need to stop issuing spoons.',
      'Good news. We know the shortcut.',
    ],
  },
  desk: {
    image: require('@/assets/images/chase-desk.webp'),
    alt: 'A magnifying glass catches a little purple cloud mid-bite.',
    lines: [
      'The crumbs have led us to a cloud.',
      'The cookie has declined to comment.',
      'Enhance. Enhance. Yep, chocolate chip.',
    ],
  },
  night: {
    image: require('@/assets/images/chase-night.webp'),
    alt: 'A sleeping calico broadcasts snores from the night desk.',
    lines: [
      'Dispatch, your mic is still on.',
      'All units, disregard the purring.',
      'Our undercover nap is going well.',
    ],
  },
  donut: {
    image: require('@/assets/images/chase-phone.webp'),
    alt: 'A rabbit officer pursues a raccoon with a giant doughnut.',
    lines: [
      'Suspect is armed and glazed.',
      'That doughnut was evidence.',
      'Relax. I planted a tracking sprinkle.',
    ],
  },
  laundry: {
    image: require('@/assets/images/chase-laundry.webp'),
    alt: 'A raccoon flees the laundromat in a laundry basket with a stolen sock on his head.',
    lines: [
      'One sock missing. The other won’t talk.',
      'Money laundering? Worse. Whites with reds.',
      'Send backup. And fabric softener.',
    ],
  },
  snooze: {
    image: require('@/assets/images/chase-snooze.webp'),
    alt: 'A sloth sleeps through a high-speed chase on a runaway alarm clock.',
    lines: [
      'He’s resisting a rest.',
      'We’ve lost him. He’s in deep sleep.',
      'That’s his ninth final warning.',
    ],
  },
  ufo: {
    image: require('@/assets/images/chase-ufo.webp'),
    alt: 'An alien beams the doughnut aboard a flying saucer.',
    lines: [
      'Dispatch, does our warrant cover space?',
      'They said “take me to your baker.”',
      'Great. Now it’s a federal pastry.',
    ],
  },
};

// Only artwork identifiers survive a restart. Never restore gameplay or personal text here.
const key = (owner: string) => 'habit-police:opening:' + owner;
export function rememberOpening(
  owner: string,
  updates: Update[],
  fallback?: 'desk' | 'parade' | 'academy',
) {
  const escape = updates.find((u) => u.event === 'jailbreak');
  const scene = escape
    ? ['mugshot-cat', 'scroll'].includes(escape.member.portrait)
      ? 'escape'
      : 'breakout'
    : updates.some((u) => u.event === 'contained')
      ? 'capture'
      : updates.some((u) => u.event === 'closed')
        ? 'parade'
        : updates.some((u) => u.event === 'rank_up')
          ? 'academy'
          : fallback;
  if (scene)
    void AsyncStorage.setItem(key(owner), JSON.stringify({ scene, at: Date.now() })).catch(
      () => {},
    );
}

export async function takeOpening(owner: string) {
  try {
    const raw = await AsyncStorage.getItem(key(owner));
    if (!raw) return;
    await AsyncStorage.removeItem(key(owner));
    const { scene, at } = JSON.parse(raw);
    if (Date.now() - at < 86400000 && typeof scene === 'string' && Object.hasOwn(scenes, scene))
      return scene as keyof typeof scenes;
  } catch {
    /* Optional art must never block startup. */
  }
}

export function pickScene(): keyof typeof scenes {
  const hour = new Date().getHours();
  const roll = Math.random() * 12;
  if (roll < 1) return 'ufo';
  if ((hour >= 19 || hour < 6) && roll < 6) return 'night';
  return roll < 5 ? 'laundry' : roll < 9 ? 'snooze' : 'donut';
}
