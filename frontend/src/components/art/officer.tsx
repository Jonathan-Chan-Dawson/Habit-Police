import type { Season } from '@/services/preferences';
import { useEffect, useId, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, Path, G, Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { Star } from './symbols';

export function useOfficerBlink(motion: boolean) {
  const [blink, setBlink] = useState(false);
  useEffect(() => {
    if (!motion) return;
    const id = setTimeout(() => setBlink(!blink), blink ? 135 : 3500 + Math.random() * 3400);
    return () => clearTimeout(id);
  }, [motion, blink]);
  return motion && blink;
}

export function Officer({
  size,
  happy,
  motion,
  reaction,
  glance = 0,
  season = 'Off',
  thinking = false,
}: {
  glance?: number;
  season?: Season;
  reaction?: 'wink' | 'laugh' | 'startled' | 'dizzy' | 'shades' | 'stars' | 'disguise' | 'sleepy' | 'gold' | 'vip' | 'crown' | 'imp';
  thinking?: boolean;
  size: number;
  happy: boolean;
  motion: boolean;
}) {
  // Stacked screens can render several officers in the same SVG document.
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const blink = useOfficerBlink(motion);
  const ink = '#17253d';
  const startled = reaction === 'startled';
  const imp = reaction === 'imp';
  const dizzy = reaction === 'dizzy';
  const shades = reaction === 'shades' || reaction === 'disguise' || reaction === 'vip';
  const gold = reaction === 'gold' || reaction === 'vip' || reaction === 'crown';
  return (
    <View
      accessible
      accessibilityLabel={
        reaction
          ? 'Officer Bean ' + {
              wink: 'winking',
              laugh: 'laughing',
              startled: 'surprised',
              dizzy: 'dizzy',
              shades: 'wearing sunglasses',
              stars: 'starry-eyed',
              disguise: 'in disguise',
              sleepy: 'dozing off',
              gold: 'wearing a golden uniform',
              vip: 'wearing gold sunglasses',
              crown: 'wearing a crown',
              imp: 'in a Halloween imp costume',
            }[reaction]
          : thinking
            ? 'Officer Bean thinking'
            : happy
              ? 'Officer Bean grinning'
              : 'Officer Bean smiling'
      }
    >
      <Svg width={size} height={size} viewBox="0 0 280 280">
        <Defs>
          <LinearGradient id={'hat' + id} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop stopColor={gold ? '#fff59d' : '#528ef7'} />
            <Stop offset="1" stopColor={gold ? '#ed8b0c' : '#2451b2'} />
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
          fill={season === 'Christmas' ? '#c52743' : 'url(#hat' + id + ')'}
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
                imp
                  ? 'M77 124Q94 137 111 139'
                  : startled
                  ? 'M80 128Q92 114 106 125'
                  : thinking && flip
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
            {reaction === 'sleepy' ? (
              <Path d="M79 161Q94 176 109 161" stroke={ink} strokeWidth="6" strokeLinecap="round" fill="none" />
            ) : reaction === 'stars' || gold ? (
              <>
                <Circle cx="94" cy="163" r="21" fill={ink} />
                <Star x={94} y={163} size={17} color="#ffcc46" />
                <Star x={94} y={162} size={10} color="#fff5bb" />
                <Star x={26} y={137} size={9} color="#ffcc46" />
                <Star x={38} y={122} size={5} color="#fff5bb" />
              </>
            ) : shades ? (
              <>
                <Path d="M44 147L59 151M121 154Q131 148 141 151" stroke={ink} strokeWidth="7" />
                <Path d="M56 144Q90 138 127 144L124 165Q122 185 94 185Q65 185 61 168Z" fill="#121c33" stroke={gold ? '#e79919' : ink} strokeWidth="5" />
                <Path d="M73 166L90 149M86 170L107 149" stroke={gold ? '#ffe087' : '#769fd7'} strokeWidth="5" strokeLinecap="round" />
              </>
            ) : dizzy ? (
              <>
                <Circle cx="94" cy="163" r="21" fill="#fff8e9" />
                <Path d="M94 163c-3 -4 4 -8 7 -3c6 11 -13 17 -18 5c-7 -18 22 -25 27 -5c5 20 -27 28 -34 5" fill="none" stroke={ink} strokeWidth="4.5" strokeLinecap="round" />
              </>
            ) : startled ? (
              <>
                <Circle cx="94" cy="163" r="20" fill="#fff" />
                <Circle cx="94" cy="163" r="10" fill={ink} />
                <Circle cx="91" cy="159" r="3" fill="#fff" />
              </>
            ) : reaction === 'laugh' || (reaction === 'wink' && flip) || (!reaction && blink) ? (
              <Path
                d="M80 166Q93 154 106 166"
                stroke={ink}
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
              />
            ) : (
              <G transform={thinking ? 'translate(0 -4)' : glance ? 'translate(' + (flip ? -glance : glance) * 7 + ' -4)' : undefined}>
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
        {imp ? (
          <G>
            <Path d="M111 188Q140 194 169 182Q160 213 140 213Q122 213 111 188" fill="#532f39" />
            <Path d="M118 190L124 201L129 191M151 189L158 198L162 186" fill="#fff9dd" />
            <Path d="M128 208Q140 197 153 207Q141 218 128 208" fill="#fc8278" />
          </G>
        ) : reaction === 'disguise' ? (
          <Path d="M140 189C123 170 111 209 91 187C93 210 122 214 140 200C158 214 187 210 189 187C169 209 157 170 140 189Z" fill="#482934" stroke={ink} strokeWidth="3" />
        ) : reaction === 'sleepy' ? (
          <Ellipse cx="140" cy="201" rx="8" ry="6" fill="#532f39" />
        ) : dizzy ? (
          <Path d="M121 199q5 -11 12 0t13 0t13 0" stroke={ink} strokeWidth="5" fill="none" strokeLinecap="round" />
        ) : shades ? (
          <Path d="M121 197Q143 205 159 190" stroke={ink} strokeWidth="5" fill="none" strokeLinecap="round" />
        ) : startled ? (
          <Ellipse cx="140" cy="200" rx="9" ry="12" fill="#532f39" />
        ) : thinking ? (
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
          fill={season === 'Christmas' ? '#c52743' : 'url(#hat' + id + ')'}
          stroke="#101d35"
          strokeWidth="5"
        />
        <Path
          d="M39 54L129 18Q140 14 151 18L241 54"
          stroke={season === 'Christmas' ? '#ff8292' : gold ? '#fffbd8' : '#80b5ff'}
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
        {imp && [false, true].map((flip) => (
          <G key={String(flip)} transform={flip ? 'translate(280 0) scale(-1 1)' : undefined}>
            <Path d="M83 47Q51 36 50 8Q28 45 54 65Q75 64 83 47Z"
              fill="#dc2242" stroke={ink} strokeWidth="5" strokeLinejoin="round" />
            <Path d="M47 27Q44 45 57 54" fill="none" stroke="#ff9967" strokeWidth="5" strokeLinecap="round" />
          </G>
        ))}
        {season === 'Christmas' && (
          <G stroke={ink} strokeWidth={4} strokeLinejoin="round">
            <Path d="M30 69Q29 51 56 40L123 10Q166 -7 203 20Q231 39 248 84L211 64L204 79Z" fill="#d63850" />
            <Path d="M55 49Q143 4 166 17Q122 20 55 49" fill="#ff8292" stroke="none" />
            <Path d="M36 61Q141 35 231 61Q245 68 235 84Q136 60 38 84Q24 76 36 61" fill="#fff7e5" />
            <Circle cx="247" cy="86" r="16" fill="#fff7e5" />
          </G>
        )}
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
        {season !== 'Christmas' && season !== 'Off' && season !== 'Automatic' && (
          <G transform="translate(192 56) rotate(12)">
            <Circle r={17} fill="#142644" stroke="#ffcf72" strokeWidth={2} />
            {season === 'Valentine' ? <Path d="M0 10Q-18 -3 -9 -9Q-4 -12 0 -6Q5 -12 10 -8Q16 -2 0 10" fill="#ff799b" />
              : season === 'Halloween' ? <G><Ellipse rx={12} ry={10} fill="#ff962f"/><Path d="M-9 0l4 -6 3 6M2 0l3 -6 4 6M-5 3h10l-5 5" fill={ink}/></G>
              : season === 'Lunar New Year' ? <G><Circle r={10} fill="#ff515c"/><Path d="M-5 -10H5M-5 10H5M0 9V14" stroke="#ffd163" strokeWidth={3}/></G>
              : season === 'Diwali' ? <Path d="M-12 2H12Q0 21 -12 2M0 -13Q10 0 0 0Q-7 0 0 -13" fill="#ffbd44"/>
              : season === 'Autumn' ? <Path d="M-9 8Q-12 -5 10 -11Q10 11 -9 8" fill="#ff9046"/>
              : <G>{[0,60,120,180,240,300].map(a=><Ellipse key={a} cy="-7" rx={3.5} ry={6} transform={'rotate('+a+')'} fill={season==='Spring'?'#ffb4d9':season==='Summer'?'#ffac43':'#9ceaff'}/>)}<Circle r={5} fill="#fff18d"/></G>}
          </G>
        )}
        {reaction === 'crown' && (
          <G strokeLinejoin="round">
            <Path d="M51 23L101 45L140 8L179 45L229 23L212 83Q140 68 68 83Z" fill="#ffcd42" stroke={ink} strokeWidth="5" />
            <Path d="M69 73Q140 58 211 73" fill="none" stroke="#d78013" strokeWidth="5" />
            <Path d="M140 26L155 44L140 62L125 44Z" fill="#ec4563" stroke="#fff6b2" strokeWidth="4" />
            {[52, 140, 228].map((x) => (
              <Circle key={x} cx={x} cy={x === 140 ? 9 : 23} r={6} fill="#fff4aa" stroke={ink} strokeWidth="3" />
            ))}
          </G>
        )}
        {reaction === 'sleepy' && (
          <Path d="M228 109h12l-12 12h12M241 82h16l-16 17h16M248 48h22l-22 22h22" fill="none" stroke="#c4e9ff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        )}
        {gold && [27, 253].map((x) => (
          <G key={x}>
            <Star x={x} y={35} color="#ffd447" size={16} />
            <Star x={x} y={236} color="#fff8b8" size={12} />
            <Path d={`M${x} 70l6 10m-12 113l8 6`} stroke="#ff8667" strokeWidth="6" strokeLinecap="round" />
          </G>
        ))}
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
