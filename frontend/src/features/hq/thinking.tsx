import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform } from 'react-native';
import { Label } from '@/components/ui';

const native = Platform.OS !== 'web';

// Fade a new message as a whole, keeping its final line breaks and scroll height.
export function MessageFade({ active, children }: { active: boolean; children: ReactNode }) {
  const [opacity] = useState(() => new Animated.Value(active ? 0.35 : 1));
  useEffect(() => {
    if (!active) {
      opacity.setValue(1);
      return;
    }
    const fade = Animated.timing(opacity, { toValue: 1, duration: 210, useNativeDriver: native });
    fade.start();
    return () => fade.stop();
  }, [active, opacity]);
  return <Animated.View style={{ opacity }}>{children}</Animated.View>;
}

export const dialogue = {
  return: [
    'Welcome back. Want to pick up where we left off?',
    'Ready for another small win? I brought snacks.',
    'Welcome back. I kept your desk warm.',
    'Your shift is ready. The coffee is questionable.',
  ],
  greeting: [
    'What would you like to work on?',
    'One tiny win? I’ll wake the brass band.',
    'What’s our first case today?',
    "What's the situation, Detective?",
    "You bring the story. I'll draw the little arrows.",
    "The desk is clear. Please don't open the drawer.",
  ],
  tap: ['Yes, Detective?', 'Fingerprint received, Detective.', 'One tap and my hat needs adjusting.'],
  repeat: [
    'Dispatch, my hat is under siege.',
    'That’s going in the poke report.',
    'That tickles, Detective.',
    'My hat felt that!',
    'Easy on the badge!',
    'Fingerprint match. Still you.',
  ],
  Mission: ['How much time do you have?', 'One small assignment. Minimal paperwork.'],
  Listen: ['I’m listening.', 'Take your time.'],
  General: ['What’s on your mind?', 'Tell me what happened. We’ll look for a pattern.'],
  Advice: ["Let's find the part that feels hardest.", 'Want a practical idea or a minute to talk?'],
  Investigate: ['What happened just before that?', "Let's check my theory against yours."],
  support: ["I'm listening.", 'We can stop here.', 'Would a smaller step help?'],
  waiting: [
    'Reading your report…',
    'Still working on your reply…',
    'Taking a little longer than usual. Your draft is still here.',
  ],
};

/** Officer Bean sways while an answer is on its way. */
export function Pondering({
  active,
  motion,
  taps,
  children,
}: {
  active: boolean;
  motion: boolean;
  taps: number;
  children: ReactNode;
}) {
  const [sway] = useState(() => new Animated.Value(0));
  const [kick] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!motion || !taps) {
      kick.setValue(0);
      return;
    }
    kick.setValue((taps % 2 ? 1 : -1) * Math.min(1, 0.4 + taps * 0.12));
    const bounce = Animated.spring(kick, {
      toValue: 0,
      friction: 4,
      tension: 180,
      useNativeDriver: native,
    });
    bounce.start();
    return () => bounce.stop();
  }, [kick, motion, taps]);
  useEffect(() => {
    if (!active || !motion) return;
    const step = (toValue: number) =>
      Animated.timing(sway, {
        toValue,
        duration: 1100,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: native,
      });
    const loop = Animated.loop(Animated.sequence([step(1), step(-1), step(0)]));
    loop.start();
    return () => {
      loop.stop();
      // Settle back instead of snapping when the reply lands.
      Animated.timing(sway, { toValue: 0, duration: 200, useNativeDriver: native }).start();
    };
  }, [active, motion, sway]);
  const between = (low: string, high: string) =>
    sway.interpolate({ inputRange: [-1, 1], outputRange: [low, high] });
  return (
    <Animated.View
      style={{
        transform: [
          { rotate: between('-3deg', '3deg') },
          { rotateZ: kick.interpolate({ inputRange: [-1, 1], outputRange: ['-9deg', '9deg'] }) },
          { translateY: kick.interpolate({ inputRange: [-1, 0, 1], outputRange: [-8, 0, -8] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

const notes = {
  General:['Reading your note…','Thinking it through…'],
  Listen:['I’m listening…','Take your time. I’m here.'],
  Advice:['Looking for a first step…','Keeping it practical…'],
  Investigate:['Checking the clues…','Looking for a connection…'],
  Mission:['Planning the operation…','Working out the steps…'],
};
export function ThinkingNotes({ checking=false,mode }: { checking?: boolean;mode?:keyof typeof notes }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const next = setTimeout(() => setTick(1), 5000);
    const slow = setTimeout(() => setTick(2), 18000);
    return () => {
      clearTimeout(next);
      clearTimeout(slow);
    };
  }, []);
  if(mode)return <Label weight="bold" style={{flexShrink:1}} size={16} accessibilityLiveRegion="polite">{tick<2?notes[mode][tick]:dialogue.waiting[2]}</Label>;
  return (
    <Label
      accessibilityLiveRegion="polite"
      weight="heavy"
      size={20}
      style={{ textAlign: 'center', marginTop: 6 }}
    >
      {checking && tick < 2 ? 'Checking history…' : dialogue.waiting[tick]}
    </Label>
  );
}
