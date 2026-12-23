import { useEffect, useId, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, Path, G, Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { Star } from './symbols';

export function Officer({
  size,
  happy,
  motion,
  thinking = false,
}: {
  thinking?: boolean;
  size: number;
  happy: boolean;
  motion: boolean;
}) {
  // Stacked screens can render several officers in the same SVG document.
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [blink, setBlink] = useState(false);
  useEffect(() => {
    if (!motion) return;
    // Schedule just the two expression frames, with a different pause each time.
    const id = setTimeout(() => setBlink(!blink), blink ? 135 : 3500 + Math.random() * 3400);
    return () => clearTimeout(id);
  }, [motion, blink]);
  const ink = '#17253d';
  return (
    <View
      accessible
      accessibilityLabel={
        thinking
          ? 'Officer Bean thinking'
          : happy
            ? 'Officer Bean grinning'
            : 'Officer Bean smiling'
      }
    >
      <Svg width={size} height={size} viewBox="0 0 280 280">
        <Defs>
          <LinearGradient id={'hat' + id} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop stopColor="#528ef7" />
            <Stop offset="1" stopColor="#2451b2" />
          </LinearGradient>
          <LinearGradient id={'skin' + id} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop stopColor="#ffddaa" />
            <Stop offset="1" stopColor="#ffc48e" />
          </LinearGradient>
        </Defs>
        <Circle cx="140" cy="151" r="121" fill="#213450" />
        <Circle cx="140" cy="151" r="109" fill="#293f60" />
        <Ellipse cx="140" cy="264" rx="90" ry="7" fill="#101a2b" />
        <Path
          d="M57 262Q64 217 140 215Q216 217 223 262Q140 273 57 262"
          fill={'url(#hat' + id + ')'}
          stroke="#101d35"
          strokeWidth="5"
        />
        <Path d="M99 224L140 267L181 224" fill="#1a3977" />
        <Path d="M106 223L119 253L140 240L161 253L174 223" fill="#e7f4ff" />
        <Path d="M129 240H151L146 250L153 266H127L134 250Z" fill={ink} />
        <Path d="M172 240H193Q193 257 183 258Q172 256 172 240" fill="#ffd16a" />
        {[false, true].map((flip) => (
          <G key={String(flip)} transform={flip ? 'translate(280 0) scale(-1 1)' : undefined}>
            <Path d="M70 241L95 231L100 240L74 251Z" fill="#152e66" />
            <Circle cx="90" cy="238" r="3.5" fill="#ffcd55" />
            <Circle cx="48" cy="163" r="20" fill="#ffb180" stroke="#132039" strokeWidth="5" />
            <Circle cx="47" cy="164" r="9" fill="#e38967" />
          </G>
        ))}
        <Rect
          x="44"
          y="65"
          width="192"
          height="170"
          rx="79"
          fill="#ed996a"
          stroke="#132039"
          strokeWidth="5"
        />
        <Rect x="46" y="65" width="188" height="163" rx="76" fill={'url(#skin' + id + ')'} />
        <Path
          d="M45 151Q32 94 77 79H205Q244 95 235 150Q216 143 210 114Q137 130 69 114Q66 142 45 151"
          fill="#422f35"
        />
        {[false, true].map((flip) => (
          <G key={String(flip)} transform={flip ? 'translate(280 0) scale(-1 1)' : undefined}>
            <Path
              d={
                thinking && flip
                  ? 'M81 130Q92 115 106 125'
                  : happy
                    ? 'M81 134Q92 122 106 128'
                    : 'M81 137Q91 127 105 132'
              }
              stroke="#583736"
              strokeWidth="6"
              strokeLinecap="round"
              fill="none"
            />
            {motion && blink ? (
              <Path
                d="M80 166Q93 154 106 166"
                stroke={ink}
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
              />
            ) : (
              <G transform={thinking ? 'translate(0 -4)' : undefined}>
                <Ellipse cx="94" cy="164" rx="14" ry="20" fill={ink} />
                <Circle cx={flip ? 99 : 89} cy="156" r="5.3" fill="#fff" />
                <Circle cx={flip ? 90 : 98} cy="174" r="2.6" fill="#88b7ed" />
              </G>
            )}
            <Ellipse cx="77" cy="189" rx="18" ry="9" fill="#f79079" />
            <Path
              d="M69 191l3 -5m6 5l3 -5"
              stroke="#ffbe95"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </G>
        ))}
        {thinking ? (
          <Ellipse cx="150" cy="193" rx="9" ry="5" fill="#532f30" />
        ) : happy ? (
          <>
            <Path d="M116 187H164Q160 215 140 215Q120 215 116 187" fill="#532f39" />
            <Path d="M126 209Q140 197 154 209Q140 222 126 209" fill="#fc8278" />
          </>
        ) : (
          <Path
            d="M122 191Q140 211 158 191"
            fill="none"
            stroke="#532f30"
            strokeWidth="6"
            strokeLinecap="round"
          />
        )}
        <Path
          d="M50 88L30 60Q24 49 37 42L127 8Q140 3 153 8L243 42Q256 49 250 60L230 88Z"
          fill={'url(#hat' + id + ')'}
          stroke="#101d35"
          strokeWidth="5"
        />
        <Path
          d="M39 54L129 18Q140 14 151 18L241 54"
          stroke="#80b5ff"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
        <Path d="M44 76Q140 53 236 76L231 99H49Z" fill="#173571" />
        <Path d="M48 85Q140 64 232 85" fill="none" stroke="#ffbf47" strokeWidth="6" />
        <Path d="M45 95Q140 76 235 95Q222 128 140 120Q58 128 45 95" fill="#101e36" />
        <Path d="M54 97Q140 81 226 97Q203 114 140 110Q77 114 54 97" fill="#284575" />
        <Path d="M68 98L97 94" stroke="#5276ad" strokeLinecap="round" strokeWidth="4" />
        {[51, 229].map((x) => (
          <Circle key={x} cx={x} cy="87" r="6" fill="#ffcf59" stroke={ink} strokeWidth="2" />
        ))}
        <Path
          d="M140 26L170 38Q171 77 140 89Q109 77 110 38Z"
          fill="#e48b29"
          stroke="#183268"
          strokeWidth="4"
        />
        <Path
          d="M140 29L167 40Q166 70 140 82Q114 70 113 40Z"
          fill="#ffcd47"
          stroke="#ffe998"
          strokeWidth="4"
        />
        <Star x={140} y={54} color="#b96518" size={19} />
        <Star x={140} y={52} color="#fff3b3" size={16} />
        {[
          [17, 109, 9],
          [256, 185, 8],
          [240, 211, 4],
          [32, 217, 5],
          [265, 90, 5],
        ].map(([x, y, r]) => (
          <Path
            key={x}
            transform={`translate(${x} ${y}) scale(${r / 10})`}
            d="M0 -11Q1 -1 9 0Q1 1 0 11Q-1 1 -9 0Q-1 -1 0 -11"
            fill={r > 6 ? '#ffd169' : '#84b5ff'}
          />
        ))}
      </Svg>
    </View>
  );
}
