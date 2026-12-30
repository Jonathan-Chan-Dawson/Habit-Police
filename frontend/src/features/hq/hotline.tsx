import { useCallback, useEffect, useState } from 'react';
import { Animated, Platform, Pressable, useWindowDimensions } from 'react-native';
import { View } from '@/components/themed';
import { HotlineBean } from '@/components/art/hotline-bean';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
import { colors, habitColors, palette } from '@/constants/precinct';
import { useSession } from '../session';
import { hotlineProgress, ranks } from './hotline-ranks';

// A short caption cue, never a microphone or an audio level meter.
function VoiceLine({ color, motion }: { color: string; motion: boolean }) {
  const [beat] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!motion) return;
    const speak = Animated.timing(beat, {
      toValue: 1, duration: 1650, useNativeDriver: Platform.OS !== 'web',
    });
    speak.start();
    return () => speak.stop();
  }, [beat, motion]);
  return (
    <View aria-hidden style={[row, { gap: 4, height: 30 }]}>
      {[5, 10, 17, 9, 23, 14, 8, 20, 11, 6, 12, 5].map((height, i) =>
        <Animated.View key={i} style={{ width: 3, borderRadius: 2, height, backgroundColor: color,
          transform: motion ? [{ scaleY: beat.interpolate({
            inputRange: [0,.1,.18,.27,.4,.54,.6,.7,.79,.84,.92,1],
            outputRange: i % 2 ? [.5,1.3,.6,1,.4,1.5,.5,1,.4,1,.6,.48] : [.5,.4,1.1,.3,1,.4,1.1,.4,1.2,.5,.8,.48],
          }) }] : [] }} />)}
    </View>
  );
}

export function Hotline() {
  const { encounters: { book, rememberRank }, shift, motion, preferences, setPanel, appearance } = useSession();
  const { height, width } = useWindowDimensions();
  const compact = height < 700 || width < 350;
  const size = Math.max(140, Math.min(360, width - 70, height * (compact ? .36 : .43)));
  const radio = appearance.minimal ? colors.blue : habitColors.academy;
  const { level } = hotlineProgress(shift.journal, book?.chatDays ?? [], shift.day, book?.hotline);
  const funny = preferences.humor !== 'Off';
  const animate = motion && funny;
  const [entering, setEntering] = useState(animate);
  const landed = useCallback(() => setEntering(false), []);
  const playing = animate && entering;
  const [tilt] = useState(() => new Animated.Value(0));
  function nudge() {
    tilt.setValue(0);
    Animated.timing(tilt, { toValue: 1, duration: 245, useNativeDriver: Platform.OS !== 'web' }).start();
  }
  const rank = ranks[level];
  const ready = !!book;
  useEffect(() => {
    if (ready) rememberRank(level);
  }, [level, ready, rememberRank]);
  return (
    <View style={[center, { flexGrow: 1, gap: compact ? 5 : 15, borderRadius: 28, padding: compact ? 8 : 14,
      backgroundColor: appearance.minimal ? palette.hq.panel : '#112938' }]}>
      <Label weight="heavy" size={14} color={radio} style={{ letterSpacing: 1.6 }}>OFFICER BEAN</Label>
      <View style={[center, { gap: 4, width: '100%' }]}>
        <View accessible={!animate || playing} accessibilityRole="image" accessibilityLabel={'Officer Bean, ' + rank.look}>
          <Animated.View style={{ transform: animate ? [{ rotate: tilt.interpolate({
            inputRange: [0, .28, .65, 1], outputRange: ['0deg', '-5deg', '3deg', '0deg'],
          }) }] : [] }}>
            <HotlineBean width={size} level={level} motion={animate} debut={playing} onLand={landed} />
          </Animated.View>
          {animate && !playing && (
            <Pressable accessibilityRole="button" accessibilityLabel={'Nudge Officer Bean, ' + rank.look}
              onPress={nudge} style={{ position: 'absolute', bottom: '10%', alignSelf: 'center',
                width: size * .35, height: size * .38 }} />
          )}
        </View>
        <VoiceLine key={String(playing)} color={radio} motion={animate} />
        {funny && <View style={[center, { minHeight: compact ? 62 : 78, width: '100%', maxWidth: 340, paddingHorizontal: 6 }]}>
          <Label weight="heavy" size={compact ? 16 : 19} style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">
            {playing ? '“Please hold. I’m under the phone.”' : '“' + rank.line + '”'}
          </Label>
        </View>}
      </View>
      <View style={[center, { gap: compact ? 3 : 9, width: '100%' }]}>
        <Button style={[row, center, { paddingHorizontal: 24, borderRadius: 24, backgroundColor: radio + '18' }]}
          onPress={() => setPanel(undefined)}>
          <Icon name="back" color={radio} size={18}/>
          <Label weight="heavy" color={radio}>Return to HQ</Label>
        </Button>
        <Label size={12} color={colors.muted} style={{ textAlign: 'center' }}>Voice preview · Mic off</Label>
      </View>
    </View>
  );
}
