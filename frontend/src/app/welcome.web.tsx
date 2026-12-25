import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Officer } from '@/components/art/officer';
import { Icon } from '@/components/art/symbols';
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
  const { motion, preferences, cue } = useSession();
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
    <View style={styles.screen}>
      <Image
        source={
          portrait
            ? require('@/assets/images/chase-phone.webp')
            : require('@/assets/images/chase-wide.webp')
        }
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
        resizeMode="cover"
        accessibilityLabel="A raccoon makes off with a giant doughnut. A rabbit officer gives chase while a sloth naps on the patrol car."
      />
      <SafeAreaView style={styles.stage}>
        <View style={{ alignItems: 'center', paddingTop: height * (portrait ? 0.03 : 0.055) }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tap Officer Bean for a radio update"
            onPress={() => {
              setTaps((n) => n + 1);
              cue('bean');
            }}
            style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.94 : 1 }] })}
          >
            <div className={motion ? 'precinct-bean' : undefined}>
              <Officer
                size={size}
                motion={motion}
                season={season}
                happy
                reaction={taps ? reactions[index] : undefined}
              />
            </div>
          </Pressable>
          <h1
            className="precinct-title"
            style={{ fontFamily: typeface.heavy, fontSize: title, marginTop: -size * 0.12 }}
          >
            HABIT
            <br />
            <span>POLICE</span>
          </h1>
        </View>
        <View
          style={[
            styles.entry,
            { paddingBottom: Math.max(14, height * (portrait ? 0.045 : 0.07)) },
          ]}
        >
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.line, { fontSize: height < 680 ? 15 : 17 }]}
          >
            {line}
          </Text>
          <Pressable
            onPress={() => router.replace('/')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          >
            <Text style={styles.label}>Enter HQ</Text>
            <Icon name="right" size={23} color={colors.ink} />
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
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
  button: {
    width: '78%',
    maxWidth: 296,
    minHeight: 60,
    borderRadius: 21,
    backgroundColor: colors.gold,
    backgroundImage: 'linear-gradient(#ffe483, #ffb62e)',
    borderColor: '#ffe9a2',
    borderWidth: 2,
    boxShadow: '0px 5px 0px #b9580b, 0px 7px 0px 3px #081633',
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { transform: [{ translateY: 4 }], boxShadow: '0px 2px 0px #081633' },
  label: { fontFamily: typeface.heavy, fontSize: 23, color: colors.ink },
});
