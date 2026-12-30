import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Label, center } from '@/components/ui';
import type { Member } from '@/services/precinct';
import { CasePortrait } from './identity';
import type { CaseNotice } from './case-notice';
type FileEvent = CaseNotice['event'];

// This layer is decorative. The live event, and name are also rendered as text.
function Signal({ event, pass }: { event: FileEvent; pass: Animated.Value }) {
  const red = event === 'jailbreak';
  const accent = red ? '#ffedbe' : '#84ffcf';
  return (
    <View style={{ width: 168, height: 84 }} accessible={false}>
      <Svg width="100%" height="100%" viewBox="0 0 192 96">
        <Defs>
          <RadialGradient id="eventGlow" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={red ? '#ff122a' : accent} stopOpacity={red ? 0.94 : 0.22} />
            <Stop offset="1" stopColor={red ? '#e20428' : accent} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="glass" x2="1" y2="1">
            <Stop offset="0" stopColor="#ffada1" /><Stop offset=".3" stopColor="#ff3431" />
            <Stop offset=".7" stopColor="#ca0012" /><Stop offset="1" stopColor="#71001a" />
          </LinearGradient>
          <LinearGradient id="steel" x2="1" y2="0">
            <Stop offset="0" stopColor="#363451" /><Stop offset=".31" stopColor="#f1e4ec" />
            <Stop offset=".53" stopColor="#83809b" /><Stop offset="1" stopColor="#262340" />
          </LinearGradient>
          <LinearGradient id="shine" x2=".2" y2="1">
            <Stop offset="0" stopColor="#cbffe8" />
            <Stop offset=".5" stopColor={accent} /><Stop offset="1" stopColor="#35d9ae" />
          </LinearGradient>
        </Defs>
        <Ellipse cx={96} cy={48} rx={94} ry={48} fill="url(#eventGlow)" />
        <Path d="M13 37l35 14-37-4z M29 10l22 25-28-19z M179 37l-35 14 37-4z M163 10l-22 25 28-19z" fill={accent} />
        {red ? (
          <G>
            <Path d="M61 70l4-32C70 0 122 0 127 38l4 32Z" fill="url(#glass)" stroke="#510617" strokeWidth={4} />
            <Path d="M68 64l3-27c4-29 45-30 50 0l3 26" fill="none" stroke="#ff6a57" strokeWidth={3} />
            <Ellipse cx={84} cy={25} rx={9} ry={5} transform="rotate(-31 84 25)" fill="#ffe3c8" />
            <Path d="M84 57v-9c0-27 24-27 24 0v9Z" fill="#ff8746" />
            <Path d="M90 54v-9q6-31 12 0v9Z" fill="#ffed96" />
            <Path d="M77 65v-7q19-4 38 0v7Z" fill="#9e0a17" />
            <Path d="M51 82l2-12q1-7 10-8 33-5 66 0 9 1 10 8l2 12q-45 6-90 0Z" fill="url(#steel)" stroke="#110e29" strokeWidth={3} />
            <Path d="M57 68q39-9 78 0" stroke="#f9dfe3" opacity={0.7} strokeWidth={2} fill="none" />
            {[62,130].map(x => <Circle key={x} cx={x} cy={74} r={3} fill="#777691" stroke="#100e23" />)}
          </G>
        ) : (
          <G>
            <Path d="M75 46V32a21 21 0 0 1 42 0v14" stroke="#87fcd5" strokeWidth={10} fill="none" />
            <Rect x={62} y={38} width={68} height={47} rx={10} fill="#127f72" />
            <Rect x={62} y={36} width={68} height={46} rx={10} fill="url(#shine)" stroke="#c0ffe6" strokeWidth={1.5} />
            <Path d="M93 59a7 7 0 1 1 6 0l3 12H90Z" fill="#062d38" />
          </G>
        )}
      </Svg>
      {red && <View style={{ position: 'absolute', top: 13, left: 59, width: 50, height: 38, overflow: 'hidden', borderTopLeftRadius: 26, borderTopRightRadius: 26 }}>
        <Animated.View style={{
          width: 19, height: 50, backgroundColor: '#fff2bf', opacity: 0.52,
          transform: [{ translateX: pass.interpolate({ inputRange: [0, 0.57, 1], outputRange: [-29, 68, 68] }) }, { rotate: '16deg' }],
        }} />
      </View>}
    </View>
  );
}

