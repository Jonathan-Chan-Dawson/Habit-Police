import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform } from 'react-native';
import { Label } from '@/components/ui';

const native = Platform.OS !== 'web';
export const dialogue = {
  return: [
    'Welcome back. Your chair has been promoted.',
    'The stapler has requested a lawyer.',
    'Welcome back. I kept your desk warm.',
    'I saved your place. The printer ate the bookmark.',
  ],
  greeting: [
    "What's the situation, Detective?",
    "You bring the story. I'll draw the little arrows.",
    "The desk is clear. Please don't open the drawer.",
  ],
  tap: ['Yes, Detective?', 'Fingerprint received, Detective.', 'Still here. Hat slightly lower.'],
  repeat: [
    'Another print for the same tiny file.',
    "I'm going to need a tiny windshield wiper.",
    'The forehead has declined further comment.',
    'Fingerprint match. Still you.',
  ],
  Mission: ['How much time can we commandeer?', 'One small assignment. Minimal paperwork.'],
  Listen: ['I’m listening.', 'Take your time.'],
  Backup: ['One small step?', 'We can start small.'],
  Advice: ["Let's find the part that feels hardest.", 'Want a practical idea or a minute to talk?'],
  Investigate: ['What happened just before that?', "Let's check my theory against yours."],
  voice: [
    'The telephone is still in training.',
    'Dispatch is untangling the cord.',
    'The switchboard is on a donut break.',
  ],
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
  children,
}: {
  active: boolean;
  motion: boolean;
  children: ReactNode;
}) {
  const [sway] = useState(() => new Animated.Value(0));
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
    <Animated.View style={{ transform: [{ rotate: between('-3deg', '3deg') }] }}>
      {children}
    </Animated.View>
  );
}

export function ThinkingNotes({ checking }: { checking: boolean }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const next = setTimeout(() => setTick(1), 5000);
    const slow = setTimeout(() => setTick(2), 18000);
    return () => {
      clearTimeout(next);
      clearTimeout(slow);
    };
  }, []);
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
