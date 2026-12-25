import { useEffect, useId, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { Season } from '@/services/preferences';
import { Star } from './symbols';

// The settings sample and the HQ stage use the same art and motion rules.
export const themes = {
  Off: ['#b6c9e3', '#233852', 'Classic uniform'],
  Automatic: ['#9ecbff', '#233852', 'Local calendar'],
  Christmas: ['#8aebcc', '#276079', 'Silent Night patrol'],
  'New Year': ['#ffdb75', '#513d7b', 'Midnight patrol'],
  Valentine: ['#ff98b9', '#793852', 'Valentine patrol'],
  Halloween: ['#ffad60', '#553778', 'Midnight mysteries'],
  Autumn: ['#ff995e', '#77432c', 'Autumn patrol'],
  Spring: ['#ffbadc', '#426864', 'Cherry blossoms'],
  'Lunar New Year': ['#ffce63', '#942f40', 'Lantern patrol'],
  Diwali: ['#ffc367', '#6a3872', 'Festival of lights'],
  Summer: ['#ffe083', '#216784', 'Sunset patrol'],
} as const;

const bulbs = ['#ff6775', '#ffdb75', '#61ebc6', '#9acaff'];

function Winter({ compact }: { compact: boolean }) {
  return (
    <>
      <Path d="M0 117L51 82L79 106L165 62L284 114L336 67L400 101V200H0Z" fill="#325878" />
      <Path d="M0 126L76 104L159 149L288 103L367 129L400 112V200H0Z" fill="#5483a0" />
      <Path d="M0 157Q63 135 190 179Q320 138 400 154V200H0Z" fill="#b3dcf2" />
      {[false, true].map((flip) => (
        <G key={String(flip)} transform={flip ? 'translate(400 0) scale(-1 1)' : undefined}>
          <Path d="M0 7Q83 52 165 0" stroke="#10263c" strokeWidth={3} fill="none" />
          {[12, 38, 65, 94, 123, 148].map((x, i) => {
            const color = bulbs[(i + Number(flip)) % 4];
            const y = [13, 23, 27, 27, 19, 10][i];
            return (
              <G key={x} transform={`translate(${x} ${y})`}>
                <Circle cy={8} r={11} fill={color} opacity={0.17} />
                <Rect x={-2.5} width={5} height={6} fill="#10263c" />
                <Circle cy={8} r={4.4} fill={color} />
                <Circle cx={-1} cy={7} r={1.7} fill="#fff7cb" />
              </G>
            );
          })}
          <G opacity={compact ? 0 : 1} transform={flip ? 'translate(39 67) scale(.85)' : 'translate(46 54)'}>
            <Path d="M-6 87H6V112H-6" fill="#623845" />
            {[2, 1, 0].map((tier) => (
              <G key={tier} transform={`translate(0 ${tier * 22}) scale(${1 + tier * 0.23})`}>
                <Path d="M0 0L-27 38Q0 46 27 38Z" fill={['#26967c','#137569','#0b5254'][tier]} />
                <Path d="M0 0L-16 23Q-8 26 -5 19Q0 28 6 18Q10 24 16 23Z" fill="#e4f8ff" />
                <Circle cx={-12} cy={32} r={3} fill={bulbs[tier]} />
                <Circle cx={10} cy={29} r={3} fill={bulbs[2-tier]} />
              </G>
            ))}
            <Star x={0} y={1} size={10} color="#ffe388" />
          </G>
          <Path d="M0 156Q60 184 210 171V200H0Z" fill="#e1f5ff" />
        </G>
      ))}
    </>
  );
}

export function SeasonScene({ season, motion, height }: {
  season: Season;
  motion: boolean;
  height: number;
}) {
  const id = 'sky' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const [phase] = useState(() => new Animated.Value(0));
  const [accent, sky] = themes[season];
  const winter = season === 'Christmas';
  const active = season !== 'Off' && season !== 'Automatic';
  useEffect(() => {
    phase.setValue(0);
    if (!motion || !active) return;
    const loop = Animated.loop(Animated.timing(phase, {
      toValue: 1, duration: winter ? 8500 : 12000, easing: Easing.linear,
      isInteraction: false, useNativeDriver: Platform.OS !== 'web',
    }));
    loop.start();
    return () => loop.stop();
  }, [phase, active, motion, winter]);

  return (
    <View pointerEvents="none" accessible={false}
      style={{ position: 'absolute', width: '100%', height, borderRadius: 20, overflow: 'hidden' }}>
      <Svg width="100%" height="100%" viewBox="0 0 400 200" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor="#14233f" />
            <Stop offset="1" stopColor={sky} />
          </LinearGradient>
        </Defs>
        <Rect width={400} height={200} fill={`url(#${id})`} />
        {winter ? <Winter compact={height < 125} /> : (
          <>
            <Circle cx={200} cy={110} r={142} fill={accent} opacity={0.06} />
            <Circle cx={200} cy={110} r={114} fill={accent} opacity={0.09} />
            <Path d="M0 173H22V133H45V158H61V111H68V99H75V111H88V151H116V180H290V122H324V144H340V107H367V157H385V130H400V200H0Z" fill="#101e36" opacity={0.64} />
          </>
        )}
      </Svg>
      {active && [4,92,18,78,11,96,28,6,85,16,89,69,23,74,9,81].map((x, i) => {
        const t = Animated.modulo(Animated.add(phase, ((i * 7) % 16) / 16), 1);
        const rising = ['Diwali', 'New Year', 'Lunar New Year', 'Summer'].includes(season);
        const size = i % 3 === 0 ? 12 : 4 + (i % 3);
        return (
          <Animated.View key={x} style={{
            position: 'absolute', left: `${x}%`, width: size, height: size,
            opacity: t.interpolate({ inputRange: [0, 0.14, 0.8, 1], outputRange: [0, 1, 0.7, 0] }),
            transform: [
              { translateY: t.interpolate({ inputRange: [0, 1], outputRange: rising ? [height, 0] : [0, height] }) },
              { translateX: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, i % 2 ? 10 : -10, 0] }) },
            ],
          }}>
            <Svg width={size} height={size} viewBox="0 0 12 12">
              {winter && size === 12 ? (
                <Path d="M6 0V12M1 3L11 9M1 9L11 3" stroke="#fff" strokeWidth={1.6} />
              ) : season === 'Valentine' ? (
                <Path d="M6 11Q-3 4 2 1Q4 0 6 3Q9 -1 11 2Q14 5 6 11" fill={accent} />
              ) : size === 12 ? <Star x={6} y={6} size={6} color={accent} />
                : <Circle cx={6} cy={6} r={5} fill={winter ? '#ecfaff' : accent} />}
            </Svg>
          </Animated.View>
        );
      })}
    </View>
  );
}