export function CaseEventArt({ event, member, size }: {
  event: FileEvent; member: Member; size: number;
}) {
  const [pass] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(pass, {
      toValue: 1, duration: 1220, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [pass]);
  const red = event === 'jailbreak';
  const ink = red ? '#b82420' : '#107649';
  return (
    <View style={[center, { width: '100%' }]}>
      <Signal event={event} pass={pass} />
      <Label weight="heavy" size={31} style={{ textAlign: 'center', marginTop: -3 }} adjustsFontSizeToFit numberOfLines={1}>
        {red ? 'JAILBREAK!' : 'Case closed'}
      </Label>
      <Animated.View style={[center, {
        width: size + 44, marginTop: 19, marginBottom: 7, paddingTop: 13, paddingBottom: 12,
        transform: [
          { translateY: pass.interpolate({ inputRange: [0, 0.38, 0.49, 1], outputRange: [-17, 2, 0, 0] }) },
          { rotate: pass.interpolate({ inputRange: [0, 0.48, 1], outputRange: ['4deg', '-2deg', '-2deg'] }) },
        ],
      }]}>
        <View style={{ position: 'absolute', inset: 1, backgroundColor: '#e0b773', borderRadius: 12, transform: [{ rotate: '4deg' }] }} />
        <View style={{ position: 'absolute', left: 0, top: -10, width: '38%', height: 24, backgroundColor: '#ffe6b6', borderRadius: 9 }} />
        <View style={{ position: 'absolute', inset: 0, borderRadius: 10, backgroundColor: '#ffedcc', borderBottomWidth: 3, borderColor: '#d9b579' }} />
        <View style={{ borderWidth: 6, borderColor: '#fffcf3', backgroundColor: '#d0c9c0', boxShadow: '0 2px 3px #321e0b4a' }}>
          <CasePortrait member={member} size={size} />
          <Animated.View style={{ position: 'absolute', bottom: -11, right: -8, transform: [
            { rotate: '-10deg' },
            { scale: pass.interpolate({ inputRange: [0, 0.51, 0.72, 0.87, 1], outputRange: [0, 0, 1.12, 1, 1] }) },
          ] }}>
            <View style={{ borderRadius: 9, backgroundColor: '#fff9e9', padding: 2 }}>
              <View style={{ borderWidth: 4, borderRadius: 7, borderColor: ink, paddingHorizontal: 5 }}>
                <Label allowFontScaling={false} weight="heavy" color={ink} size={size * 0.158} style={{ letterSpacing: 0.4 }}>
                  {red ? 'ESCAPED' : 'CLOSED'}
                </Label>
              </View>
            </View>
          </Animated.View>
        </View>
        <View style={{ position: 'absolute', top: -17, left: 8, transform: [{ rotate: '22deg' }] }}>
          <Svg width={30} height={60} viewBox="0 0 30 60">
            {[['#4b3940', 7], ['#c9cfdb', 4], ['#fff', 1]].map(([c,w]) =>
              <Path key={c} d="M25 31V14a10 10 0 0 0-20 0v31a9 9 0 0 0 18 0V20a6 6 0 0 0-12 0v23" stroke={String(c)} strokeWidth={Number(w)} strokeLinecap="round" fill="none" />)}
          </Svg>
        </View>
        <Label weight="heavy" color="#1b1630" numberOfLines={2} adjustsFontSizeToFit size={20} style={{ paddingHorizontal: 7, marginTop: 13, textAlign: 'center' }}>
          {member.name}
        </Label>
      </Animated.View>
    </View>
  );
}
