import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image } from 'expo-image';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Officer } from '@/components/art/officer';
import { colors, typeface } from '@/constants/precinct';
import { useSession } from '@/features/session';
import { currentSeason } from '@/services/preferences';

const reactions = ['startled', 'shades', 'disguise', 'laugh', 'wink'] as const;
const radio = [
  'That doughnut was evidence.',
  'Dispatch, we’ve got a hit and crumb.',
  'I’m going undercover. Act natural.',
  'You can stop tapping. The moustache is real.',
  'Relax. I planted a tracking sprinkle.',
];

export default function LandingScreen() {
  const { width, height } = useWindowDimensions();
  const { motion, preferences, cue, launching, setLaunching, data, error } = useSession();
  const [opacity] = useState(() => new Animated.Value(1));
  const [introDone, finishIntro] = useState(false);
  const [slow, setSlow] = useState(false);
  const [skip, setSkip] = useState(false);
  useEffect(() => {
    // Load HQ concurrently. A stalled network must not trap anyone behind the artwork.
    const intro = setTimeout(() => finishIntro(true), 1350);
    const limit = setTimeout(() => setSlow(true), 4500);
    return () => {
      clearTimeout(intro);
      clearTimeout(limit);
    };
  }, []);
  const ready = skip || slow || !!error || (introDone && !!data);
  useEffect(() => {
    if (!ready) return;
    const fade = Animated.timing(opacity, {
      toValue: 0,
      duration: motion && !skip ? 200 : 0,
      useNativeDriver: Platform.OS !== 'web',
    });
    fade.start(({ finished }) => {
      if (!finished) return;
      if (launching) setLaunching(false);
      else router.replace('/');
    });
    return () => fade.stop();
  }, [ready, motion, skip, opacity, launching, setLaunching]);
  const [taps, setTaps] = useState(0);
  const season = currentSeason(preferences.season);
  const playful = preferences.humor !== 'Off';
  const index = (taps - 1) % reactions.length;
  const portrait = width < height;
  // Keep the chase below the logo on phones and beside it on wide displays.
  const size = Math.round(
    Math.min(height * (portrait ? 0.239 : 0.32), width * (portrait ? 0.56 : 0.27), 310),
  );
  const title = Math.min(
    width * (portrait ? 0.173 : 0.083),
    height * (portrait ? 0.083 : 0.12),
    110,
  );
  const line = !playful
    ? 'Investigate your habits with Officer Bean.'
    : taps
      ? radio[index]
      : season === 'Christmas'
        ? 'Silent night. Very loud getaway.'
        : season === 'Halloween'
          ? 'The doughnut is missing. Again. Spooky.'
          : season === 'New Year'
            ? 'New year. Same raccoon.'
            : season === 'Valentine'
              ? 'He stole my heart. And my lunch.'
              : 'Suspect is armed and glazed.';

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.screen, { opacity }]}
      accessibilityViewIsModal
    >
      <Image
        source={
          portrait
            ? require('@/assets/images/chase-phone.webp')
            : require('@/assets/images/chase-wide.webp')
        }
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
        contentFit="cover"
        accessibilityLabel="A raccoon makes off with a giant doughnut. A rabbit officer gives chase while a sloth naps on the patrol car."
      />
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel="Skip intro"
        onPress={() => setSkip(true)}
      />
      <SafeAreaView style={styles.stage} pointerEvents="box-none">
        <View
          pointerEvents="box-none"
          style={{ alignItems: 'center', paddingTop: height * (portrait ? 0.03 : 0.055) }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tap Officer Bean for a radio update"
            onPress={() => {
              setTaps((n) => n + 1);
              cue('bean');
            }}
            style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.94 : 1 }] })}
          >
            <View nativeID={motion ? 'precinct-bean' : undefined}>
              <Officer
                size={size}
                motion={motion}
                season={season}
                happy
                reaction={taps ? reactions[index] : undefined}
              />
            </View>
          </Pressable>
          <View
            pointerEvents="none"
            style={{ marginTop: -size * 0.12, transform: [{ rotate: '-4deg' }] }}
          >
            {['HABIT', 'POLICE'].map((word, i) => (
              <Text
                key={word}
                nativeID={i ? 'title-police' : 'title-habit'}
                maxFontSizeMultiplier={1}
                style={[
                  styles.title,
                  {
                    fontSize: title,
                    lineHeight: title * 0.86,
                    letterSpacing: -title * 0.045,
                    color: i ? colors.gold : colors.paper,
                  },
                ]}
              >
                {word}
              </Text>
            ))}
          </View>
        </View>
        <View
          pointerEvents="none"
          style={[styles.entry, { paddingBottom: Math.max(14, height * (portrait ? 0.09 : 0.13)) }]}
        >
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.line, { fontSize: height < 680 ? 15 : 17 }]}
          >
            {line}
          </Text>
          {!data && !error && introDone && <Text style={styles.status}>Opening HQ…</Text>}
        </View>
      </SafeAreaView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#071752', overflow: 'hidden' },
  stage: { flex: 1, justifyContent: 'space-between', alignItems: 'center' },
  entry: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    backgroundImage: 'linear-gradient(transparent, #051538cc)',
  },
  line: {
    fontFamily: typeface.bold,
    color: colors.paper,
    textAlign: 'center',
    textShadowColor: '#05102b',
    textShadowRadius: 5,
    textShadowOffset: { width: 0, height: 2 },
  },
  title: {
    fontFamily: typeface.heavy,
    textAlign: 'center',
    textShadowColor: '#081937',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 2,
  },
  status: { fontFamily: typeface.bold, color: colors.muted, fontSize: 14 },
});
