import { Image } from 'expo-image';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useId } from 'react';

// Keep the lamp and files in frame on tall phones. Fade the square artwork into
// the same navy as HQ above the briefing and below the desk.
export function Desk({ height, center }: { height: number; center?: number }) {
  const { width } = useWindowDimensions();
  const id = 'office' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const portrait = center !== undefined && width < height;
  const side = Math.min(height, width * 1.08);
  const top = Math.max(0, Math.min(height - side, (center ?? 0) - side * 0.51));
  return (
    <>
      <Image
        source={require('@/assets/images/seasons/office.webp')}
        contentFit="cover"
        contentPosition="center"
        style={[
          StyleSheet.absoluteFill,
          { opacity: center === undefined ? 0.86 : 0.8 },
          portrait && { top, height: side, bottom: undefined },
        ]}
      />
      {portrait && (
        <Svg width="100%" height={side} style={{ position: 'absolute', top }}>
          <Defs>
            <LinearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset={0} stopColor="#14233f" />
              <Stop offset={0.23} stopColor="#14233f" stopOpacity={0} />
              <Stop offset={0.73} stopColor="#14233f" stopOpacity={0} />
              <Stop offset={1} stopColor="#14233f" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      )}
    </>
  );
}
