import { useCallback, useEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { View } from '@/components/themed';
import { HotlineBean } from '@/components/art/hotline-bean';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
import { colors, habitColors, palette } from '@/constants/precinct';
import { useOpenChat } from '../chat/chat-screen';
import { useSession } from '../session';
import { hotlineProgress, ranks } from './hotline-ranks';

export function Hotline() {
  const { encounters: { book, rememberRank }, shift, motion, preferences, setPanel, appearance } = useSession();
  const openChat = useOpenChat();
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
      <View style={row}>
        <Icon name="phone" color={radio} size={17} />
        <Label weight="heavy" size={14} color={radio} style={{ letterSpacing: 1.6 }}>OFFICER HOTLINE</Label>
      </View>
      <View style={[center, { gap: 4, width: '100%' }]}>
        <Button silent accessibilityLabel={'Officer Bean, ' + rank.look + (animate ? '. Replay entrance' : '')}
          accessibilityRole={animate ? 'button' : 'image'} disabled={!animate}
          onPress={() => { setPreview(undefined); setTake(n => n + 1); }}>
          <HotlineBean key={selected + '-' + take} width={size} level={selected}
            motion={animate} debut={take > 0 && selected === 0} onLand={landed} />
        </Button>
        <View style={[row, { gap: 6, maxWidth: '100%' }]}>
          <Button accessibilityLabel="Preview previous rank" onPress={() => browse(-1)}
            style={[center, { width: 44, borderRadius: 22, backgroundColor: radio + '18' }]}>
            <View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="right" size={20} color={radio}/></View>
          </Button>
          <View style={[center, { width: 190, flexShrink: 1 }]}>
            <Label weight="heavy" size={compact ? 16 : 19} style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">
              {'0' + selected + ' · ' + rank.name}
            </Label>
            <View style={[row, { gap: 5, marginTop: 7 }]}>
              {ranks.map((r,i) => <View key={r.name} style={{ width: i === selected ? 16 : 6, height: 6,
                borderRadius: 3, backgroundColor: i === selected ? radio : i <= level ? radio + '99' : colors.muted + '55' }}/>)}
            </View>
          </View>
          <Button accessibilityLabel="Preview next rank" onPress={() => browse(1)}
            style={[center, { width: 44, borderRadius: 22, backgroundColor: radio + '18' }]}>
            <Icon name="right" size={20} color={radio}/>
          </Button>
        </View>
        <Label size={13} weight="bold" color={colors.muted} style={{ textAlign: 'center' }}>
          {playing ? 'Officer Bean speaking…' : status}
        </Label>
      </View>
      {funny && <View style={[center, { minHeight: compact ? 62 : 78, width: '100%', maxWidth: 340, paddingHorizontal: 6 }]}>
        <Label weight="heavy" size={compact ? 16 : 19} style={{ textAlign: 'center' }}>
          {playing ? '“Please hold. I’m under the phone.”' : '“' + rank.line + '”'}
        </Label>
      </View>}
      <View style={[center, { gap: compact ? 3 : 9, width: '100%' }]}>
        <Label size={13} color={colors.muted} style={{ textAlign: 'center' }}>
          Calls aren’t available yet. Microphone off.
        </Label>
        <Button style={[row, center, { paddingHorizontal: 24, borderRadius: 24, backgroundColor: radio }]} onPress={openChat}>
          <Icon name="ask" color={colors.ink} size={18}/>
          <Label weight="heavy" color={colors.ink}>Chat with Bean</Label>
        </Button>
        <Button style={{ paddingHorizontal: 24 }} onPress={() => setPanel(undefined)}>
          <Label weight="heavy" color={radio}>Return to HQ</Label>
        </Button>
      </View>
    </View>
  );
}
