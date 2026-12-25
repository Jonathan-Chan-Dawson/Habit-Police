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

function Tree() {
  return (
    <>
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
    </>
  );
}

// Keep the scenery deterministic across renders and reduced-motion snapshots.
function NightSky({ width, height, winter }: { width: number; height: number; winter: boolean }) {
  const x = width * .84;
  const y = height * .13;
  return (
    <>
      {winter && (
        <G transform={`scale(${width / 800} ${height / 800})`}>
          <Path d="M0 36Q110 12 210 74T520 72Q675 4 800 52V175Q692 90 522 143T195 132Q80 58 0 110Z" fill="#4ae3c7" opacity={.12} />
          <Path d="M0 89Q90 30 210 112T548 100Q713 23 800 98V117Q688 58 552 123T198 131Q83 60 0 124Z" fill="#80ffe1" opacity={.12} />
        </G>
      )}
      {Array.from({ length: Math.ceil(width / 8) }, (_, i) => (
        <Circle key={i} cx={((i * 137.508) % 360) * width / 360} cy={((i * 79) % 191) * height / 480}
          r={i % 4 === 0 ? 1.7 : 1} fill="#e5fbff" opacity={.32 + (i % 6) * .1} />
      ))}
      {width > 760 && (
        <G transform={`translate(${x} ${y})`}>
          <Circle r={64} fill="#fff6c5" opacity={.06} />
          <Circle r={46} fill="#fff6c5" opacity={.1} />
          <Circle r={32} fill="#fff3ca" />
          <Path d="M-6 -31A32 32 0 0 0 20 25Q-19 19 -6 -31" fill="#ffda98" />
        </G>
      )}
    </>
  );
}

function Cabin({ red }: { red: boolean }) {
  return (
    <>
      <Path d="M-43 44V-14L0 -50L43 -14V44Z" fill={red ? '#893f4c' : '#314967'} />
      <Path d="M-52 -13L0 -58L52 -13" fill="none" stroke="#132c48" strokeWidth={12} strokeLinejoin="round" />
      <Path d="M-52 -18L0 -63L52 -18" fill="none" stroke="#d6f3ff" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cy={-24} r={7} fill="#ffdd86" />
      <Rect x={-9} y={7} width={18} height={37} rx={4} fill="#162e48" />
      {[-27, 27].map(x => (
        <G key={x} transform={`translate(${x} 11)`}>
          <Circle r={19} fill="#ffc665" opacity={.12} />
          <Rect x={-9} y={-12} width={18} height={24} rx={2} fill="#ffcf78" />
          <Path d="M0 -12V12M-9 0H9" stroke="#915045" strokeWidth={2} />
        </G>
      ))}
    </>
  );
}

function SnowVillage({ width, height }: { width: number; height: number }) {
  const scale = Math.min(width / 700, height / 490, 2);
  const bank = height * .84;
  return (
    <>
      <Path d={`M0 ${bank - 78}Q${width / 2} ${bank + 140} ${width} ${bank - 92}V${height}H0Z`} fill="#52789a" />
      {[false, true].map(flip => (
        <G key={String(flip)} transform={flip ? `translate(${width} 0) scale(-1 1)` : undefined}>
          <G transform={`translate(${width * .14} ${bank - 42 * scale}) scale(${scale})`}>
            <G transform="translate(60 15) scale(.68)"><Cabin red={flip} /></G>
            <Cabin red={!flip} />
          </G>
          <G transform={`translate(${width * .028} ${bank - 116 * scale}) scale(${scale * 1.25})`}>
            <Tree />
          </G>
        </G>
      ))}
      <Path d={`M0 ${bank}Q${width / 2} ${bank - 24} ${width} ${bank + 4}V${height}H0Z`} fill="#a5cee4" />
      <Path d={`M0 ${bank + 6}Q${width / 2} ${height + 36} ${width} ${bank + 9}V${height}H0Z`} fill="#6594b9" />
      <Path d={`M0 ${height - 46}Q${width * .4} ${height + 27} ${width} ${height - 56}V${height}H0Z`} fill="#335777" />
    </>
  );
}

