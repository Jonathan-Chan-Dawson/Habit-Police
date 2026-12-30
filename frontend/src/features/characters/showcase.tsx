import { useState, type ReactNode } from 'react';
import { Animated, Modal, useWindowDimensions } from 'react-native';
import { ScrollView, View } from '@/components/themed';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Rect, Path, Defs, LinearGradient, Stop, Circle, G } from 'react-native-svg';
import { Button, Label, center, row } from '@/components/ui';
import { Icon, Insignia } from '@/components/art/symbols';
import { colors, habitColors } from '@/constants/precinct';
import type { Member, Recruit } from '@/services/precinct';
import { useSession } from '../session';
import { useDemoProgress } from '../academy/demo-progress';
import { RankLine, demoRank, useRevealScale } from '../academy/rank';
import { CasePortrait, usePhase } from './identity';
import { getJailCaseStage } from '../jail/mission-state';
import { QuickLog } from './quick-log';

function Scenery({ jail, alarm }: { jail: boolean; alarm: boolean }) {
  const light = alarm ? '#ff8070' : jail ? '#98c5f6' : '#ffdf92';
  return (
    <View pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
      <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={alarm ? '#551b37' : jail ? '#19243a' : '#134c56'} />
            <Stop offset=".43" stopColor={alarm ? '#ba4a48' : jail ? '#476081' : '#ebad64'} />
            <Stop offset=".68" stopColor={jail ? '#111b2c' : '#102d30'} />
          </LinearGradient>
        </Defs>
        <Rect width={400} height={800} fill="url(#sky)" />
        {jail ? (
          <G>
            {Array.from({ length: 11 }, (_, i) => (
              <Path
                key={i}
                d={'M0 ' + (65 + i * 42) + 'h400 m-350 0v42m100 0v-42m100 0v42m100 0v-42'}
                stroke="#121e36"
                strokeWidth={3}
                opacity={0.32}
                x={i % 2 ? -50 : 0}
              />
            ))}
            <Path d="M116 83H284L400 470H0Z" fill={light} opacity={0.19} />
            <Path d="M110 89L133 62H267L290 89Z" fill="#10192a" />
            <Rect x={121} y={84} width={158} height={8} rx={4} fill={light} />
            {[9, 36, 364, 391].map((x) => (
              <G key={x}>
                <Rect x={x - 7} width={14} height={515} fill="#101b2f" />
                <Rect x={x - 4} width={3} height={515} fill="#62748e" />
              </G>
            ))}
            <Path d="M0 465H400M0 58H400" stroke="#10192a" strokeWidth={16} />
          </G>
        ) : (
          <G>
            <Circle cx={200} cy={320} r={138} fill="#ffe6a4" opacity={0.54} />
            {Array.from({ length: 13 }, (_, i) => (
              <Path
                key={i}
                d="M200 300L155 -150H245Z"
                fill="#fff2ba"
                opacity={0.1}
                rotation={i * 18 - 108}
                origin="200,300"
              />
            ))}
            <Path d="M0 298L76 233L148 310L258 234L295 257L358 204L400 245V460H0Z" fill="#477878" />
            <Path d="M0 350L81 292L167 325L265 307L357 285L400 311V470H0Z" fill="#225754" />
            {[0, 1].map((i) => (
              <G key={i} transform={i ? 'translate(400 0) scale(-1 1)' : ''}>
                <Path
                  d="M3 60H59V224L31 202L3 224Z"
                  fill="#1e4346"
                  stroke="#edbc65"
                  strokeWidth={4}
                />
                <Path
                  d="M12 116L31 102L50 116V126L31 112L12 126ZM12 136L31 122L50 136V146L31 132L12 146Z"
                  fill="#ffcf72"
                />
                <Path d="M0 401L26 316L52 401H40L65 445H0Z" fill="#0c3b3b" />
              </G>
            ))}
            <Path d="M0 440H400V530H0Z" fill="#103a3a" />
            <Path d="M0 460H400M90 440L0 520M310 440L400 520" stroke="#639586" strokeWidth={4} />
          </G>
        )}
      </Svg>
    </View>
  );
}
function DemoStats({ m }: { m: Extract<Recruit, { source: 'demo' }> }) {
  const { level, xp, best } = useDemoProgress(m.id, m);

  return (
    <View style={{ gap: 7 }}>
      <Label weight="heavy" color={colors.gold}>
        Badge · {demoRank(best)} · Level {level} · {xp}/100 XP
      </Label>
      <View style={{ height: 7, borderRadius: 5, backgroundColor: '#385453' }}>
        <View
          style={{
            width: (xp + '%') as `${number}%`,
            height: 7,
            borderRadius: 5,
            backgroundColor: '#81edc8',
          }}
        />
      </View>
      <Label size={13} color={colors.muted}>
        {100 - xp} XP to level {level + 1}
      </Label>
    </View>
  );
}
const responses: Record<string, string> = {
  later: 'I prepared a statement. I’ll finish it tomorrow.',
  snooze: 'I asked the alarm for five minutes. It gave me forty.',
  cloud: 'Sorry, I was counting the ceiling tiles. What was the question?',
  scroll: 'One more swipe and I’ll tell you everything.',
  midnight: 'Midnight is technically very early in the morning.',
  cart: 'I was only looking. The cart followed me home.',
  focus: 'Salute! I put my phone in protective custody.',
  books: 'Page marked, Officer. The next chapter is on standby.',
  strong: 'I did a warm-up for this salute.',
  riff: 'That salute was in perfect time.',
  tidy: 'Found the missing stapler. It was undercover.',
  fresh: 'I took the scenic route. Twice.',
};
function Encounter({ m, close }: { m: Member; close: () => void }) {
  const { width, height } = useWindowDimensions();
  const { motion, cue, shift, appearance } = useSession();
  const label = appearance.names ? m.name : m.habit;
  const [line, react] = useState(0);
  const phase = usePhase(m);
  const scale = useRevealScale(motion);
  const size = Math.floor(Math.min(width * 0.67, height * 0.34, 350));
  const jail = m.kind === 'jail',
    alarm = jail && m.stage === 'Jailbreak';
  const accent = alarm ? '#ff9587' : jail ? '#ffd595' : '#8ff1cd';
  const lines = jail
    ? [
        m.quote,
        alarm
          ? 'The tunnel? That was here when I arrived.'
          : m.stage === 'Closed'
            ? 'I’m retired. I just came back for the snacks.'
            : (responses[m.id] ?? 'My lawyer is a very busy pigeon.'),
        m.stage === 'Contained'
          ? 'I’m staying put. They’ve got good coffee here.'
          : 'Check the tape. I was just here for the snacks.',
      ]
    : [
        shift.status(m) ? 'Showing up counts. Salute, Officer!' : m.quote,
        responses[m.id] ?? 'Salute! My badge is polished. My boots are a work in progress.',
        m.tip || 'One small rep. I’ll count.',
      ];
  return (
    <View style={{ alignItems: 'center', gap: 12 }}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <Button
          accessibilityLabel={jail ? 'Question ' + label : 'Salute ' + label}
          onPress={() => {
            react((line + 1) % lines.length);
            cue(jail ? 'clue' : 'watch');
          }}
          style={[
            center,
            {
              padding: 7,
              borderWidth: 3,
              borderColor: accent,
              backgroundColor: '#142539',
              borderRadius: 22,
              borderBottomWidth: 8,
            },
          ]}
        >
          <View style={{ borderRadius: 14, overflow: 'hidden' }}>
            <CasePortrait member={m} size={size} />
          </View>
          <View
            style={{
              backgroundColor: alarm ? '#982f40' : '#0d1d2c',
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 8,
              marginTop: -10,
            }}
          >
            <Label weight="heavy" color={accent} size={12} style={{ letterSpacing: 1.4 }}>
              {alarm
                ? 'MISSING · LAST SEEN'
                : (jail ? 'HP-' : 'AC-') + m.id.slice(-6).toUpperCase()}
            </Label>
          </View>
        </Button>
      </Animated.View>
      <View
        style={{
          width: '100%',
          padding: 16,
          gap: 9,
          backgroundColor: jail ? '#162239fa' : '#10302ffa',
          borderRadius: 22,
          borderWidth: 1,
          borderColor: accent + '77',
        }}
      >
        <Label weight="heavy" size={23}>
          {label}
        </Label>
        {appearance.names && <Label color={accent} weight="bold">
          {m.habit}
        </Label>}
        {jail ? (
          <Label size={14} weight="heavy" color={accent}>
            {phase === 'Testing' ? 'Testing a strategy' : phase}
            {m.cleanDays !== undefined ? ' · ' + m.cleanDays + (m.cleanDays === 1 ? ' mission credit' : ' mission credits') : ''}
          </Label>
        ) : !appearance.showXP ? null : m.source === 'demo' ? (
          <DemoStats m={m} />
        ) : (
          <RankLine member={m} />
        )}
        <View
          style={{
            backgroundColor: jail ? '#fff0d3' : '#d8faeb',
            borderRadius: 15,
            marginTop: 7,
            padding: 12,
            gap: 5,
          }}
        >
          <View
            style={{
              position: 'absolute',
              left: 23,
              top: -5,
              width: 12,
              height: 12,
              transform: [{ rotate: '45deg' }],
              backgroundColor: jail ? '#fff0d3' : '#d8faeb',
            }}
          />
          <Label
            accessibilityLiveRegion="polite"
            color={colors.ink}
            weight="bold"
            size={16}
            style={{ lineHeight: 22 }}
          >
            “{lines[line]}”
          </Label>
          <Label color={jail ? '#814414' : '#1e6553'} weight="bold" size={13}>
            {jail ? 'Tap the photo to question ' + label : 'Tap the photo to salute ' + label}
          </Label>
        </View>
        <QuickLog member={m} afterSave={close} />
      </View>
    </View>
  );
}
function TourPreview({ member, direction, select }: {
  member: Member; direction: 'Previous' | 'Next'; select: (id: string) => void;
}) {
  const { appearance } = useSession();
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 365;
  const previous = direction === 'Previous';
  const label = appearance.names && member.name ? member.name : member.habit;
  const accent = habitColors[member.kind];
  const flow = previous ? 'row' : 'row-reverse';
  return (
    <Button accessibilityLabel={direction + ' · ' + label}
      onPress={() => select(member.id)}
      style={[row, { flex: 1, flexDirection: flow, minHeight: 56, gap: compact ? 5 : 8,
        borderRadius: 13, paddingHorizontal: compact ? 5 : 8, paddingVertical: 5, backgroundColor: '#ffffff0b' }]}>
      <View pointerEvents="none" aria-hidden style={{ borderRadius: 9, overflow: 'hidden' }}>
        <CasePortrait member={member} size={compact ? 32 : 40} />
      </View>
      <View style={{ flex: 1, alignItems: previous ? 'flex-start' : 'flex-end', gap: 1 }}>
        <View style={[row, { flexDirection: flow, gap: 2 }]}>
          <View style={previous ? { transform: [{ scaleX: -1 }] } : undefined}>
            <Icon name="right" size={14} color={accent} />
          </View>
          <Label size={12} weight="bold" color={accent} style={{ flexShrink: 1 }}>{direction}</Label>
        </View>
        <Label weight="heavy" size={compact ? 13 : 14} numberOfLines={2}
          style={{ textAlign: previous ? 'left' : 'right' }}>{label}</Label>
      </View>
    </Button>
  );
}

