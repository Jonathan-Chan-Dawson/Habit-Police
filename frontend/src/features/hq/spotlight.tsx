import { useEffect, useState } from 'react';
import { Animated, Platform } from 'react-native';
import Svg, { Circle, Path, G } from 'react-native-svg';
import { Star } from '@/components/art/symbols';

export function Spotlight({
  tint,
  height,
  motion,
  wide = false,
}: {
  tint: string;
  height: number;
  motion: boolean;
  wide?: boolean;
}) {
  const [pulse] = useState(() => new Animated.Value(motion ? 0 : 1));
  useEffect(() => {
    if (!motion) {
      pulse.setValue(1);
      return;
    }
    const animation = Animated.spring(pulse, {
      toValue: 1,
      friction: 6,
      tension: 125,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [motion, pulse]);
  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      style={{
        position: 'absolute',
        alignSelf: 'center',
        width: wide ? '116%' : '125%',
        height,
        transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.66, 1] }) }],
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 320 160" preserveAspectRatio="none">
        <Circle cx="160" cy="81" r="75" fill={tint} opacity={0.09} />
        {[false, true].map((flip) => (
          <G key={String(flip)} transform={flip ? 'translate(320 0) scale(-1 1)' : undefined}>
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
          </G>
        ))}
      </Svg>
    </Animated.View>
  );
}
