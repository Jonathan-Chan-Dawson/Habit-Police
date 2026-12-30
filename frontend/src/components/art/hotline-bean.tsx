import { useEffect, useId, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Star } from './symbols';
import { usePalette } from '../themed';
import { useOfficerBlink } from './officer';

const ink = '#101d32';
const cream = '#fff1c5';
const gold = '#ffc660';
const line = { stroke: ink, strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

// Separate the receiver so it can jump without moving the dial or the desk.
function DeskPhone({ width, receiver }: { width: number; receiver?: boolean }) {
  const id = 'dial' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width={width} height={width * 0.65} viewBox="0 0 360 234">
      {receiver ? <G {...line}>
        <Path fill="#168575" d="M24 101Q26 69 56 61Q115 45 181 62Q211 70 213 101L209 110L164 108L160 87Q118 78 76 87L72 108L29 110Z" />
        <Path d="M34 87Q42 69 75 67Q132 57 183 70Q199 74 203 90L165 86Q122 74 70 86Z" fill="#47c6a3" stroke="none"/>
        <Path d="M49 75Q67 64 111 63M127 63l10 1" stroke="#acf7d7" fill="none" />
        {[19,158].map(x => <G key={x} transform={'translate(' + x + ' 0)'}>
          <Rect x="0" y="95" rx="7" width="58" height="23" fill="#146a67" />
          <Rect x="1" y="95" rx="6" width="56" height="14" fill="#46c4a5" />
          <Path d="M10 101h16" stroke="#9aefd3" strokeWidth="3" />
        </G>)}
      </G> : <>
        <Defs>
          <LinearGradient id={id} x2="0%" y2="100%">
            <Stop stopColor="#68dbc0"/><Stop offset="1" stopColor="#229686"/>
          </LinearGradient>
        </Defs>
        <Path d="M42 53L32 39M54 49L51 31M31 62L17 56" stroke={gold} strokeLinecap="round" strokeWidth="5" />
        <G {...line}>
          <Path d="M28 108Q1 118 15 151C24 168 43 144 27 143S17 184 33 174S18 155 18 177Q17 197 54 187" fill="none" />
          <Rect x="32" y="184" width="172" height="26" rx="10" fill="#162d40" />
          <Path d="M24 186L50 125L77 113L81 90Q83 84 91 87L96 105H140L147 87Q153 83 156 90L160 113L187 125L211 185Q216 202 202 202H35Q19 202 24 186Z" fill="#136b65" />
          <Path d="M25 178L49 125Q51 118 63 118H174Q185 118 188 125L211 178Q214 189 201 189H36Q21 189 25 178Z" fill={'url(#'+id+')'} />
          <Path d="M39 166l14-34q2-6 11-6h13" fill="none" stroke="#aff9dc"/>
          <Path d="M170 166h19m-16 8h19" stroke="#157368" strokeWidth="3"/>
          <G transform="translate(115 151) scale(1 .83)">
            <Circle r="50" fill="#196e68" /><Circle r="45" fill={cream} />
            {Array.from({length:10},(_,i)=><Circle key={i} r="6" cy="-33" transform={'rotate('+i*32+')'} fill="#2f5a65" strokeWidth="2"/>)}
            <Circle r="20" fill="#264458" strokeWidth="3"/>
            <Star x={0} y={0} size={13} color={gold} />
            <Path d="M-12 -24L-26 -46" strokeWidth="7"/><Path d="M-12 -24L-26 -46" stroke={gold} strokeWidth="3"/>
          </G>
        </G>
      </>}
    </Svg>
  );
}

