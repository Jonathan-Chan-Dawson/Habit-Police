import { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { useOfficerBlink } from './officer';
import { Star } from './symbols';

// The hotline reveals the "artificial human bean" behind the uniform.
export function HotlineBean({ size, motion }: { size: number; motion: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const blink = useOfficerBlink(motion);
  const ink = '#151f36';
  const gold = '#ffcc65';
  return (
    <Svg width={size} height={size} viewBox="0 0 300 300">
      <Defs>
        <LinearGradient id={'bean' + id} x2="35%" y2="100%">
          <Stop stopColor="#ffab6e" />
          <Stop offset="0.55" stopColor="#e86649" />
          <Stop offset="1" stopColor="#b43c3f" />
        </LinearGradient>
        <LinearGradient id={'cap' + id} x2="0%" y2="100%">
          <Stop stopColor="#609cff" />
          <Stop offset="1" stopColor="#2451b2" />
        </LinearGradient>
      </Defs>
      <Circle cx="150" cy="151" r="132" fill="#163449" />
      <Circle cx="150" cy="151" r="120" fill="#205061" stroke="#37727a" strokeWidth="2" />
      <Ellipse cx="151" cy="268" rx="78" ry="9" fill={ink} opacity={0.6} />
      <Path d="M40 94l4 10 9 3-9 3-4 10-3-10-10-3 10-3ZM252 141l4 11 10 4-10 3-4 12-4-12-10-3 10-4Z" fill="#ffdb80" />
      <G stroke={ink} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
        {/* Boots and the arm resting on his hip. */}
        <Path d="M111 235l-3 13q-20 0-20 15 0 5 32 3l7-26 M171 240l3 26q39 2 39-4 0-14-21-14l-4-18" fill="#263958" />
        <Path d="M96 257l7-3m91-1 7 3" stroke="#6c89ac" strokeWidth="3" />
        <Path d="M212 169q44 16 12 52l-19-8" fill="#2856a3" />
        <Path d="M105 78C150 41 221 70 230 140C242 229 160 266 99 240C60 223 57 177 94 159C113 149 91 140 85 124Q77 99 105 78Z"
          fill={'url(#bean' + id + ')'} />
        <Path d="M209 104C245 200 153 258 77 211C110 280 276 232 209 104Z" fill="#972c3b" opacity={0.52} stroke="none" />
        <Path d="M117 151Q118 166 99 174Q89 179 90 192" stroke="#ffac79" strokeWidth="7" fill="none" />
        <Path d="M83 213Q144 238 220 185L218 207Q170 269 100 241Z" fill="#285cb5" />
        <Path d="M165 214l18-11 20 2q7 24-9 37-24-4-29-28Z" fill={gold} strokeWidth="4" />
        <Path d="M210 204q7-10 14-2 12 1 8 13-4 14-18 12-13-1-9-12Z" fill="#fff0d5" strokeWidth="4" />
        <Path d="M105 108q11-9 23-4m41 7q13-6 23 5" fill="none" />
        <Path d="M135 157Q152 162 168 151Q163 176 147 171Q139 169 135 157Z" fill={ink} strokeWidth="3" />
      </G>
      <Star x={186} y={220} size={11} color="#aa5b23" />
      {[122, 183].map((x) => (
        <G key={x} transform={`translate(${x} ${x === 122 ? 129 : 136})`}>
          <Ellipse cx={x === 122 ? -6 : 9} cy="18" rx="12" ry="5" fill="#ff9881" />
          {blink ? <Path d="M-10 1q10 7 20 0" fill="none" stroke={ink} strokeWidth="5" strokeLinecap="round" /> : <>
            <Ellipse rx="11" ry="15" fill={ink} />
            <Circle cx="-3" cy="-6" r="4" fill="white" />
            <Circle cx="3" cy="6" r="2" fill="#97bcf1" />
          </>}
        </G>
      ))}
      {/* A tilted version of the precinct cap, sized for a very small officer. */}
      <G transform="rotate(10 155 77)" stroke={ink} strokeLinejoin="round" strokeWidth="5">
        <Path d="M94 77L77 49Q73 41 84 36L147 10Q155 7 163 10L232 36Q241 40 236 50L219 79Z" fill={'url(#cap' + id + ')'} />
        <Path d="M86 44L154 17L225 42" fill="none" stroke="#92c5ff" strokeWidth="4" />
        <Path d="M91 66Q155 51 222 66L218 86H94Z" fill="#163874" />
        <Path d="M95 73Q154 60 216 73" fill="none" stroke={gold} strokeWidth="4" />
        <Path d="M94 80Q154 68 218 80Q193 104 130 99Q79 96 94 80Z" fill="#294874" />
        <Path d="M134 36L154 28L175 36Q175 60 154 66Q135 60 134 36Z" fill={gold} strokeWidth="3" />
        <Star x={154} y={46} size={12} color="#a76121" />
        <Star x={154} y={44} size={10} color="#fff4b5" />
      </G>
      {/* Cord, handset and glove. */}
      <G stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <Path d="M91 205C70 246 37 222 53 216C67 212 73 246 48 238Q33 233 35 219" fill="none" />
        <Path d="M52 128Q73 107 87 119L99 140Q103 148 93 153L78 157Q76 174 91 184L103 174Q110 168 116 175L131 195Q138 206 117 213C85 225 29 156 52 128Z" fill="#32b392" />
        <Path d="M57 134Q68 121 80 123M98 191L109 182" fill="none" stroke="#b6ffde" strokeWidth="5" />
        <Path d="M52 152Q64 141 71 151Q79 150 80 159Q89 167 78 176Q58 192 48 174Q40 162 52 152Z" fill="#fff0d5" strokeWidth="4" />
        <Path d="M61 160l10-9M70 168l10-8" strokeWidth="3" />
      </G>
    </Svg>
  );
}
