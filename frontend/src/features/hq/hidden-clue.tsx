import { useEffect, useState } from 'react';
import { Animated, Platform, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { Button, Label, center } from '@/components/ui';
import { HabitBadge, habitIndex } from '../characters/habits';
import { CasePortrait } from '../characters/identity';
import type { Visit } from './visitors';

const paper = '#fff0ca',
  ink = '#10213c',
  gold = '#ffca51',
  red = '#fc7582',
  blue = '#80c4ff',
  mint = '#76dfc2';

// Miniature desk props share a 56-unit artboard and a dark outline for legibility.
export function Prop({ visit }: { visit: Pick<Visit, 'guest' | 'entrance' | 'accent'> }) {
  const { guest, entrance, accent } = visit;
  const index = habitIndex(guest.habit);
  if (entrance === 'Photo')
    return (
      <View style={{ padding: 3, paddingBottom: 8, backgroundColor: paper }}>
        <CasePortrait member={guest} size={38} />
      </View>
    );
  if (entrance === 'Badge' && index >= 0) return <HabitBadge index={index} size={46} />;
  function art() {
    switch (entrance) {
      case 'Letter':
        return (
          <>
            <Rect x={4} y={12} width={48} height={33} rx={5} fill={paper} />
            <Path d="M6 42L27 26L49 42M5 15L28 32L51 15" fill="#ffdc98" />
            <Circle cx={28} cy={30} r={7} fill={red} />
          </>
        );
      case 'Banana':
        return (
          <>
            <Path d="M4 33Q27 42 34 9L41 10Q51 49 8 47Z" fill={gold} />
            <Path d="M9 38Q33 43 38 17" fill="none" stroke="#e89a2e" />
            <Path d="M37 10l2 -5h5" stroke={gold} />
          </>
        );
      case 'Crumbs':
        return (
          <>
            <Path d="M42 29Q26 55 7 35Q-3 8 26 7Q23 15 32 16Q28 27 42 29" fill="#f8b45e" />
            {[
              [14, 18],
              [19, 32],
              [28, 37],
              [10, 28],
              [44, 15],
              [50, 8],
              [47, 38],
            ].map(([cx, cy], i) => (
              <Circle
                key={i}
                cx={cx}
                cy={cy}
                r={i < 4 ? 3 : 2.5}
                fill={i < 4 ? '#754028' : gold}
                stroke="none"
              />
            ))}
          </>
        );
      case 'Tracks':
        return (
          <>
            {[
              [13, 41],
              [36, 30],
              [21, 12],
            ].map(([x, y], i) => (
              <G
                key={i}
                transform={'translate(' + x + ' ' + y + ') rotate(25)'}
                fill={paper}
                strokeWidth={1}
              >
                <Path d="M-8 5Q0 -12 8 5Q8 10 0 8Q-8 10 -8 5" />
                {[-7, 0, 7].map((n) => (
                  <Circle key={n} cx={n} cy={n ? -4 : -8} r={3.5} />
                ))}
              </G>
            ))}
          </>
        );
      case 'Coffee':
        return (
          <>
            <Path d="M39 21Q59 20 45 36H35" fill="none" stroke={paper} strokeWidth={5} />
            <Path d="M6 17H41L38 38Q23 53 9 38Z" fill={mint} />
            <Path d="M16 11l2 -6M27 11l2 -6M6 47H43" stroke={paper} />
            <Path d="M18 26q5 -6 6 0q6 -6 6 0l-6 8Z" fill={red} stroke="none" />
          </>
        );
      case 'Radio':
        return (
          <>
            <Path d="M15 19V4" stroke={blue} strokeWidth={5} />
            <Rect x={9} y={14} width={31} height={38} rx={6} fill={blue} />
            <Path d="M16 24h17M16 30h17M16 36h17" />
            <Circle cx={25} cy={44} r={3} />
            <Path d="M39 5q9 5 8 13M35 10l6 4" fill="none" stroke={gold} />
          </>
        );
      case 'Key':
        return (
          <>
            <Path d="M27 22L5 41L14 51L20 45L17 41L22 37L26 41L35 29" fill={gold} />
            <Circle cx={37} cy={18} r={15} fill={gold} />
            <Circle cx={39} cy={16} r={5} />
          </>
        );
      case 'Note':
        return (
          <>
            <Path d="M7 7H48V35L35 49H7Z" fill={gold} />
            <Path d="M35 48V35H47M15 21h24M15 29h12" fill={paper} />
            <Rect x={18} y={3} width={20} height={9} fill={mint} stroke="none" />
          </>
        );
      case 'Pencil':
        return (
          <>
            <Path d="M5 50L10 34L39 5L51 17L22 46Z" fill={gold} />
            <Path d="M9 35L21 46L5 50Z" fill={paper} />
            <Path d="M34 10L41 3L53 15L46 22Z" fill={red} />
          </>
        );
      case 'Ticket':
        return (
          <>
            <Path d="M4 12H52V22Q42 28 52 34V44H4V34Q14 28 4 22Z" fill={red} />
            <Path d="M36 17V39" strokeDasharray="3 4" />
            <Path d="M21 18l3 7h7l-6 5 2 7-6-4-6 4 2-7-6-5h7Z" fill={paper} stroke="none" />
          </>
        );
      case 'Donut':
        return (
          <>
            <Circle cx={27} cy={29} r={22} fill={gold} />
            <Circle cx={27} cy={26} r={18} stroke={red} strokeWidth={6} fill={red} />
            <Circle cx={27} cy={26} r={7} />
            <Path d="M13 19l4 2M32 12l4 3M38 34l-3 3M18 38l4 -1M41 22l-2 3" stroke={paper} />
          </>
        );
      case 'Print':
        return (
          <Path
            d="M7 29C6 1 47 0 47 26M12 39C20 32 9 16 27 15Q43 14 41 40M18 45C26 36 17 22 28 22Q34 22 34 32T41 48M25 49Q30 41 28 29M31 46L34 51"
            stroke={mint}
            fill="none"
          />
        );
      case 'Plane':
        return (
          <Path d="M4 19L52 6L38 49L25 34L16 42L17 27L46 10L22 30L25 34L17 27Z" fill={paper} />
        );
      case 'Bandage':
        return (
          <>
            <Rect x={3} y={17} width={50} height={22} rx={11} fill={paper} />
            <Rect x={19} y={19} width={18} height={18} rx={4} stroke="none" fill={red} />
            <Path d="M23 28h10M28 23v10" stroke={paper} />
          </>
        );
      case 'Lens':
        return (
          <>
            <Path d="M31 32l17 16" stroke={gold} strokeWidth={9} />
            <Circle cx={21} cy={21} r={16} fill={blue} stroke={paper} strokeWidth={5} />
            <Path d="M13 20q1 -7 7 -8" stroke="white" fill="none" />
          </>
        );
      case 'Dice':
        return (
          <>
            <Rect x={8} y={8} width={40} height={40} rx={10} fill={paper} />
            {[17, 39].map((n) => (
              <G key={n}>
                <Circle cx={17} cy={n} r={3} />
                <Circle cx={39} cy={n} r={3} />
              </G>
            ))}
            <Circle cx={28} cy={28} r={5} fill={red} stroke="none" />
          </>
        );
      case 'Leaf':
        return (
          <>
            <Path d="M10 42Q-1 12 47 5Q50 47 10 42" fill={mint} />
            <Path d="M5 50L37 16M22 32V21M23 31H34" stroke="#23685f" fill="none" />
          </>
        );
      case 'Bolt':
        return (
          <>
            <Path d="M6 46L29 20L38 29L15 54Z" fill={blue} />
            <Path d="M18 18L33 3L49 6L53 21L38 36Z" fill={paper} />
            <Path d="M31 23l10 -10M15 39l7 5M21 32l8 5" />
          </>
        );
      case 'Stamp':
        return (
          <>
            <Rect x={10} y={6} width={35} height={44} fill={paper} strokeDasharray="2 5" />
            <Rect x={15} y={11} width={25} height={30} fill={mint} stroke="none" />
            <Path d="M15 39l11 -17 8 10 6 -8v15" fill={blue} />
            <Circle cx={33} cy={18} r={4} fill={gold} stroke="none" />
          </>
        );
      case 'Balloon':
        return (
          <>
            <Path d="M26 34q9 9 -3 17" stroke={paper} fill="none" />
            <Path d="M23 39L27 34C0 21 15 4 27 4C45 4 50 25 29 34L33 39Z" fill={red} />
            <Path d="M19 17l4 -5" stroke="white" />
          </>
        );
      default:
        return <Path d="M28 5L48 14Q48 40 28 51Q8 40 8 14Z" fill={accent} />;
    }
  }
  return (
    <Svg width={50} height={50} viewBox="0 0 56 56">
      <G stroke={ink} fill={ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
        {art()}
      </G>
    </Svg>
  );
}

export function HiddenClue({
  visit,
  motion,
  compact,
}: {
  visit: Visit;
  motion: boolean;
  compact: boolean;
}) {
  const [progress] = useState(() => new Animated.Value(motion ? 0 : 1));
  const left = visit.spot < 2;
  const bottom = !compact && visit.spot % 2 === 1;
  useEffect(() => {
    if (!motion) {
      progress.setValue(1);
      return;
    }
    const anim = Animated.spring(progress, {
      toValue: 1,
      delay: 260,
      friction: 6,
      useNativeDriver: Platform.OS !== 'web',
    });
    anim.start();
    return () => anim.stop();
  }, [progress, motion]);
  return (
    <Button
      silent
      accessibilityLabel={'Inspect ' + visit.entrance + ' · ' + visit.guest.name}
      onPress={visit.enter}
      style={[
        center,
        {
          position: 'absolute',
          zIndex: 4,
          [left ? 'left' : 'right']: 0,
          [bottom ? 'bottom' : 'top']: bottom ? -7 : 0,
          width: 60,
          height: 54,
        },
      ]}
    >
      <Animated.View
        style={{
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [bottom ? 15 : -16, 0],
              }),
            },
            { rotate: left ? '-13deg' : '13deg' },
          ],
        }}
      >
        <Prop visit={visit} />
        <View
          style={[
            center,
            {
              position: 'absolute',
              top: -2,
              right: -5,
              width: 20,
              height: 20,
              borderRadius: 10,
              backgroundColor: visit.accent,
            },
          ]}
        >
          <Label color={ink} size={14} weight="heavy">
            ?
          </Label>
        </View>
      </Animated.View>
    </Button>
  );
}