export function Showcase({
  member,
  lineup,
  children,
}: {
  member: Member;
  lineup?: Member[];
  children?: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const { onDuty, motion, cue, connected } = useSession();
  const [id, select] = useState<string>();
  const insets = useSafeAreaInsets();
  // Freeze the tour order on entry. A promotion can change the active filter mid-visit.
  const [order, setOrder] = useState<string[]>([]);
  const group = order.flatMap((key) => onDuty.find((m) => m.id === key) ?? []);
  const index = group.findIndex((m) => m.id === id);
  function at(offset: number): Member | undefined {
    if (index < 0) return;
    const target = group[(index + offset + group.length) % group.length];
    return target.kind === 'jail' && !connected && !target.leadId
      ? { ...target, stage: getJailCaseStage(target.id, target.stage) as typeof target.stage }
      : target;
  }
  const current = at(0);
  const previous = group.length > 1 ? at(-1) : undefined;
  const next = group.length > 1 ? at(1) : undefined;
  const jail = member.kind === 'jail';
  const title = jail ? 'Cell inspection' : 'Training grounds';
  const close = () => select(undefined);
  if (member.archived) return null;
  return (
    <>
      <Button
        disabled={lineup?.length === 0}
        onPress={() => {
          setOrder((lineup ?? onDuty.filter((m) => m.kind === member.kind)).map((m) => m.id));
          select(member.id);
          cue('file');
        }}
        accessibilityLabel={
          lineup?.length === 0
            ? 'No matching characters'
            : children
              ? jail
                ? 'Inspect cells'
                : 'Visit grounds'
              : title
        }
        accessibilityHint={children ? title + ' · ' + lineup?.length + ' in this group' : undefined}
        style={
          children
            ? undefined
            : [
                row,
                center,
                {
                  flex: 1.6,
                  borderRadius: 13,
                  gap: 6,
                  paddingHorizontal: 6,
                  backgroundColor: jail ? '#483536' : '#205249',
                },
              ]
        }
      >
        {children ?? (
          <>
            {' '}
            <Insignia kind={member.kind} size={22} />
            <Label
              size={14}
              style={{ flexShrink: 1, textAlign: 'center' }}
              color={jail ? '#ffd595' : '#8ff1cd'}
              weight="heavy"
            >
              {title}
            </Label>
            {width >= 365 && <Icon name="right" size={16} color={colors.paper} />}
          </>
        )}
      </Button>
      {current && (
        <Modal visible animationType={motion ? 'fade' : 'none'} onRequestClose={close}>
          <View
            style={{
              flex: 1,
              backgroundColor: '#101b2b',
              paddingTop: insets.top,
              paddingBottom: insets.bottom,
            }}
          >
            <Scenery jail={jail} alarm={current.kind === 'jail' && current.stage === 'Jailbreak'} />
            <View
              style={[row, { backgroundColor: '#101c2de8', paddingHorizontal: 16, minHeight: 58 }]}
            >
              <Label weight="heavy" size={18} style={{ flex: 1 }}>
                {title}
              </Label>
              <Button
                onPress={close}
                accessibilityLabel="Exit showcase"
                style={[center, { width: 44 }]}
              >
                <Icon name="close" size={24} color={colors.paper} />
              </Button>
            </View>
            <ScrollView
              key={current.id}
              contentContainerStyle={{
                width: '100%',
                maxWidth: 500,
                alignSelf: 'center',
                padding: 16,
                paddingTop: jail ? 45 : 28,
              }}
            >
              <Encounter m={current} close={close} />
            </ScrollView>
            {previous && next && (
              <View style={{ backgroundColor: '#101c2d' }}>
                <View style={[row, { alignSelf: 'center', width: '100%', maxWidth: 500,
                  gap: 8, paddingHorizontal: 10, paddingVertical: 8 }]}>
                  <TourPreview member={previous} direction="Previous" select={select} />
                  <Label size={13} color={colors.muted} accessibilityLabel={(index + 1) + ' of ' + group.length}>
                    {index + 1}/{group.length}
                  </Label>
                  <TourPreview member={next} direction="Next" select={select} />
                </View>
              </View>
            )}
          </View>
        </Modal>
      )}
    </>
  );
}