function TinyOfficer({ size, level, motion }: { size: number; level: number; motion: boolean }) {
  const blink = useOfficerBlink(motion);
  const outline = usePalette()?.light ? ink : '#ffe3af';
  const undercover = level === 6;
  const cap = level === 1 || level === 3 || level === 4 || level === 5;
  const suit = level === 4 ? cream : undercover ? '#374052' : '#4278c5';
  return (
    <Svg width={size} height={size} viewBox="0 0 160 160">
      <G {...line} strokeWidth="4.5">
        {level === 5 && <Path fill="#e4494a" d="M82 101Q125 89 147 122L141 119L152 142Q103 128 91 117Z" />}
        {/* Legs, a dramatic pointing arm, and a single very important hip. */}
        <Path d="M70 123L66 148H54M93 124L99 147H111M53 105Q35 120 27 91M107 97Q134 104 111 119" fill="none" stroke={outline} />
        <Path d="M58 88C31 50 99 36 112 81C128 131 70 148 49 123C32 101 69 103 58 88Z" fill="#ec6145" />
        <Path d="M99 65Q121 119 53 121Q67 136 93 122Q125 105 99 65Z" stroke="none" fill="#b53940" />
        <Path d="M60 72q1-7 10-10m-13 49l-2 3" stroke="#ffbc86" fill="none" strokeWidth="5"/>
        {level > 1 && <G>
          <Path fill={suit} d="M47 108q24 15 65-4l-3 15q-34 31-62 4Z" />
          <Path d="M69 114l5 14 7-14" fill={gold} strokeWidth="3"/>
        </G>}
        {undercover ? <Path d="M103 111l-7 8 3 5" fill="none" stroke="#84909e" strokeWidth="2"/> : <G transform="rotate(-16 91 115)">
          <Path d="M80 108l11-4 11 4q0 14-11 18-11-4-11-18Z" strokeWidth="3" fill={gold} />
          <Star x={91} y={114} size={6} color="#9c5429" />
        </G>}
        <G transform={level === 1 ? 'translate(0 9)' : undefined}>
          {undercover ? <G>
            <Path d="M53 79h56" />
            {[67,94].map(x => <G key={x}>
              <Circle cx={x} cy="81" r="11" fill="#172132" strokeWidth="3"/>
              <Path d={'M'+(x-5)+' 80l4-4'} stroke="#939eac" strokeWidth="2"/>
            </G>)}
          </G> :
            [67,92].map((x,i)=><G key={x} transform={'translate('+x+' '+(i ? 82 : 80)+')'}>
              {blink ? <Path d="M-6 0h12" /> : <>
                <Ellipse rx={level === 0 && i ? 16 : i ? 11 : 9} ry={level === 0 && i ? 18 : i ? 14 : 11} fill="white" strokeWidth="3" />
                <Circle cx={level === 0 && !i ? 4 : -3} cy={level === 0 && i ? -4 : 1} r="4" fill={ink} stroke="none"/>
              </>}
              {level === 4 && <Circle r="15" strokeWidth="3" fill="none"/>}
            </G>)}
          {level === 0 ? <G>
            <Path d="M52 65l14 5M86 56l16-2" fill="none"/>
            <Path d="M63 97q7 2 14-2-2 17-14 2Z" fill={cream} strokeWidth="3"/>
          </G> : <Path d="M56 68l12 4m17 0 13-6M72 98q7 0 10-4" fill="none" />}
          {undercover && <Path d="M80 94q-7-9-16 1l-7-1q7 13 23 5 15 8 23-6l-8 2q-8-10-15-1Z" fill="#583228" strokeWidth="2" />}
        </G>
        {level === 0 && <Path d="M76 53q-18-20-4-22 14 1-1 12M75 47q9-18 18-13" fill="none" stroke={outline} />}
        {undercover && <G transform="rotate(-6 80 50)">
          <Path d="M49 58L56 31Q61 26 79 32Q102 25 105 32L112 58L129 65Q81 74 32 65Z" fill="#343e50" stroke="#6c7786" strokeWidth="2"/>
          <Path d="M51 49Q81 54 110 48L112 58Q83 65 49 58Z" fill="#161e30" strokeWidth="2"/>
        </G>}
        {level === 2 && <Path d="M45 69l19-11 6-23 35 5 7 23 14 12Z" fill="#db904b" />}
        {level === 3 && <G>
          <Rect x="108" y="68" width="16" height="25" rx="7" fill="#3f698e"/>
          <Path d="M116 92q0 12-23 10" fill="none" />
          <Rect x="86" y="98" width="11" height="7" rx="3" fill={ink} />
        </G>}
        {cap && <G transform={level === 1 ? 'translate(4 16) scale(.93) rotate(11 80 50)' : 'rotate(-7 80 50)'}>
          <Path d="M46 55L33 36L79 16L129 36L115 56Z" fill={level >= 4 ? gold : '#477bd5'}/>
          {level >= 4 && <Path d="M48 36L79 23L111 35" fill="none" stroke="#fff1ae" strokeWidth="4"/>}
          <Path d="M46 51Q82 44 117 53L114 63L43 61Z" fill="#233867"/>
          <Path d="M44 60Q77 55 114 62Q69 76 38 64Z" fill={level === 5 ? '#ee9d2e' : '#3962a3'}/>
          {level === 5 && <Path d="M52 45l-23-7 10 15 17 5M109 45l23-7-10 15-17 5" fill={cream} strokeWidth="3"/>}
          <Star x={80} y={39} size={11} color={level === 4 ? '#39d6d1' : gold}/>
        </G>}
        {level === 2 && <G>
          <Path d="M26 72L29 99" stroke={gold} strokeWidth="7" />
          <Circle cx="24" cy="51" r="21" fill="#8ddfef" />
          <Path d="M12 51l11-12m-4 19 12-13" stroke="white" strokeWidth="3" />
        </G>}
        <Path d="M22 96l-4-13q0-5 5-3l3 5 4-6q5-1 3 7l-1 8Z" fill={cream} strokeWidth="3"/>
      </G>
    </Svg>
  );
}

