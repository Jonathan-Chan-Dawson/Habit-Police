import { Image } from 'expo-image';
import { useEffect, useId, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { Season } from '@/services/preferences';

// Metro needs static asset paths. Only resolve the selected scene at render time.
export const themes = {
  Off: ['#b6c9e3', null, 'Night shift at HQ'],
  Automatic: ['#9ecbff', null, 'Local calendar'],
  Christmas: ['#d4f3ff', () => require('@/assets/images/seasons/train.webp'), 'Snowfall at the station'],
  'New Year': ['#ffdb75', () => require('@/assets/images/seasons/midnight.webp'), 'Midnight on the harbor'],
  Valentine: ['#ff98b9', () => require('@/assets/images/seasons/valentine.webp'), 'Love Letter Lane'],
  Halloween: ['#ffad60', () => require('@/assets/images/seasons/halloween.webp'), 'Moonlit manor'],
  Autumn: ['#ff995e', () => require('@/assets/images/seasons/autumn.webp'), 'Maple Creek'],
  Spring: ['#ffbadc', () => require('@/assets/images/seasons/spring.webp'), 'Cherry blossom bridge'],
  'Lunar New Year': ['#ffce63', () => require('@/assets/images/seasons/lantern.webp'), 'Lantern walk'],
  Diwali: ['#ffc367', () => require('@/assets/images/seasons/diwali.webp'), 'Courtyard of lights'],
  Summer: ['#ffe083', () => require('@/assets/images/seasons/summer.webp'), 'Sunset cove'],
} as const;

const motifs: Partial<Record<Season, string>> = {
  Valentine: 'M6 11Q-3 4 2 1Q4 0 6 3Q9 -1 11 2Q14 5 6 11',
  Spring: 'M1 2Q7 -2 11 10Q0 10 1 2',
  Autumn: 'M1 11Q-1 2 11 1Q10 12 1 11',
  'New Year': 'M1 2L5 0L11 10L7 12Z',
};

type SceneProps = {
  season: Season;
  motion: boolean;
  height: number;
  stage?: { top: number; viewport: number; size: number };
};

export function SeasonScene({ season, motion, height, stage }: SceneProps) {
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [phase] = useState(() => new Animated.Value(0));
  const [accent, artwork] = themes[season];
  const id = 'shade' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const moving = motion && !!artwork;

  useEffect(() => {
    if (!moving) return;
    phase.setValue(0);
    const drift = Animated.loop(Animated.timing(phase, {
      toValue: 1,
      duration: 15000,
      easing: Easing.linear,
      isInteraction: false,
      useNativeDriver: Platform.OS !== 'web',
    }));
    drift.start();
    return () => drift.stop();
  }, [phase, moving]);

  const h = stage ? bounds.height || height : height;
  // Use the space above the tab bar so the lamp stays in frame on short phones.
  const tall = stage && bounds.height > bounds.width * 1.3;
  let scene = artwork?.();
  let opacity = stage ? (tall ? 0.6 : 0.65) : 0.78;
  if (season === 'Off' && (!stage || bounds.width > 0)) {
    scene = tall
      ? require('@/assets/images/seasons/office-mobile.webp')
      : require('@/assets/images/seasons/office.webp');
    opacity = stage ? (tall ? 0.72 : 0.8) : 0.86;
  }
  // Follow the actual caption position as the briefing and keyboard resize HQ.
  const caption = stage
    ? Math.max(0.23, Math.min(0.83, (h - stage.viewport + stage.top + stage.size + 32) / h))
    : 0.8;
  const rising = ['Diwali', 'Lunar New Year', 'Summer', 'Halloween'].includes(season);
  const motif = motifs[season];

  return (
    <View
      pointerEvents="none"
      accessible={false}
      onLayout={stage ? ({ nativeEvent }) => setBounds(nativeEvent.layout) : undefined}
      style={[
        StyleSheet.absoluteFill,
        { overflow: 'hidden', backgroundColor: '#14233f' },
        !stage && { height, borderRadius: 20 },
      ]}
    >
      {scene != null && (
        <Image
          source={scene}
          contentFit="cover"
          contentPosition="center"
          style={[StyleSheet.absoluteFill, { opacity }]}
        />
      )}
      {stage && (
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset={0} stopColor="#09172d" stopOpacity={0.75} />
              <Stop offset={caption - 0.18} stopColor="#09172d" stopOpacity={0.08} />
              <Stop offset={caption} stopColor="#09172d" stopOpacity={0.8} />
              <Stop offset={caption + 0.16} stopColor="#09172d" stopOpacity={0.32} />
              <Stop offset={1} stopColor="#09172d" stopOpacity={0.48} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      )}
      {moving && [4, 88, 16, 73, 9, 95, 25, 81, 31, 67].map((x, i) => {
        const t = Animated.modulo(Animated.add(phase, i / 10), 1);
        const shape = motif && i % 2 === 0;
        const size = shape ? 9 : 3 + (i % 3);
        return (
          <Animated.View
            key={x}
            style={{
              position: 'absolute',
              left: `${x}%`,
              width: size,
              height: size,
              borderRadius: size,
              backgroundColor: shape ? undefined : accent,
              opacity: t.interpolate({ inputRange: [0, 0.25, 0.65, 1], outputRange: [0, 0.7, 0.45, 0] }),
              transform: [
                { translateY: t.interpolate({ inputRange: [0, 1], outputRange: rising ? [h, 0] : [0, h] }) },
                { translateX: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, i % 2 ? 12 : -12, 0] }) },
              ],
            }}
          >
            {shape && (
              <Svg width={size} height={size} viewBox="0 0 12 12">
                <Path d={motif} fill={accent} />
              </Svg>
            )}
          </Animated.View>
        );
      })}
    </View>
  );
}
