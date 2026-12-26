import { useEffect, useState } from 'react';
import { Animated, Easing, Platform } from 'react-native';
import Svg, { Circle, Path, G } from 'react-native-svg';
import { Star } from '@/components/art/symbols';

export function Spotlight({
  tint,
  height,
  motion,
  wide = false,
  burst = false,
}: {
  tint: string;
  height: number;
  motion: boolean;
  wide?: boolean;
  burst?: boolean;
}) {
  const [pulse] = useState(() => new Animated.Value(motion ? 0 : 1));
  useEffect(() => {
    if (!motion) {
      pulse.setValue(1);
      return;
    }
    const useNativeDriver = Platform.OS !== 'web';
    // Tap milestones scatter once. Visitor spotlights stay behind the characters.
    const animation = burst
      ? Animated.timing(pulse, {
          toValue: 1,
          duration: 680,
          easing: Easing.out(Easing.quad),
          useNativeDriver,
        })
      : Animated.spring(pulse, { toValue: 1, friction: 6, tension: 125, useNativeDriver });
    animation.start();
    return () => animation.stop();
  }, [burst, motion, pulse]);
  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      style={{
        position: 'absolute',
        alignSelf: 'center',
        width: wide ? '116%' : '125%',
        height,
        opacity: burst
          ? pulse.interpolate({ inputRange: [0, 0.08, 0.68, 1], outputRange: [0, 1, 1, 0] })
          : 1,
        transform: [
          { translateY: burst ? Animated.multiply(pulse, -height * 0.09) : 0 },
          { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.66, 1] }) },
        ],
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 320 160" preserveAspectRatio="none">
        {!burst && <Circle cx="160" cy="81" r="75" fill={tint} opacity={0.09} />}
        {[false, true].map((flip) => (
          <G key={String(flip)} transform={flip ? 'translate(320 0) scale(-1 1)' : undefined}>
            {burst ? (
              <>
                <Star x={35} y={59} size={10} color="#ffce55" />
                <Star x={76} y={26} size={6} color="#fff0bb" />
                <Star x={17} y={90} size={5} color={tint} />
                <Circle cx={54} cy={39} r={2.5} fill={tint} />
                <Circle cx={53} cy={81} r={3} fill="#ffe19b" />
              </>
            ) : (
              <>
                <Path
                  d="M158 96L24 56L38 38ZM158 96L56 11L85 6ZM158 96L15 103L11 86Z"
                  fill={tint}
                  opacity={0.14}
                />
                <Star x={37} y={49} size={8} color={tint} />
                <Star x={72} y={17} size={4} color="#fff0bb" />
                <Path
                  d="M11 74l10 2M56 23l4 5M94 12l2 6"
                  stroke={tint}
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </>
            )}
          </G>
        ))}
      </Svg>
    </Animated.View>
  );
}
