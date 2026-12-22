import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { Label, center } from '@/components/ui';
import { colors } from '@/constants/precinct';

const native = Platform.OS !== 'web';
const lines = [
  'Reading your report…',
  'Dusting for fingerprints…',
  'Checking the case board…',
  'Comparing notes with the squad…',
  'Looking for a pattern…',
  'Writing it up…',
];
const LINE_MS = 4500;
const SLOW_AFTER = 5; // lines, so about 22 seconds

/** Officer Bean sways while an answer is on its way. */
export function Pondering({ active, motion, children }: { active: boolean; motion: boolean; children: ReactNode }) {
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

function Dot({ index, motion }: { index: number; motion: boolean }) {
  const [pulse] = useState(() => new Animated.Value(motion ? 0.3 : 1));
  useEffect(() => {
    if (!motion) {
      pulse.setValue(1);
      return;
    }
    const to = (toValue: number) =>
      Animated.timing(pulse, { toValue, duration: 380, useNativeDriver: native });
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(index * 180),
        to(1),
        to(0.3),
        Animated.delay((2 - index) * 180),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [index, motion, pulse]);
  return (
    <Animated.View
      style={{ width: 9, height: 9, borderRadius: 9, backgroundColor: colors.gold, opacity: pulse }}
    />
  );
}

/** Mounted only while waiting, so every report starts from the first line. */
export function ThinkingNotes({ motion }: { motion: boolean }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), LINE_MS);
    return () => clearInterval(id);
  }, []);
  return (
    // The heading already announces the wait. Reading every line aloud would be noise.
    <View
      style={[center, { gap: 8, marginTop: 6, minHeight: 58 }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={{ flexDirection: 'row', gap: 7 }}>
        {[0, 1, 2].map((i) => (
          <Dot key={i} index={i} motion={motion} />
        ))}
      </View>
      <Label size={14} color={colors.muted}>
        {tick >= SLOW_AFTER ? 'Still on it. Busy night at the precinct…' : lines[tick]}
      </Label>
    </View>
  );
}
