import { useCallback, useEffect, useState } from 'react';
import { Animated, Platform, useWindowDimensions } from 'react-native';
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
  const { level, remaining } = hotlineProgress(shift.journal, book?.chatDays ?? [], shift.day, book?.hotline);
  const [preview, setPreview] = useState<number>();
  const funny = preferences.humor !== 'Off';
  const animate = motion && funny;
  const [take, setTake] = useState(book?.hotline === undefined && animate ? 1 : 0);
  const [finished, finish] = useState(0);
  const landed = useCallback(() => finish(take), [take]);
  const playing = animate && take > finished;
  const selected = preview ?? (playing ? 0 : level);
  const rank = ranks[selected];
  const browsing = preview !== undefined && preview !== level;
  const ready = !!book;
  useEffect(() => {
    if (ready) rememberRank(level);
  }, [level, ready, rememberRank]);
  function browse(delta: number) {
    finish(0);
    setTake(0);
    setPreview((selected + delta + ranks.length) % ranks.length);
  }
  const status = browsing ? (selected > level ? 'Preview · ' + rank.days + (rank.days === 1 ? ' active day' : ' active days') : 'Unlocked · Preview')
    : remaining ? 'Chat or check in · ' + remaining + (remaining === 1 ? ' day' : ' days') + ' to next rank'
    : 'All ranks unlocked';
  return (
    <View style={[center, { flexGrow: 1, gap: compact ? 5 : 15, borderRadius: 28, padding: compact ? 8 : 14,
      backgroundColor: appearance.minimal ? palette.hq.panel : '#112938' }]}>
      <Label weight="heavy" size={14} color={radio} style={{ letterSpacing: 1.6 }}>OFFICER BEAN</Label>
      <View style={[center, { gap: 4, width: '100%' }]}>
        <Button silent accessibilityLabel={'Officer Bean, ' + rank.look + (animate ? '. Replay entrance' : '')}
          accessibilityRole={animate ? 'button' : 'image'} disabled={!animate}
          onPress={() => { setPreview(undefined); setTake(n => n + 1); }}>
          <HotlineBean key={selected + '-' + take} width={size} level={selected}
            motion={animate} debut={playing} onLand={landed} />
        </Button>
        <VoiceLine key={selected + '-' + take + '-' + playing} color={radio} motion={animate} />
        {funny && <View style={[center, { minHeight: compact ? 62 : 78, width: '100%', maxWidth: 340, paddingHorizontal: 6 }]}>
          <Label weight="heavy" size={compact ? 16 : 19} style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">
            {playing ? '“Please hold. I’m under the phone.”' : '“' + rank.line + '”'}
          </Label>
        </View>}
        <View style={[row, { gap: 6, maxWidth: '100%' }]}>
          <Button accessibilityLabel="Preview previous rank" onPress={() => browse(-1)}
            style={[center, { width: 44 }]}>
            <View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="right" size={20} color={radio}/></View>
          </Button>
          <View style={[center, { width: 143, flexShrink: 1 }]}>
            <Label weight="heavy" size={15} color={radio} style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">
              {'0' + selected + ' · ' + rank.name}
            </Label>
          </View>
          <Button accessibilityLabel="Preview next rank" onPress={() => browse(1)}
            style={[center, { width: 44 }]}>
            <Icon name="right" size={20} color={radio}/>
          </Button>
        </View>
        <Label size={13} weight="bold" color={colors.muted} style={{ textAlign: 'center' }}>
          {playing ? 'Officer Bean speaking…' : status}
        </Label>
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