// Draw at screen scale so a wide monitor never stretches the trees or lights.
function WinterPatrol({ width, height, top, size }: {
  width: number; height: number; top: number; size: number;
}) {
  const horizon = top + size * 0.78;
  const scale = Math.min(1.95, width / 285, size / 88);
  const span = Math.max(110, width / 2 - Math.min(size / 2, width * 0.25));
  const count = Math.max(4, Math.round(span / 27));
  return (
    <>
      <Path d={`M0 ${horizon - 66}l${width * .18} -58l${width * .28} 104l${width * .35} -120L${width} ${horizon - 36}V${height}H0Z`} fill="#264866" />
      <Path d={`M0 ${horizon - 90}Q${width / 2} ${horizon + 67} ${width} ${horizon - 96}V${height}H0Z`} fill="#356086" />
      {Array.from({ length: Math.ceil(width / 36) }, (_, i) => (
        <Path key={i} transform={`translate(${i * 36} ${horizon + 22}) scale(${0.6 + (i * 7 % 11) / 10})`}
          d="M-23 0L-10 -24H-17L-6 -42H-12L0 -67L12 -42H6L17 -24H10L23 0Z" fill="#153956" />
      ))}
      <Path d={`M0 ${horizon - 10}Q${width / 2} ${horizon + 62} ${width} ${horizon - 15}V${height}H0Z`} fill="#5887a7" />
      {[false, true].map((flip) => (
        <G key={String(flip)} transform={flip ? `translate(${width} 0) scale(-1 1)` : undefined}>
          <G transform={`translate(0 ${top + 2})`}>
            <Path d={`M0 0Q${span / 2} 43 ${span} -7`} stroke="#0b2034" strokeWidth={3} fill="none" />
            {Array.from({ length: count }, (_, i) => {
              const t = (i + .5) / count;
              const color = bulbs[(i + Number(flip)) % bulbs.length];
              return (
                <G key={i} transform={`translate(${span * t} ${86 * t - 93 * t * t})`}>
                  <Circle cy={9} r={12} fill={color} opacity={0.17} />
                  <Rect x={-2.5} width={5} height={7} fill="#10263c" />
                  <Circle cy={9} r={4.6} fill={color} />
                  <Circle cx={-1} cy={8} r={1.8} fill="#fff7cb" />
                </G>
              );
            })}
          </G>
          {size > 114 && (
            <G transform={`translate(${Math.min(width * .09, 165)} ${horizon - 80 * scale}) scale(${scale})`}>
              <Tree />
            </G>
          )}
          {width > 820 && (
            <G transform={`translate(${width * .23} ${horizon - 49 * scale}) scale(${scale * .65})`}>
              <Tree />
            </G>
          )}
        </G>
      ))}
      <Path d={`M0 ${horizon + 9}Q${width * .5} ${horizon + 55} ${width} ${horizon + 10}V${height}H0Z`} fill="#24435f" />
    </>
  );
}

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
          {!compact && (
            <G transform={flip ? 'translate(39 67) scale(.85)' : 'translate(46 54)'}>
              <Tree />
            </G>
          )}
          <Path d="M0 156Q60 184 210 171V200H0Z" fill="#e1f5ff" />
        </G>
      ))}
    </>
  );
}

export function SeasonScene({ season, motion, height: previewHeight, stage }: {
  stage?: { top: number; viewport: number; size: number };
  season: Season;
  motion: boolean;
  height: number;
}) {
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const height = stage ? bounds.height || previewHeight : previewHeight;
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
      onLayout={stage ? (e) => {
        const { width, height } = e.nativeEvent.layout;
        setBounds({ width, height });
      } : undefined}
      style={{ position: 'absolute', width: '100%', height: stage ? '100%' : height,
        top: 0, left: 0, borderRadius: stage ? 0 : 20, overflow: 'hidden' }}>
      <Svg width="100%" height="100%" viewBox="0 0 400 200" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor="#14233f" />
            <Stop offset={stage ? '0.48' : '1'} stopColor={sky} />
            <Stop offset="1" stopColor={stage ? "#101e36" : sky} />
          </LinearGradient>
        </Defs>
        <Rect width={400} height={200} fill={`url(#${id})`} />
        {winter ? (!stage && <Winter compact={height < 125} />) : (
          <>
            <Circle cx={200} cy={110} r={142} fill={accent} opacity={0.06} />
            <Circle cx={200} cy={110} r={114} fill={accent} opacity={0.09} />
            <Path d="M0 173H22V133H45V158H61V111H68V99H75V111H88V151H116V180H290V122H324V144H340V107H367V157H385V130H400V200H0Z" fill="#101e36" opacity={0.64} />
          </>
        )}
      </Svg>
      {stage && bounds.width > 0 && (
        <Svg width="100%" height="100%" style={{ position: 'absolute' }}>
          <Defs>
            <LinearGradient id={id + 'shade'} x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0" stopColor="#101e36" stopOpacity={0} />
              <Stop offset="0.25" stopColor="#101e36" stopOpacity={0.82} />
              <Stop offset="1" stopColor="#101e36" stopOpacity={0.38} />
            </LinearGradient>
          </Defs>
          <NightSky width={bounds.width} height={height} winter={winter} />
          {winter && (
            <WinterPatrol width={bounds.width} height={height} size={stage.size}
              top={height - stage.viewport + stage.top} />
          )}
          <Rect y={height - stage.viewport + stage.top + stage.size * .7}
            width="100%" height={height * .65} fill={`url(#${id}shade)`} />
          {winter && <SnowVillage width={bounds.width} height={height} />}
        </Svg>
      )}
      {active && Array.from({ length: stage ? 32 : 16 }, (_, i) => {
        const x = (4 + i * 37) % 100;
        const t = Animated.modulo(Animated.add(phase, ((i * 7) % 32) / 32), 1);
        const rising = ['Diwali', 'New Year', 'Lunar New Year', 'Summer'].includes(season);
        const size = i % 3 === 0 ? 12 : 4 + (i % 3);
        return (
          <Animated.View key={x} style={{
            position: 'absolute', left: `${x}%`, width: size, height: size,
            opacity: t.interpolate({
              inputRange: [0, 0.14, 0.45, 0.54, 0.63, 0.8, 1],
              outputRange: [0, 1, 0.8, stage ? 0.24 : 0.8, stage ? 0.24 : 0.8, 0.7, 0],
            }),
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