// The ringing phone disappears mid-tumble. Only Bean remains on the line.
export function HotlineBean({ width, level, motion, debut, onLand, shake }: {
  width: number; level: number; motion: boolean; debut: boolean; onLand: () => void; shake: Animated.Value;
}) {
  const [time] = useState(() => new Animated.Value(motion ? 0 : 1));
  useEffect(() => {
    if (!motion) {
      time.setValue(1);
      return;
    }
    const show = Animated.timing(time, {
      toValue: 1, duration: debut ? 1580 : 460,
      easing: Easing.linear, useNativeDriver: Platform.OS !== 'web',
    });
    show.start(({ finished }) => { if (finished && debut) onLand(); });
    return () => show.stop();
  }, [time, motion, debut, onLand]);
  const unit = width / 360;
  const size = unit * [103, 119, 131, 140, 147, 161, 161][level];
  const path = (outputRange: number[]) => time.interpolate({
    inputRange: [0, .12, .21, .31, .43, .54, .65, .79, .88, 1], outputRange,
  });
  const lift = path([0,-7,0,-6,-36,-42,-32,0,0,0]);
  // Leave room for the bigger hats during the tumble.
  const hop = path([-56,-56,-56,-56,-80,-98,-73,0,-19,0]);
  const floor = unit * 176;
  return (
    <View style={{ width, height: unit * 202, overflow: 'hidden' }}>
      <Animated.View style={{ position: 'absolute', top: floor - unit * 4, alignSelf: 'center',
        width: size * .66, height: unit * 9, borderRadius: 99, backgroundColor: '#07152b38' }} />
      {debut && <Animated.View pointerEvents="none" style={{ position: 'absolute', left: unit * 62, top: -unit * 28,
        opacity: time.interpolate({ inputRange: [0,.44,.64,1], outputRange: [1,1,0,0] }),
        transform: [
          { translateY: time.interpolate({ inputRange: [0,.42,.64,1], outputRange: [0,0,unit * 60,unit * 60] }) },
          { scale: time.interpolate({ inputRange: [0,.36,.44,.64,1], outputRange: [1,1,1.05,.45,.45] }) },
        ] }}>
        <DeskPhone width={width} />
        <Animated.View style={{ position: 'absolute', top: 0, left: 0,
          transform: [{ translateY: Animated.multiply(lift, unit) }, { rotate: time.interpolate({
            inputRange: [0,.07,.14,.21,.29,.49,1],
            outputRange: ['0deg','-4deg','4deg','-4deg','3deg','-5deg','0deg'],
          }) }] }}>
          <DeskPhone width={width} receiver />
        </Animated.View>
      </Animated.View>}
      <Animated.View style={{ position: 'absolute', left: (width - size) / 2, top: floor - size * .925,
        opacity: debut ? time.interpolate({ inputRange: [0,.31,.4,1], outputRange: [0,0,1,1] }) : 1,
        transform: !debut && motion ? [
          { rotate: shake.interpolate({ inputRange: [-1,1], outputRange: ['-7deg','7deg'] }) },
        ] : [
          { translateX: debut ? time.interpolate({ inputRange: [0,.31,.54,.79,1], outputRange: [0,0,unit * 38,0,0] }) : 0 },
          { translateY: Animated.multiply(hop, unit * (1 - level * .075)) },
          { rotate: time.interpolate({ inputRange: [0,.32,.66,.79,.9,1], outputRange: debut ?
            ['-280deg','-280deg','-35deg','12deg','-7deg','0deg'] : ['-5deg','6deg','-3deg','2deg','0deg','0deg'] }) },
          { scale: time.interpolate({ inputRange: [0,.31,.52,.74,.79,.88,1], outputRange: debut ? [.1,.1,.55,.99,.83,1.08,1] : [1,1,1,1,.96,1,1] }) },
        ] }}>
        <TinyOfficer level={level} size={size} motion={motion} />
      </Animated.View>
    </View>
  );
}
