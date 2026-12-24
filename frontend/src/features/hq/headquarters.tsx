import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, ScrollView, Pressable, View, useWindowDimensions } from 'react-native';
import { Composer } from './composer';
import { Officer } from '@/components/art/officer';
import { CasePortrait } from '../characters/identity';
import { Icon, Insignia } from '@/components/art/symbols';
import { Label, Button, Screen, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { useSession } from '../session';
import { dialogue, Pondering, ThinkingNotes } from './thinking';

export function DepartmentPreview({ kind }: { kind: 'jail' | 'academy' }) {
  const { onDuty: roster, pins, setPanel } = useSession();
  const members = roster.filter((m) => m.kind === kind);
  const color = palette[kind].accent;
  return (
    <View style={{ gap: 10 }}>
      {!members.length && (
        <Label color={colors.muted}>
          {kind === 'jail'
            ? 'No suspects on file. Open Jail to add one.'
            : 'No recruits yet. Visit the Academy to enlist one.'}
        </Label>
      )}
      {members.slice(0, 4).map((m) => (
        <Button
          key={m.id}
          style={[row, { paddingVertical: 5 }]}
          onPress={() => {
            setPanel(undefined);
            router.push({ pathname: '/character', params: { id: m.id } });
          }}
        >
          <CasePortrait member={m} size={46} />
          <View style={{ flex: 1 }}>
            <Label weight="heavy">{m.name}</Label>
            <Label size={14} color={colors.muted}>
              {m.habit}
            </Label>
          </View>
          {pins.includes(m.id) && <Icon name="watch" size={16} color={color} />}
          <Icon name="right" size={16} color={color} />
        </Button>
      ))}
      <Button
        style={[center, { borderRadius: 15, backgroundColor: color + '1c' }]}
        onPress={() => {
          setPanel(undefined);
          router.navigate(kind === 'jail' ? '/jail' : '/academy');
        }}
      >
        <Label weight="heavy" color={color}>
          Open {kind === 'jail' ? 'Jail' : 'Academy'}
        </Label>
      </Button>
    </View>
  );
}

// One actionable lead at a time. A timer takes priority over routine case news.
function Briefing() {
  const { running, active, onDuty: roster, reply, data, setPanel, transitions } = useSession();
  if (reply?.flagged) return null;
  const mission = running ?? active.find((m) => m.startedAt);
  const escaped = roster.find((m) => m.kind === 'jail' && m.stage === 'Jailbreak');
  const lead = data?.leads[0];
  const update = reply?.updates[0];

  const latest = roster.find((m) => m.id === (transitions[0]?.memberId ?? update?.member.id));
  const focus = escaped ?? latest;
  if (!mission && !lead && !focus)
    return (
      <View style={[row, { gap: 9 }]}>
        {(['jail', 'academy'] as const).map((kind) => {
          const title = kind === 'jail' ? 'Jail' : 'Academy';
          const color = palette[kind].accent;
          const count = roster.filter((m) => m.kind === kind).length;
          return (
            <Button
              key={kind}
              accessibilityLabel={title + ' preview, ' + count}
              onPress={() => {
                Keyboard.dismiss();
                setPanel(title);
              }}
              style={[
                row,
                {
                  flex: 1,
                  gap: 6,
                  paddingHorizontal: 9,
                  paddingVertical: 6,
                  backgroundColor: kind === 'jail' ? '#302d34' : '#193537',
                  borderWidth: 1,
                  borderColor: color + '45',
                  borderRadius: 17,
                },
              ]}
            >
              <Insignia kind={kind} size={25} />
              <Label size={15} style={{ flexShrink: 1 }} weight="heavy" color={color}>
                {title}
              </Label>
              <Label weight="bold" size={14}>
                {count}
              </Label>
              <Icon name="down" size={12} color={color} />
            </Button>
          );
        })}
      </View>
    );
  const person = mission
    ? roster.find((m) => m.id === mission.memberId)
    : lead && !escaped
      ? undefined
      : focus;
  if (!mission && !lead && !person) return null;
  const paused = mission?.pausedAt || mission?.local?.pausedAt;
  const headline = mission
    ? paused
      ? 'Mission paused'
      : 'On assignment'
    : escaped
      ? 'Jailbreak · Recovery'
      : lead
        ? lead.kind === 'good'
          ? 'New recruit lead'
          : 'New suspect lead'
        : latest && update?.event === 'rank_up'
          ? 'Promotion'
          : person?.kind === 'jail'
            ? 'Case ' + person.stage.toLowerCase()
            : 'Academy';
  const title = mission?.title ?? (!escaped && lead ? lead.label : person?.name);
  const color = mission
    ? colors.blue
    : escaped
      ? '#ff9e87'
      : person?.kind === 'academy' || lead?.kind === 'good'
        ? palette.academy.accent
        : colors.gold;
  return (
    <Button
      onPress={() => {
        Keyboard.dismiss();
        if (mission || !person) setPanel('Missions');
        else router.push({ pathname: '/character', params: { id: person.id } });
      }}
      style={[
        row,
        {
          justifyContent: 'flex-start',
          gap: 11,
          borderRadius: 19,
          padding: 8,
          paddingRight: 14,
          backgroundColor: '#202e46',
          borderWidth: 1,
          borderColor: color + '38',
        },
      ]}
    >
      <View
        style={[
          center,
          {
            width: 44,
            height: 44,
            borderRadius: 13,
            overflow: 'hidden',
            backgroundColor: color + '16',
          },
        ]}
      >
        {person ? (
          <CasePortrait member={person} size={44} />
        ) : (
          <Icon name={mission ? 'target' : 'search'} color={color} />
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Label
          size={11}
          color={color}
          weight="heavy"
          style={{ textTransform: 'uppercase', letterSpacing: 1.05 }}
        >
          {headline}
        </Label>
        <Label size={16} numberOfLines={1} weight="heavy">
          {title}
        </Label>
      </View>
      <Icon name="right" color={colors.muted} size={17} />
    </Button>
  );
}

// Quick greetings first, then leave each bigger reaction on screen for a few taps.
const tapReactions = [
  { at: 100, sound: 'badge', face: 'crown', line: 'Case closed. You caught the tap king.' },
  { at: 90, sound: 'tick', face: 'vip', line: 'Does this crown fit over a hat?' },
  { at: 75, sound: 'watch', face: 'vip', line: 'Dispatch, I need a red carpet.' },
  { at: 60, sound: 'tick', face: 'gold', line: 'I can see my face in my badge.' },
  { at: 50, sound: 'promotion', face: 'gold', line: 'Fifty taps. One very shiny promotion.' },
  { at: 40, sound: 'pause', face: 'sleepy', line: 'Just resting my… evidence…' },
  { at: 25, sound: 'radio', face: 'disguise', line: 'Bean? Never heard of him.' },
  { at: 20, sound: 'watch', face: 'shades', line: 'Undercover mode. You saw nothing.' },
  { at: 15, sound: 'worked', face: 'stars', line: 'Okay, you’re my favorite detective.' },
  { at: 10, sound: 'radio', face: 'dizzy', line: 'How many detectives are in here?' },
  { at: 5, sound: 'clue', face: 'startled', line: 'Easy on the badge!' },
  { at: 3, sound: 'reply', face: 'laugh', line: 'That tickles, Detective.' },
  { at: 1, sound: 'bean', face: 'wink', line: 'Fingerprint received, Detective.' },
] as const;

function Bean({ size, side }: { size: number; side: boolean }) {
  const {
    motion,
    cue,
    pending,
    uncertain,
    reply,
    draft,
    mood,
    references,
    intent,
    onDuty: roster,
    running,
    thread,
    setPanel,
    setIntent,
    transitions,
    preferences: { humor },
    name,
    failure,
  } = useSession();
  const [tap, setTap] = useState(0);

  const [visits, visit] = useState(0);
  useFocusEffect(
    useCallback(() => {
      visit((v) => v + 1);
    }, []),
  );
  useEffect(() => {
    if (!tap) return;
    const holdMs = tap >= tapReactions[0].at ? 8000 : 2800;
    const timer = setTimeout(() => setTap(0), holdMs);
    return () => clearTimeout(timer);
  }, [tap]);
  const quiet =
    !!draft.trim() ||
    !!reply?.flagged ||
    references.length > 0 ||
    !!failure ||
    !!uncertain ||
    (mood !== undefined && mood < 2);
  const playful = !quiet && humor !== 'Off';
  const combo = playful && !pending ? tap : 0;
  function inspect() {
    // Keep the counter audible after the crown without replaying the reward.
    const milestone = tapReactions.find(({ at }) => at === combo + 1);
    cue(milestone?.sound ?? 'tick');
    setTap((n) => n + 1);
  }
  // The crown gets one last bounce. Further taps only advance the counter.
  const bounce = Math.min(combo, tapReactions[0].at);
  const reaction = tapReactions.find(({ at }) => combo >= at);
  const greeting = side
    ? 'What’s the case?'
    : name
      ? "What's the situation, " + name + '?'
      : dialogue.greeting[0];
  function currentLine() {
    if (!tap && !failure && !uncertain && !reply?.flagged) {
      if (mood !== undefined && mood < 2) return 'No pressure. I’m here.';
      if (references.length) return intent ? 'What should we look into?' : 'What’s the latest?';
      if (!draft.trim()) {
        if (!intent && mood !== undefined && mood >= 4) return 'What went right today?';
        if (intent && thread.length) return 'Shall we pick up the thread?';
        if (!intent && running) return 'I’ve got the clock, Detective.';
        if (!intent && roster.some((m) => m.kind === 'jail' && m.stage === 'Jailbreak'))
          return 'Your old clues are still here.';
        if (!intent && !roster.length) return 'What caught your eye today?';
      }
    }
    if (
      quiet &&
      !tap &&
      intent === 'Mission' &&
      !failure &&
      !uncertain &&
      !reply?.flagged &&
      (mood === undefined || mood > 1)
    )
      return 'One step at a time.';
    if (quiet) return dialogue.support[tap % dialogue.support.length];
    if (tap) {
      if (!playful) return dialogue.tap[0];
      if (tap === 1 && humor === 'High') return dialogue.tap[2];
      return reaction?.line ?? dialogue.tap[0];
    }
    if (side && intent)
      return {
        General: 'I’m all ears.',
        Advice: 'Let’s find a way.',
        Mission: 'What’s the plan?',
        Investigate: 'Any clues?',
        Listen: 'Take your time.',
      }[intent];
    if (intent === 'General' && playful) return 'You talk. I’ll follow the clues.';
    if (intent) return dialogue[intent][intent === 'Mission' && !playful ? 0 : visits % 2];

    if (transitions.length)
      return transitions[0].stage === 'Jailbreak'
        ? 'A familiar face. We still have your notes.'
        : 'Back in containment. Your record stays intact.';
    if (side) return greeting;
    if (playful && visits > 1) return dialogue.return[visits % dialogue.return.length];
    return humor === 'High' ? dialogue.greeting[1] : greeting;
  }
  function shortcut(chat: boolean) {
    const color = chat ? colors.blue : palette.academy.accent;
    return (
      <Button
        accessibilityLabel={
          chat ? (thread.length ? 'Resume chat' : 'Open Bean chat') : 'Officer Hotline preview'
        }
        disabled={pending || !!uncertain}
        onPress={() => {
          Keyboard.dismiss();
          if (chat) {
            cue('tick');
            setIntent(thread.at(-1)?.mode ?? intent ?? 'General');
            setPanel('Bean chat');
          } else {
            cue('radio');
            setPanel('Officer Hotline');
          }
        }}
        style={[
          center,
          {
            width: 46,
            height: 46,
            borderRadius: 23,
            backgroundColor: chat ? '#263e64' : '#1e4045',
            borderWidth: 1,
            borderColor: color + 'aa',
          },
        ]}
      >
        <Icon name={chat ? 'ask' : 'phone'} color={color} size={22} />
        {chat && !!thread.length && (
          <View
            style={{
              position: 'absolute',
              top: 0,
              right: 1,
              borderRadius: 5,
              width: 10,
              height: 10,
              backgroundColor: colors.gold,
            }}
          />
        )}
      </Button>
    );
  }
  const line = currentLine();
  const radio = palette.academy.accent;
  return (
    <>
      <View style={[center, { width: size, maxWidth: '100%' }]}>
        <Pressable
          accessibilityRole="button"
          onPress={inspect}
          disabled={pending}
          accessibilityLabel="Tap Officer Bean"
        >
          <Pondering active={pending} motion={motion} taps={bounce}>
            <Officer
              size={size}
              thinking={pending}
              reaction={reaction?.face}
              happy={
                combo > 0 || (!quiet && (intent === 'General' || (mood !== undefined && mood >= 4)))
              }
              motion={motion}
            />
          </Pondering>
        </Pressable>
        {!side && (
          <View
            pointerEvents="box-none"
            style={[
              row,
              { position: 'absolute', bottom: 8, width: '100%', justifyContent: 'space-between' },
            ]}
          >
            {shortcut(true)}
            {shortcut(false)}
          </View>
        )}
      </View>
      <View style={side ? { flex: 1, minWidth: 0 } : { alignItems: 'center', maxWidth: '100%' }}>
        <View style={[row, { gap: 6, marginTop: side ? 0 : 8, flexWrap: 'wrap' }]}>
          <View style={{ width: 8, height: 8, backgroundColor: radio, borderRadius: 4 }} />
          <Label
            size={side ? 11 : 13}
            color={colors.blue}
            weight="bold"
            style={{ letterSpacing: 1.9 }}
          >
            OFFICER BEAN
          </Label>
          {combo >= 15 && (
            <Label
              size={13}
              weight="heavy"
              color={reaction?.face === 'crown' ? colors.gold : colors.blue}
              style={{ fontVariant: ['tabular-nums'] }}
            >
              ×{combo}
            </Label>
          )}
        </View>
        {pending ? (
          <ThinkingNotes checking={!!uncertain} />
        ) : (
          <Label
            accessibilityLiveRegion="polite"
            size={side ? 16 : size < 170 ? 17 : line.length > 32 ? 19 : line.length > 23 ? 21 : 25}
            style={{
              textAlign: side ? 'left' : 'center',
              maxWidth: '100%',
              marginTop: 5,
              letterSpacing: -0.45,
            }}
            weight="heavy"
          >
            {line}
          </Label>
        )}
        {side && (
          <View style={[row, { marginTop: 5 }]}>
            {shortcut(true)}
            {shortcut(false)}
          </View>
        )}
      </View>
    </>
  );
}
export function Hotline() {
  const { motion, preferences } = useSession();
  const radio = palette.academy.accent;
  return (
    <View style={[center, { gap: 16, paddingBottom: 20 }]}>
      <Officer size={164} motion={motion} happy />
      <Label weight="heavy" size={19} style={{ textAlign: 'center' }}>
        {preferences.humor === 'Off' ? 'Voice mode is in training.' : dialogue.voice[0]}
      </Label>
      <View style={[row, { gap: 4 }]}>
        {[4, 7, 12, 6, 16, 28, 18, 8, 14, 32, 23, 12, 6, 16, 24, 11, 5, 8, 4].map((height, i) => (
          <View
            key={i}
            style={{
              height,
              width: 4,
              borderRadius: 3,
              backgroundColor: radio,
              opacity: 0.28 + height / 70,
            }}
          />
        ))}
      </View>
      <Label weight="bold" color={radio}>
        Preview • no call connected
      </Label>
    </View>
  );
}
export default function Headquarters() {
  const { visitorAvailable, visitorActive, setPanel, testDays, modeLabel } = useSession();
  const [viewport, setViewport] = useState(0);
  const [stage, setStage] = useState(0);
  const { height, width, fontScale } = useWindowDimensions();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [inset, setInset] = useState(0);
  // Mobile Safari and Chrome can shrink only the visual viewport when typing.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const v = window.visualViewport;
    if (!v) return;
    const resize = () => setInset(v.scale === 1 ? Math.max(0, window.innerHeight - v.height) : 0);
    resize();
    v.addEventListener('resize', resize);
    return () => v.removeEventListener('resize', resize);
  }, []);
  const available = viewport || height;
  const compact = available < 520;
  // Let the composer occupy very short windows (landscape or a raised keyboard).
  const [composerHeight, setComposerHeight] = useState(0);
  const space = available - composerHeight - (visitorAvailable ? 54 : testDays ? 26 : 0);
  const showBean = space >= 134 || available >= 400;
  const side = stage > 0 && (stage < 232 || available < 545);
  const size = side
    ? Math.min(width * 0.43, stage - 6, 184)
    : Math.max(82, Math.min(340, width * 0.86, (stage || 280) - (compact ? 66 : 84) * fontScale));
  return (
    <Screen
      style={{ marginBottom: inset }}
      scrollRef={scroll}
      onLayout={(e) => setViewport(e.nativeEvent.layout.height)}
      title="Habit Police"
      contentContainerStyle={{
        gap: compact ? 5 : 10,
        paddingHorizontal: width < 370 ? 12 : 18,
        paddingTop: 2,
        paddingBottom: compact ? 6 : 10,
      }}
      onContentSizeChange={(_, h) => {
        if (viewport && h > viewport + 2 && (viewport < 400 || inset))
          scroll.current?.scrollToEnd({ animated: false });
      }}
    >
      {space >= 198 && <Briefing />}
      {showBean && (
        <View
          onLayout={(e) => setStage(e.nativeEvent.layout.height)}
          style={[
            center,
            {
              flexGrow: 1,
              flexBasis: 0,
              minHeight: (side ? 119 : 78) * fontScale,
              flexDirection: side ? 'row' : 'column',
              gap: side ? 12 : 0,
            },
          ]}
        >
          <Bean size={size} side={side} />
        </View>
      )}
      <View
        style={{ marginTop: showBean ? 0 : 'auto' }}
        onLayout={(e) => setComposerHeight(e.nativeEvent.layout.height)}
      >
        <Composer />
      </View>
      {visitorAvailable ? (
        <Button
          accessibilityLabel="Demo & AI"
          onPress={() => setPanel('Demo & AI')}
          style={[row, center, { gap: 6, alignSelf: 'center', paddingHorizontal: 16 }]}
        >
          <Icon name="info" size={16} color={colors.blue} />
          <Label size={13} weight="bold" color={colors.blue}>
            {visitorActive ? 'xKiro AI · Manage' : 'Demo · Try real AI'}
          </Label>
        </Button>
      ) : testDays > 0 ? (
        <Label color={colors.gold} size={12} style={{ textAlign: 'center' }}>
          {modeLabel}
        </Label>
      ) : null}
    </Screen>
  );
}
