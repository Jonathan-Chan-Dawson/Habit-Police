import { Image,View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { Portrait as Face } from '@/services/precinct';
import { Star } from './symbols';
const dark = '#192037';
function Eyes({
  x = 50,
  y = 55,
  spacing = 16,
  glasses = false,
}: {
  x?: number;
  y?: number;
  spacing?: number;
  glasses?: boolean;
}) {
  return (
    <G>
      {glasses && <Path d={`M${x - 16} ${y}h32`} stroke={dark} strokeWidth="4" />}
      {[-spacing, spacing].map((dx) => (
        <G key={dx}>
          {glasses && <Circle cx={x + dx} cy={y} r="13" fill="#fff6cd" stroke={dark} strokeWidth="3" />}
          <Ellipse cx={x + dx} cy={y} rx="5" ry="7" fill={dark} />
          <Circle cx={x + dx + 1} cy={y - 3} r="2" fill="white" />
        </G>
      ))}
    </G>
  );
}
function Character({ face }: { face: Face }) {
  switch (face) {
    case 'later':
      return (
        <>
          <Circle cx="70" cy="57" r="28" fill="#9f4744" stroke={dark} strokeWidth="3" />
          <Path
            d="M48 54Q65 17 88 45Q102 72 68 74Q51 59 71 49Q84 51 76 61"
            fill="none"
            stroke="#ec8851"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <Path
            d="M14 74Q0 30 37 30Q64 30 58 68Q60 78 90 77Q99 91 67 91H23Q1 91 14 74Z"
            fill="#ffc16d"
            stroke={dark}
            strokeWidth="3"
          />
          <Path d="M19 38L13 19M47 38L53 19" stroke="#ffba67" strokeWidth="5" />
          <Circle cx="13" cy="18" r="7" fill="#ffa755" />
          <Circle cx="53" cy="18" r="7" fill="#ffa755" />
          <Eyes x={35} spacing={14} glasses />
          <Path d="M29 74q6-6 12 0" fill="none" stroke={dark} strokeWidth="3" />
          <Path d="M20 83L39 91L55 80" fill="#d04f42" />
        </>
      );
    case 'snooze':
      return (
        <>
          {[22, 78].map((x) => (
            <Circle key={x} cx={x} cy="24" r="17" fill="#ffbe45" stroke={dark} strokeWidth="3" />
          ))}
          <Circle cx="50" cy="55" r="39" fill="#ef5c62" stroke={dark} strokeWidth="3" />
          <Circle cx="50" cy="55" r="31" fill="#fff1cc" />
          <Path d="M50 28v10l8-5" stroke={dark} strokeWidth="4" fill="none" />
          <Path d="M16 47L5 40L8 62L17 56M18 42Q50 50 82 42V64Q50 70 18 64" fill="#313049" />
          <Path d="M28 55q6 7 12 0M60 55q6 7 12 0" stroke="white" strokeWidth="3" fill="none" />
          <Circle cx="50" cy="74" r="5" fill={dark} />
        </>
      );
    case 'cloud':
      return (
        <>
          <Path
            d="M24 82C-5 82 -2 43 18 43C21 8 69 5 75 39C105 35 105 82 80 82Z"
            fill="#c8c5ff"
            stroke={dark}
            strokeWidth="3"
          />
          <Path
            d="M25 42Q28 24 46 24"
            stroke="white"
            strokeWidth="6"
            strokeLinecap="round"
            fill="none"
          />
          <Eyes y={57} />
          <Ellipse cx="50" cy="70" rx="5" ry="6" fill={dark} />
          <Star size={12} x={82} y={19} color="#ffdb5e" />
        </>
      );
    case 'scroll':
      return (
        <>
          <Rect
            x="19"
            y="18"
            width="62"
            height="75"
            rx="14"
            fill="#ac98fc"
            stroke={dark}
            strokeWidth="4"
          />
          <Eyes />
          <Path d="M6 37L27 25L32 6H70L76 25L96 37ZM31 73Q50 57 69 73Q50 80 31 73" fill={dark} />
        </>
      );
    case 'books':
      return (
        <>
          <Path
            d="M13 14L34 27Q50 21 66 27L87 14V62Q84 94 50 94Q16 94 13 62Z"
            fill="#b77652"
            stroke={dark}
            strokeWidth="3"
          />
          <Ellipse cx="50" cy="55" rx="34" ry="24" fill="#ffe1aa" />
          <Eyes glasses y={52} />
          <Path d="M44 64H56L50 72Z" fill="#f49027" />
          <Path d="M16 74L50 82L84 74V91L50 99L16 91Z" fill="#4bbd92" stroke={dark} strokeWidth="3" />
          <Path d="M50 84V97" stroke="#aaf8d5" strokeWidth="3" />
        </>
      );
    default: {
      const bear = face === 'strong',
        fox = face === 'focus';
      const fur = bear ? '#d48d56' : fox ? '#ff9444' : '#9585ec';
      return (
        <>
          {bear ? (
            [22, 78].map((x) => (
              <Circle key={x} cx={x} cy="30" r="16" fill={fur} stroke={dark} strokeWidth="3" />
            ))
          ) : (
            <Path
              d="M12 55L9 10Q12 4 40 28H60Q88 4 91 10L88 55"
              fill={fur}
              stroke={dark}
              strokeWidth="3"
            />
          )}
          <Path
            d="M11 53Q12 24 50 24Q88 24 89 53L96 67Q86 88 50 89Q14 88 4 67Z"
            fill={fur}
            stroke={dark}
            strokeWidth="3"
          />
          <Path d="M10 62Q32 57 50 69Q68 57 90 62Q81 87 50 87Q19 87 10 62" fill="#fff0c9" />
          <Eyes y={54} spacing={19} />
          <Path d="M44 64Q50 60 56 64L50 70Z" fill={dark} />
          <Path d="M42 72Q50 80 58 72" stroke={dark} strokeWidth="3" fill="none" />
          {fox ? (
            <>
              <Path
                d="M11 39L20 24L52 14L82 24L89 39Q50 33 11 39"
                fill="#258a86"
                stroke={dark}
                strokeWidth="3"
              />
              <Star size={11} x={50} y={27} color="#ffdc61" />
              <Path d="M19 81L53 89L76 81L68 98H28Z" fill="#42bcac" />
            </>
          ) : bear ? (
            <Path d="M12 32H88V44H12Z" fill="#f65e4e" />
          ) : (
            <>
              <Path d="M9 59C2 0 98 0 91 59" fill="none" stroke="#ffcc53" strokeWidth="7" />
              {[10, 90].map((x) => (
                <Rect
                  key={x}
                  x={x - 8}
                  y="43"
                  width="16"
                  height="28"
                  rx="7"
                  fill="#ffc456"
                  stroke={dark}
                  strokeWidth="3"
                />
              ))}
            </>
          )}
        </>
      );
    }
  }
}
export function Portrait({ face, size = 76 }: { face: Face; size?: number }) {
  const mugshots: Partial<Record<Face, number>> = {
    'mugshot-raccoon': require('@/assets/images/portraits/raccoon.jpg'),
    'mugshot-sloth': require('@/assets/images/portraits/sloth.jpg'),
    'mugshot-cat': require('@/assets/images/portraits/cat.jpg'),
    'mugshot-rabbit': require('@/assets/images/portraits/rabbit.jpg'),
    'academy-raccoon': require('@/assets/images/portraits/academy-raccoon.jpg'),
    'academy-sloth': require('@/assets/images/portraits/academy-sloth.jpg'),
    'academy-cat': require('@/assets/images/portraits/academy-cat.jpg'),
    'academy-rabbit': require('@/assets/images/portraits/academy-rabbit.jpg'),
  };
  if (mugshots[face]) {
    // Crop the stock number off the artwork. Each record has its own ID.
    return <View style={{width:size,height:size,borderRadius:size*.14,overflow:'hidden',alignItems:'center'}}>
      <Image source={mugshots[face]} resizeMode="cover" style={{ width:size*1.24,height:size*1.24,marginTop:-size*.03 }} />
    </View>;
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Character face={face} />
    </Svg>
  );
}
