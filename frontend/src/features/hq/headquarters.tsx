import { crownAt, tapStage, tapsPerLevel } from './tap-levels';
import { Spotlight } from './spotlight';
import { HiddenClue } from './hidden-clue';
import { currentSeason } from '@/services/preferences';
import { Visitor, useVisitors, type Visit } from './visitors';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  Easing,
  Keyboard,
  Platform,
  ScrollView,
  Pressable,
  View,
  useWindowDimensions,
} from 'react-native';
import { Conversation } from './conversation';
import { LeadCard, Reveal } from '../characters/lead-card';
import { Reply } from '../dispatch/reports';
import { Composer } from './composer';
import { Officer } from '@/components/art/officer';
import { CasePortrait } from '../characters/identity';
import { Icon, Insignia } from '@/components/art/symbols';
import { Label, Button, Screen, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { useSession } from '../session';
import { dialogue, Pondering, ThinkingNotes } from './thinking';

export function DepartmentPreview({ kind }: { kind: 'jail' | 'academy' }) {
  const { data, onDuty: roster, pins, setPanel } = useSession();
  const members = roster.filter((m) => m.kind === kind);
  const color = palette[kind].accent;
  return (
    <View style={{ gap: 10 }}>
      {data?.leads
        .filter((l) => (l.kind === 'bad') === (kind === 'jail'))
        .map((l) => (
          <LeadCard key={l.id} lead={l} />
        ))}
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

// Keep the assignment strip when there is no room for the roster previews.
function Briefing({ compact, stripOnly }: { compact: boolean; stripOnly: boolean }) {
  const {
    shift,
    running,
    featured: mission,
    onDuty,
    reply,
    data,
    setPanel,
    openMission,
  } = useSession();
  if (reply?.flagged) return null;

  return (
    <View style={{ gap: 8 }}>
      {!stripOnly && (
        <View style={[row, { gap: 8 }]}>
          {(['jail', 'academy'] as const).map((kind) => {
            const jail = kind === 'jail',
              title = jail ? 'Jail' : 'Academy',
              color = palette[kind].accent;
            const members = onDuty.filter((m) => m.kind === kind);
            const lead = data?.leads.some((l) => l.kind === (jail ? 'bad' : 'good'));
            const escaped = members.find((m) => m.kind === 'jail' && m.stage === 'Jailbreak');
            const first = escaped ?? members[0];
            const investigating = members.filter(
              (m) => m.kind === 'jail' && m.stage === 'Investigating',
            ).length;
            const status = escaped
              ? 'Jailbreak'
              : lead
                ? 'New lead'
                : !first
                  ? jail
                    ? 'Open a case'
                    : 'Enlist a recruit'
                  : jail
                    ? investigating
                      ? investigating + ' investigating'
                      : members.some((m) => m.kind === 'jail' && m.stage === 'Contained')
                        ? 'Contained'
                        : 'Cases closed'
                    : first.kind === 'academy' && first.source === 'server'
                      ? first.streak
                        ? first.streak + ' day streak'
                        : 'Ready to train'
                      : 'Training roster';
            return (
              <Button
                key={kind}
                accessibilityLabel={title + ' preview, ' + members.length + ', ' + status}
                onPress={() => {
                  Keyboard.dismiss();
                  setPanel(title);
                }}
                style={{
                  flex: 1,
                  justifyContent: 'space-between',
                  gap: 6,
                  paddingHorizontal: 10,
                  paddingVertical: 9,
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: escaped ? '#ff526f' : color + '52',
                  backgroundColor: escaped ? '#542137' : jail ? '#302e37' : '#173638',
                }}
              >
                <View style={[row, { gap: 5 }]}>
                  <Insignia kind={kind} size={25} />
                  <Label weight="heavy" size={15} color={color}>
                    {compact && escaped ? 'Jailbreak' : title}
                  </Label>
                  <Label weight="bold" size={14}>
                    {members.length}
                  </Label>
                  <View style={{ flex: 1 }} />
                  <Icon name="down" size={13} color={color} />
                </View>
                {!compact && (
                  <View style={[row, { gap: 6 }]}>
                    <View style={{ flexDirection: 'row' }}>
                      {(escaped ? [escaped] : members.slice(0, 2)).map((m, i) => (
                        <View
                          key={m.id}
                          style={{
                            marginLeft: i ? -8 : 0,
                            overflow: 'hidden',
                            borderRadius: 14,
                            borderWidth: 1,
                            borderColor: color + '66',
                          }}
                        >
                          <CasePortrait member={m} size={25} />
                        </View>
                      ))}
                    </View>
                    <Label
                      style={{ flex: 1 }}
                      size={12}
                      weight="bold"
                      color={escaped ? '#ffab92' : colors.paper}
                    >
                      {status}
                    </Label>
                  </View>
                )}
              </Button>
            );
          })}
        </View>
      )}
      {!mission && (
        <Button
          onPress={() => {
            Keyboard.dismiss();
            setPanel('Missions');
          }}
          style={[
            row,
            { backgroundColor: '#223551', borderRadius: 16, paddingHorizontal: 12, gap: 8 },
          ]}
        >
          <Icon name="target" color={colors.blue} size={18} />
          <Label weight="heavy" size={15} style={{ flex: 1 }}>
            Today’s Shift
          </Label>
          <Label size={13} color={colors.blue} weight="bold">
            {shift.due.length ||
            shift.watched.length ||
            shift.completed.length ||
            shift.recorded.length
              ? shift.due.length +
                shift.remaining.length +
                ' open · ' +
                (shift.completed.length + shift.recorded.length) +
                ' logged'
              : 'Plan your day'}
          </Label>
          <Icon name="right" color={colors.blue} size={14} />
        </Button>
      )}
      {mission && (
        <Button
          style={[
            row,
            {
              borderRadius: 16,
              backgroundColor: '#223551',
              paddingHorizontal: 12,
              paddingVertical: 8,
            },
          ]}
          onPress={() => openMission(mission.id)}
        >
          <Icon name="target" color={colors.blue} />
          <View style={{ flex: 1 }}>
            <Label size={11} color={colors.blue} weight="heavy">
              {mission.pausedAt || mission.local?.pausedAt
                ? 'PAUSED'
                : mission.minutes && !running
                  ? 'TIME’S UP · REVIEW'
                  : 'ON ASSIGNMENT'}
            </Label>
            <Label size={14} numberOfLines={2} weight="bold">
              {mission.title}
            </Label>
          </View>
          <Icon name="right" color={colors.blue} size={16} />
        </Button>
      )}
    </View>
  );
}

// A single clock for the whole snowfall. Keep the desk and all controls clear.
function Snow({ size }: { size: number }) {
  const [fall] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(fall, {
        toValue: 1,
        duration: 10500,
        easing: Easing.linear,
        isInteraction: false,
        useNativeDriver: Platform.OS !== 'web',
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [fall]);
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={{ position: 'absolute', width: '100%', height: size, overflow: 'hidden' }}
    >
      {[4, 90, 22, 76, 12, 94, 32, 6, 85, 16, 96, 65].map((x, i) => {
        const t = Animated.modulo(Animated.add(fall, i / 12), 1);
        const diameter = 3 + (i % 4);
        return (
          <Animated.View
            key={x}
            style={{
              position: 'absolute',
              left: `${x}%`,
              width: diameter,
              height: diameter,
              borderRadius: 5,
              backgroundColor: '#d5efff',
              opacity: t.interpolate({
                inputRange: [0, 0.15, 0.75, 1],
                outputRange: [0, 0.7, 0.42, 0],
              }),
              transform: [
                { translateY: Animated.multiply(t, size) },
                {
                  translateX: t.interpolate({
                    inputRange: [0, 0.5, 1],
                    outputRange: [0, i % 2 ? 9 : -9, 0],
                  }),
                },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

function Bean({ size, room, visit: guest }: { size: number; room: number; visit?: Visit }) {
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const small = room < 260;
  const tight = room < 185;
  const {
    motion: allowMotion,
    encounters: { book, signal },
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
    hqBean,
    preferences: { humor, season },
    name,
    failure,
  } = useSession();
  const taps = useRef(0);
  // Count presses synchronously. Several taps can arrive before React paints.
  const counter = useRef(0);
  const [tap, setTap] = useState(0);

  const [visible, setVisible] = useState(true);
  const motion = allowMotion && visible;
  const [visits, visit] = useState(0);
  useFocusEffect(
    useCallback(() => {
      // A suspended browser can freeze a spring mid-frame. Start fresh on return.
      const resume = () => {
        setVisible(true);
        counter.current = 0;
        setTap(0);
        visit((v) => v + 1);
      };
      resume();
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') resume();
        else setVisible(false);
      });
      return () => {
        sub.remove();
        setVisible(false);
      };
    }, []),
  );
  useEffect(() => {
    if (!tap) return;
    const holdMs = tap >= crownAt ? 8000 : 5000;
    const timer = setTimeout(() => {
      if (counter.current !== tap) return;
      counter.current = 0;
      setTap(0);
      if (taps.current >= 8 && book && Date.now() - book.tapsAt > 30 * 60_000) {
        taps.current = 0;
        signal('taps');
      }
    }, holdMs);
    return () => clearTimeout(timer);
  }, [tap, book, signal]);
  const quiet =
    !!draft.trim() ||
    !!reply?.flagged ||
    references.length > 0 ||
    !!failure ||
    !!uncertain ||
    (mood !== undefined && mood < 2);
  const playful = !quiet && humor !== 'Off';
  const theme = playful && !pending ? currentSeason(season) : 'Off';
  const combo = playful && !pending ? tap : 0;
  function inspect() {
    setVisible(true);
    if (playful && !running) taps.current++;
    const next = ++counter.current;
    const sound = playful ? tapStage(next).sound : undefined;
    cue(sound ?? 'tick');
    setTap(next);
  }
  const bounce = pending ? 0 : Math.min(tap, crownAt);
  const reaction = tapStage(combo);
  const { level, accent } = reaction;
  const greeting = small
    ? 'What’s the case?'
    : name
      ? "What's the situation, " + name + '?'
      : dialogue.greeting[0];
  function currentLine() {
    if (!tap && !failure && !uncertain && !reply?.flagged) {
      if (mood !== undefined && mood < 2) return 'No pressure. I’m here.';
      if (!intent && draft.trim() && !pending) return 'Ready for your review, Detective.';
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
      if (!playful) return dialogue.support[tap % dialogue.support.length];
      if (tap === 7 && theme !== 'Off')
        return theme === 'Christmas'
          ? 'Operation Silent Night. The bells object.'
          : theme === 'New Year'
            ? 'Operation Clean Slate. Confetti secured.'
            : 'Seasonal undercover unit. Very discreet.';
      if (tap === 1 && humor === 'High') return dialogue.tap[2];
      return reaction?.line ?? dialogue.tap[0];
    }
    if (small && intent)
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
    if (small) return greeting;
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
            setIntent(intent ?? thread.at(-1)?.mode ?? 'General');
            setPanel('Bean chat');
          } else {
            cue('radio');
            setPanel('Officer Hotline');
          }
        }}
        style={[
          center,
          {
            width: small ? 46 : 56,
            height: small ? 46 : 56,
            borderRadius: 28,
            backgroundColor: chat ? '#263e64' : '#1e4045',
            borderWidth: 1,
            borderColor: color + 'aa',
          },
        ]}
      >
        <Icon name={chat ? 'ask' : 'phone'} color={color} size={small ? 22 : 26} />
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
  const [step] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!guest?.open || !motion) {
      step.setValue(1);
      return;
    }
    step.setValue(0);
    const move = Animated.spring(step, {
      toValue: 1,
      useNativeDriver: Platform.OS !== 'web',
      friction: 9,
    });
    move.start();
    return () => move.stop();
  }, [guest?.open, motion, step]);
  const line =
    guest && !tap
      ? guest.entrance !== 'Peek'
        ? guest.hint
        : small
          ? 'We have company!'
          : guest.callback && !guest.link
            ? 'Back for another shift?'
            : guest.link
              ? 'Two files. One curious pattern.'
              : guest.guest.kind === 'jail'
                ? 'Someone’s here with an alibi.'
                : 'Looks like we have backup!'
      : currentLine();
  if (guest?.open) {
    const duoSize =
      small || windowHeight < 660 || windowWidth < 350
        ? 82
        : Math.max(82, Math.min(guest.people.length > 1 ? 88 : 144, size * 0.78));
    const left = guest.guest.kind === 'jail';
    return (
      <View style={{ alignItems: 'center', gap: 8, width: '100%' }}>
        <View style={[row, { flexDirection: left ? 'row-reverse' : 'row', gap: 4 }]}>
          <Spotlight tint={guest.accent} height={duoSize} motion={motion} wide />
          <Animated.View
            style={{
              transform: [
                {
                  translateX: step.interpolate({
                    inputRange: [0, 1],
                    outputRange: [left ? -42 : 42, 0],
                  }),
                },
                { scale: step.interpolate({ inputRange: [0, 1], outputRange: [1.25, 1] }) },
              ],
            }}
          >
            <Officer
              size={duoSize}
              motion={motion}
              reaction={guest.reaction}
              happy={!guest.link && !guest.hidden}
              glance={left ? -1 : 1}
              season={theme}
            />
          </Animated.View>
          <Visitor visit={guest} size={duoSize} motion={motion} />
        </View>
        {guest.body}
      </View>
    );
  }
  const radio = palette.academy.accent;
  return (
    <>
      <View style={[center, { width: Math.max(235, size), maxWidth: '100%' }]}>
        {!!level && <Spotlight key={level} tint={accent} motion={motion} height={size} />}
        {theme === 'Christmas' && motion && size > 120 && <Snow size={size} />}
        <Pressable
          style={{ zIndex: 1 }}
          accessibilityRole="button"
          ref={hqBean}
          collapsable={false}
          onPress={inspect}
          disabled={pending}
          accessibilityLabel="Tap Officer Bean"
        >
          <Pondering key={visits} active={pending} motion={motion} taps={bounce}>
            <Officer
              size={size}
              glance={
                guest && !tap
                  ? (guest.entrance === 'Peek' ? guest.guest.kind === 'jail' : guest.spot < 2)
                    ? -1
                    : 1
                  : 0
              }
              season={reaction?.face === 'crown' ? 'Off' : theme}
              thinking={pending}
              reaction={reaction?.face}
              happy={
                combo > 0 || (!quiet && (intent === 'General' || (mood !== undefined && mood >= 4)))
              }
              motion={motion}
            />
          </Pondering>
        </Pressable>
        {!tap && guest?.entrance === 'Peek' && (
          <Visitor visit={guest} size={size} motion={motion} />
        )}
        <View
          pointerEvents="box-none"
          style={[
            row,
            {
              position: 'absolute',
              zIndex: 3,
              bottom: 8,
              width: '96%',
              justifyContent: 'space-between',
            },
          ]}
        >
          {shortcut(true)}
          {shortcut(false)}
        </View>
      </View>
      {tight && combo > 0 && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            right: 6,
            paddingHorizontal: 6,
            borderRadius: 7,
            backgroundColor: '#101b30',
          }}
        >
          <Label color={accent} weight="heavy" size={12}>
            {level ? 'LV ' + level + ' · ' : ''}×{combo}
          </Label>
        </View>
      )}
      {(room >= 116 || pending) && (
        <View style={{ alignItems: 'center', maxWidth: '100%' }}>
          {combo > 0 && !tight ? (
            <View style={[row, { gap: 7, marginTop: small ? 2 : 7 }]}>
              <Label weight="heavy" size={12} color={accent}>
                {level ? 'LV ' + level : 'BEAN'}
              </Label>
              {Array.from({ length: tapsPerLevel }, (_, i) => (
                <View
                  key={i}
                  style={{
                    width: small ? 6 : 8,
                    height: 8,
                    borderRadius: 3,
                    backgroundColor:
                      combo >= crownAt || i < combo % tapsPerLevel ? accent : '#40516b',
                  }}
                />
              ))}
              <Label
                weight="heavy"
                size={12}
                color={accent}
                style={{ fontVariant: ['tabular-nums'] }}
              >
                ×{combo}
              </Label>
            </View>
          ) : (
            !tight && (
              <View style={[row, { gap: 6, marginTop: small ? 2 : 8 }]}>
                <View style={{ width: 8, height: 8, backgroundColor: radio, borderRadius: 4 }} />
                <Label
                  size={small ? 11 : 13}
                  color={colors.blue}
                  weight="bold"
                  style={{ letterSpacing: 1.9 }}
                >
                  OFFICER BEAN
                </Label>
              </View>
            )
          )}
          {pending ? (
            <ThinkingNotes checking={!!uncertain} />
          ) : (
            <Label
              accessibilityLiveRegion="polite"
              size={
                small ? 16 : size < 170 ? 17 : line.length > 32 ? 19 : line.length > 23 ? 21 : 25
              }
              style={{
                textAlign: 'center',
                maxWidth: '100%',
                marginTop: 5,
                letterSpacing: -0.45,
              }}
              weight="heavy"
            >
              {tight && level ? 'Level ' + level + '  ★' : line}
            </Label>
          )}
        </View>
      )}
    </>
  );
}
function Hotline() {
  const { motion, preferences, setPanel } = useSession();
  const { height, width } = useWindowDimensions();
  const diameter = Math.min(300, width * 0.7, height * 0.34);
  const radio = palette.academy.accent;
  return (
    <View
      style={[
        center,
        { flexGrow: 1, gap: 18, backgroundColor: '#112938', borderRadius: 28, padding: 18 },
      ]}
    >
      <View style={row}>
        <Icon name="phone" color={radio} />
        <Label weight="heavy" color={radio} style={{ letterSpacing: 1.6 }}>
          OFFICER HOTLINE
        </Label>
      </View>
      <View
        style={[
          center,
          {
            width: diameter,
            height: diameter,
            borderRadius: diameter / 2,
            borderColor: '#377a79',
            borderWidth: 1,
            backgroundColor: '#19404b',
          },
        ]}
      >
        <View
          style={[
            center,
            {
              width: '88%',
              height: '88%',
              borderRadius: diameter / 2,
              borderColor: '#449b91',
              borderWidth: 1,
            },
          ]}
        >
          <Officer size={diameter * 0.85} motion={motion} happy />
        </View>
      </View>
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
        Voice preview · Microphone off
      </Label>
      <Button
        style={[row, center, { paddingHorizontal: 24, borderRadius: 24, backgroundColor: radio }]}
        onPress={() => setPanel(undefined)}
      >
        <Label weight="heavy" color={colors.ink}>
          Return to HQ
        </Label>
      </Button>
    </View>
  );
}
export default function Headquarters() {
  const {
    motion,
    panel,
    reply,
    reveal,
    visitorAvailable,
    visitorActive,
    judgeStatus,
    judgeActive,
    remaining,
    setPanel,
    testDays,
    modeLabel,
  } = useSession();
  const visit = useVisitors();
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
  const chat = panel === 'Conversation' || panel === 'Bean chat';
  const alarm =
    panel === 'Reaction' && !reply?.flagged && reply?.updates.some((u) => u.event === 'jailbreak');
  // Give multi-habit receipts room for every piece of evidence and its next action.
  const nextLead =
    !!reply?.offers?.length && reveal && reply?.offers?.every((o) => o.habit !== reveal.habit);
  const major =
    !!reply &&
    (!!reply.offers?.length ||
      reply.updates.length > 0 ||
      reply.leads.length > 0 ||
      reply.habits.length > 1);
  const focused = chat || panel === 'Reaction';

  // Zoom and the keyboard both reduce the measured space. Keep the portrait on
  // the centerline and give up the nameplate before hiding the stage entirely.
  const showBean = space >= 78 || available >= 400;
  const room = (stage || 280) / fontScale;
  const caption = room < 116 ? 0 : room < 185 ? 36 : room < 260 ? 58 : 84;
  const size = Math.max(80, Math.min(412, width * 0.94, (stage || 280) - caption * fontScale));
  return (
    <Screen
      style={{
        marginBottom: inset,
        ...(alarm
          ? { backgroundColor: '#301629' }
          : visit?.open && !focused
            ? { backgroundColor: visit.backdrop }
            : panel === 'Discovery'
              ? { backgroundColor: reveal?.kind === 'academy' ? '#102d32' : '#241f32' }
              : {}),
      }}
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
      {panel === 'Discovery' && reveal ? (
        <View style={{ flexGrow: 1, justifyContent: 'center', gap: 14 }}>
          <Reveal member={reveal} onOpen={() => setPanel(undefined)} />
          <Button
            style={{ alignItems: 'center' }}
            onPress={() => setPanel(nextLead ? 'Reaction' : undefined)}
          >
            <Label color={colors.blue} weight="bold">
              {nextLead ? 'Review next lead' : 'Done'}
            </Label>
          </Button>
        </View>
      ) : panel === 'Officer Hotline' ? (
        <Hotline />
      ) : focused ? (
        <>
          <View style={[row, { justifyContent: 'space-between' }]}>
            <Label weight="heavy" size={18} color={alarm ? '#ff98a9' : colors.paper}>
              {chat ? 'Ask Bean' : alarm ? 'Dispatch alert' : 'Report received'}
            </Label>
            <Button
              style={[
                row,
                { paddingHorizontal: 13, gap: 6, borderRadius: 15, backgroundColor: '#243958' },
              ]}
              onPress={() => setPanel(undefined)}
            >
              <Icon name={chat ? 'back' : 'check'} color={colors.blue} size={18} />
              <Label weight="bold" color={colors.blue}>
                {chat ? 'Back to HQ' : 'Done'}
              </Label>
            </Button>
          </View>
          {chat ? (
            <Conversation
              height={Math.max(240, available - 70 - (visitorAvailable ? 54 : testDays ? 26 : 0))}
            />
          ) : (
            <>
              <ScrollView
                nestedScrollEnabled
                contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 12 }}
                style={{ maxHeight: Math.max(170, available - (major ? 92 : 272)) }}
              >
                <Reply />
              </ScrollView>
              {!major && <Composer focused />}
            </>
          )}
        </>
      ) : (
        <>
          {space >= 135 * fontScale && !visit?.open && (
            <Briefing compact={space < 325 * fontScale} stripOnly={space < 225 * fontScale} />
          )}
          {showBean && (
            <View
              onLayout={(e) => {
                if (!visit?.open) setStage(e.nativeEvent.layout.height);
              }}
              style={[
                center,
                {
                  flexGrow: 1,
                  flexBasis: visit?.open ? 'auto' : 0,
                  minHeight: 80 * fontScale,
                },
              ]}
            >
              {visit && !visit.open && size >= 124 && visit.entrance !== 'Peek' && (
                <HiddenClue
                  visit={visit}
                  motion={motion}
                  compact={room < 260 || width < 360 || fontScale > 1.1}
                />
              )}
              <Bean
                size={size}
                room={room}
                visit={visit?.open || size >= 124 ? visit : undefined}
              />
            </View>
          )}
          {(!visit?.open || available >= 560) && (
            <View
              style={{ marginTop: showBean ? 0 : 'auto' }}
              onLayout={(e) => setComposerHeight(e.nativeEvent.layout.height)}
            >
              <Composer />
            </View>
          )}
        </>
      )}
      {visitorAvailable ? (
        <Button
          accessibilityLabel="Demo & AI"
          onPress={() => setPanel('Demo & AI')}
          style={[row, center, { gap: 6, alignSelf: 'center', paddingHorizontal: 16 }]}
        >
          <Icon name="info" size={16} color={colors.blue} />
          <Label size={13} weight="bold" color={colors.blue}>
            {judgeActive
              ? remaining === 0
                ? 'Live limit reached · Switch to demo'
                : 'Judge mode · ' +
                  (remaining !== undefined ? remaining + ' left' : 'Live AI') +
                  ' · Switch'
              : visitorActive
                ? 'xKiro AI · Manage'
                : judgeStatus !== 'off'
                  ? 'Demo · Judge access'
                  : 'Demo · Try real AI'}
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
