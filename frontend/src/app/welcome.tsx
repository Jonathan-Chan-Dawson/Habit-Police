import { router, useGlobalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Officer } from '@/components/art/officer';
import { colors, typeface } from '@/constants/precinct';
import { useSession } from '@/features/session';
import { currentSeason } from '@/services/preferences';
import { scenes, isScene, nextOpening, type Scene } from '@/features/hq/opening';

const reactions = ['startled', 'shades', 'disguise', 'laugh', 'wink'] as const;
const holidayLines: Record<string, string> = {
  Christmas: 'Silent night. Very loud getaway.',
  Halloween: 'The doughnut is missing. Again. Spooky.',
  'New Year': 'New year. Same raccoon.',
  Valentine: 'He stole my heart. And my lunch.',
};

export default function LandingScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const {
    motion,
    preferences,
    preferencesReady,
    cue,
    chatOwner,
    hqBean,
    launching,
    setLaunching,
    data,
    error,
  } = useSession();
  const { scene } = useGlobalSearchParams();
  const season = currentSeason(preferences.season);
  const requested = isScene(scene) ? scene : undefined;
  const [opening, setOpening] = useState<Scene>();
  const selection = useRef<Promise<Scene> | null>(null);
  useEffect(() => {
    if (!preferencesReady || requested) return;
    // Share one draw across React effect replays. Developer previews never consume a callback.
    selection.current ??= launching
      ? nextOpening(chatOwner, season)
      : Promise.resolve('donut' as const);
    let active = true;
    selection.current.then((value) => {
      if (active) setOpening(value);
    });
    return () => {
      active = false;
    };
  }, [chatOwner, launching, preferencesReady, requested, season]);
  const [variant] = useState(() => Math.floor(Math.random() * 3));
  const [drift] = useState(() => new Animated.Value(0));
  const [flight] = useState(() => new Animated.ValueXY());
  const [zoom] = useState(() => new Animated.Value(1));
  const source = useRef<React.ComponentRef<typeof View>>(null);
  const [opacity] = useState(() => new Animated.Value(1));
  const [introDone, finishIntro] = useState(false);
  const [slow, setSlow] = useState(false);
  const [skip, setSkip] = useState(false);
  useEffect(() => {
    // Load HQ concurrently. A stalled network must not trap anyone behind the artwork.
    const intro = setTimeout(() => finishIntro(true), requested ? 2800 : 1200);
    const limit = setTimeout(() => setSlow(true), 4500);
    return () => {
      clearTimeout(intro);
      clearTimeout(limit);
    };
  }, [requested]);
  useEffect(() => {
    if (!motion) return;
    const rise = Animated.timing(drift, {
      toValue: 1,
      duration: 1650,
      useNativeDriver: Platform.OS !== 'web',
    });
    rise.start();
    return () => rise.stop();
  }, [motion, drift]);
  const ready = skip || slow || !!error || (introDone && !!data);
  useEffect(() => {
    if (!ready) return;
    // Measure the live HQ target so visitors, safe areas and small screens all land correctly.
    let started = false;
    let transition: Animated.CompositeAnimation | undefined;
    const enter = (x = 0, y = 0, scale = 1) => {
      if (started) return;
      started = true;
      const duration = !motion || skip ? 0 : scale === 1 ? 180 : 410;
      const config = { duration, useNativeDriver: Platform.OS !== 'web' };
      transition = Animated.parallel([
        Animated.timing(flight, { ...config, toValue: { x, y } }),
        Animated.timing(zoom, { ...config, toValue: scale }),
        Animated.timing(opacity, { ...config, toValue: 0 }),
      ]);
      transition.start(({ finished }) => {
        if (!finished) return;
        if (launching) setLaunching(false);
        else if (requested && router.canGoBack()) router.back();
        else router.replace('/');
      });
    };
    // Data can arrive just before the tab mounts. Let its responsive layout settle.
    let frame = 0;
    const measure = () => {
      if (started) return;
      if (!hqBean.current) {
        frame = requestAnimationFrame(measure);
        return;
      }
      source.current?.measureInWindow((x, y, w, h) => {
        hqBean.current?.measureInWindow((tx, ty, tw, th) => {
          if (tw && w && th && h) enter(tx - x + (tw - w) / 2, ty - y + (th - h) / 2, tw / w);
        });
      });
    };
    // Cold web bundles can still be mounting HQ. Keep the same direction of travel.
    const fallback = setTimeout(() => enter(0, height * 0.2, 1.25), 360);
    if (!motion || skip || !launching || error) enter();
    else
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(measure);
      });
    return () => {
      started = true;
      cancelAnimationFrame(frame);
      clearTimeout(fallback);
      transition?.stop();
    };
  }, [
    ready,
    motion,
    skip,
    opacity,
    launching,
    setLaunching,
    flight,
    zoom,
    hqBean,
    error,
    height,
    requested,
  ]);
  const [taps, setTaps] = useState(0);
  const playful = preferences.humor !== 'Off';
  const index = (taps - 1) % reactions.length;
  const id = requested ?? opening;
  if (!id || !preferencesReady) return <View style={[StyleSheet.absoluteFill, styles.screen]} />;
  const portrait = width < height || !!requested || id !== 'donut';
  const art = scenes[id];
  const rare = id === 'ufo';
  const alarm = id === 'escape' || id === 'breakout';
  // Keep the chase below the logo on phones and beside it on wide displays.
  // Reserve sky above the action, including space for the notch on native phones.
  const crop = width / height > 0.63 ? 0 : Math.max(0, Math.min(width, height) * 1.9 - height);
  const size = Math.round(
    Math.min(
      portrait
        ? Math.max(60, height * (rare ? 0.169 : 0.223) - insets.top * 0.72 - crop * 0.12)
        : height * 0.32,
      width * (portrait ? 0.56 : 0.27),
      310,
    ),
  );
  const title = Math.min(
    width * (portrait ? 0.173 : 0.083),
    portrait ? Math.max(28, height * (rare ? 0.068 : 0.083) - crop * 0.03) : height * 0.12,
    110,
  );
  const greeting = !taps && id === 'donut' ? holidayLines[season] : undefined;
  const line = playful
    ? (greeting ?? art.lines[(variant + taps) % art.lines.length])
    : 'Investigate your habits with Officer Bean.';

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        styles.screen,

        { opacity: opacity.interpolate({ inputRange: [0, 0.32, 1], outputRange: [0, 1, 1] }) },
      ]}
      accessibilityViewIsModal
    >
      <View
        style={[
          styles.screen,
          portrait && width / height > 0.63 ? { width: height * 0.53, alignSelf: 'center' } : null,
        ]}
      >
        <Image
          source={portrait ? art.image() : require('@/assets/images/openings/everyday/wide.webp')}
          style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
          contentFit="cover"
          accessibilityLabel={art.alt}
        />
        {motion &&
          [0, 1, 2, 3].map((i) => (
            <Animated.View
              key={i}
              aria-hidden
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: i % 2 ? '80%' : '13%',
                top: i < 2 ? '31%' : '21%',
                opacity: drift.interpolate({
                  inputRange: [0, 0.3, 0.7, 1],
                  outputRange: [0, 0.95, 0.8, 0],
                }),
                transform: [
                  {
                    translateY: drift.interpolate({
                      inputRange: [0, 1],
                      outputRange:
                        id === 'winter' || id === 'night' ? [-24, 56 + i * 9] : [16, -36 - i * 9],
                    }),
                  },
                  {
                    translateX: drift.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, i % 2 ? 18 : -18],
                    }),
                  },
                ],
              }}
            >
              {id === 'laundry' ? (
                <View
                  style={{
                    width: 12 + i * 3,
                    height: 12 + i * 3,
                    borderRadius: 12,
                    borderWidth: 1.5,
                    borderColor: '#acf2ff',
                    backgroundColor: '#85bbff40',
                  }}
                />
              ) : (
                <Text
                  accessible={false}
                  style={{
                    color: alarm
                      ? '#ff7868'
                      : rare
                        ? '#8dffef'
                        : id === 'winter' || id === 'night' || id === 'snooze'
                          ? '#d7ebff'
                          : colors.gold,
                    fontSize: 13 + i * 3,
                    fontFamily: typeface.heavy,
                  }}
                >
                  {id === 'winter'
                    ? '❄'
                    : id === 'night'
                      ? '╱'
                      : id === 'snooze' || id === 'capture'
                        ? 'z'
                        : '✦'}
                </Text>
              )}
            </Animated.View>
          ))}
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel="Skip intro"
          onPress={() => setSkip(true)}
        />
        <SafeAreaView style={styles.stage} pointerEvents="box-none">
          <View
            pointerEvents="box-none"
            style={{
              alignItems: 'center',
              paddingTop: height * (rare ? 0.008 : portrait ? 0.025 : 0.055),
            }}
          >
            <Animated.View
              ref={source}
              collapsable={false}
              style={{
                zIndex: ready ? 1 : 0,
                transform: [...flight.getTranslateTransform(), { scale: zoom }],
              }}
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
                    season={id === 'halloween' ? 'Off' : season}
                    happy
                    reaction={
                      !playful
                        ? undefined
                        : taps
                          ? reactions[index]
                          : id === 'halloween' ? 'imp'
                          : id === 'reverse'
                            ? 'disguise'
                            : id === 'academy' || id === 'parade'
                              ? 'wink'
                              : rare || alarm
                                ? 'startled'
                                : undefined
                    }
                  />
                </View>
              </Pressable>
            </Animated.View>
            <Animated.View
              pointerEvents="none"
              style={{ opacity, marginTop: -size * 0.035, transform: [{ rotate: '-4deg' }] }}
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
            </Animated.View>
          </View>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.entry,
              {
                opacity,
                paddingBottom: Math.max(
                  14,
                  height * (portrait ? 0.08 : 0.13) - insets.bottom * 0.6,
                ),
              },
            ]}
          >
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.line, { fontSize: height < 680 ? 15 : 17 }]}
            >
              {line}
            </Text>
            {!data && !error && introDone && <Text style={styles.status}>Opening HQ…</Text>}
          </Animated.View>
        </SafeAreaView>
      </View>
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
    paddingTop: 36,
    backgroundImage: 'linear-gradient(transparent, #051538ae 32%, #051538cc)',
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
