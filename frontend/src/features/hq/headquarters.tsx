import Svg, { Path } from 'react-native-svg';
import { CalendarLink } from '../agenda/calendar-link';
import { Today } from '../agenda/today';
import { crownAt, tapStage } from './tap-levels';
import { Spotlight } from './spotlight';
import { HiddenClue } from './hidden-clue';
import { SeasonScene } from '@/components/art/season-scene';
import { currentSeason } from '@/services/preferences';
import { Visitor, useVisitors, type Visit } from './visitors';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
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
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { useOpenChat } from '../chat/chat-screen';
import { useSession } from '../session';
import { dialogue, Pondering, ThinkingNotes } from './thinking';

export function DepartmentPreview({ kind }: { kind: 'jail' | 'academy' }) {
  const { data, onDuty: roster, pins, setPanel, appearance } = useSession();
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
            <Label weight="heavy">{appearance.names ? m.name : m.habit}</Label>
            {appearance.names && <Label size={14} color={colors.muted}>{m.habit}</Label>}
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
function Briefing({ compact, stripOnly, floatDate }: { compact: boolean; stripOnly: boolean; floatDate: boolean }) {
  const {
    shift,
    running,
    featured: mission,
    appearance,
    planner,
    onDuty,
    reply,
    data,
    setPanel,
    openMission,
  } = useSession();
  const narrow = useWindowDimensions().width < 365;
  if (reply?.flagged) return null;

  return (
    <View style={{ gap: 8 }}>
      {!stripOnly && (
        <View style={[row, { gap: 8 }]}>
          {(['jail', 'academy'] as const).map((kind) => {
            const jail = kind === 'jail',
              title = appearance.minimal ? (jail ? 'Bad Habits' : 'Good Habits') : jail ? 'Jail' : 'Academy',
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
                  setPanel(jail ? 'Jail' : 'Academy');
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
                  {(!appearance.minimal || !narrow) && <Insignia kind={kind} size={appearance.minimal ? 18 : 25} />}
                  <Label weight="heavy" size={appearance.minimal ? 14 : 15} color={color} style={{ flexShrink: 1 }}>
                    {compact && escaped ? 'Jailbreak' : title}
                  </Label>
                  <Label weight="bold" size={14}>
                    {members.length}
                  </Label>
                  <View style={{ flex: 1 }} />
                  <Icon name="down" size={13} color={color} />
                </View>
                {!compact && !appearance.minimal && (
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
      <View style={[row, { gap: 7 }]}>
        {!mission ? (
          <Button
            onPress={() => {
              Keyboard.dismiss();
              router.navigate('/planner');
            }}
            style={[
              row,
              { flex: 1, backgroundColor: '#223551', borderRadius: 16, paddingHorizontal: 12, gap: 8 },
            ]}
          >
            <Icon name="target" color={colors.blue} size={18} />
            <Label weight="heavy" size={15} style={{ flex: 1 }}>
              Today’s Shift
            </Label>
            <Label style={{ flexShrink: 1 }} size={13} color={colors.blue} weight="bold">
              {shift.due.length ||
              shift.watched.length ||
              shift.completed.length ||
              planner.personal.length || shift.recorded.length
                ? shift.summary
                : narrow ? 'Plan' : 'Plan your day'}
            </Label>
            <Icon name="right" color={colors.blue} size={14} />
          </Button>
        ) : (
        <Button
          style={[
            row,
            {
              flex: 1,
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
        {!floatDate && <CalendarLink compact />}
      </View>
    </View>
  );
}

function Bean({ size, room, visit: guest, floatDate }: { size: number; room: number; visit?: Visit; floatDate: boolean }) {
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const small = room < 260;
  const tight = room < 185;
  const {
    motion: allowMotion,
    appearance,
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
    preferences: { humor, season, tapGame, desk, minimalBean = true },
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
  // Uniforms are an appearance preference. Keep serious conversations quiet.
  const theme = !quiet && !pending ? currentSeason(season) : 'Off';
  const classic = desk && currentSeason(season) === 'Off';
  const decorated = theme !== 'Off';
  const combo = playful && !pending ? tap : 0;
  function inspect() {
    if (!tapGame) {
      setPanel('Bean chat');
      return;
    }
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
  const tapCount = (
    <View
      style={[
        row,
        {
          gap: 5,
          backgroundColor: '#101b30',
          borderRadius: 14,
          borderWidth: 1,
          borderColor: accent + '55',
          paddingHorizontal: 9,
          paddingVertical: 2,
        },
      ]}
    >
      <Insignia kind="academy" size={16} />
      <Label size={13} weight="heavy" color={accent} style={{ fontVariant: ['tabular-nums'] }}>
        {combo} {combo === 1 ? 'tap' : 'taps'}
      </Label>
    </View>
  );
  const greeting = small
    ? 'What’s the case?'
    : name
      ? "What's the situation, " + name + '?'
      : dialogue.greeting[0];
  function currentLine() {
    if (!tap && !failure && !uncertain && !reply?.flagged) {
      if (mood !== undefined && mood < 2) return 'No pressure. I’m here.';
      if (!intent && draft.trim() && !pending) return 'Check your note, then tap send.';
      if (references.length) return intent ? 'What should we look into?' : 'What’s the latest?';
      if (!draft.trim()) {
        if (!intent && mood !== undefined && mood >= 4) return 'What went right today?';
        if (intent && thread.length) return 'Want to continue our chat?';
        if (!intent && running) return 'I’ve got the clock, Detective.';
        if (!intent && roster.some((m) => m.kind === 'jail' && m.stage === 'Jailbreak'))
          return 'A habit came back. Want to plan a small next step?';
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
    if (intent === 'General') {
      if (!playful) return dialogue.greeting[0];
      if (visits > 1) return dialogue.return[visits % dialogue.return.length];
      return dialogue.greeting[humor === 'High' ? 1 : 2];
    }
    if (intent) return dialogue[intent][intent === 'Mission' && !playful ? 0 : visits % 2];

    if (transitions.length)
      return transitions[0].stage === 'Jailbreak'
        ? 'A familiar face. We still have your notes.'
        : 'Back in containment. Your record stays intact.';
    if (small) return greeting;
    if (playful && visits > 1) return dialogue.return[visits % dialogue.return.length];
    return humor === 'High' ? dialogue.greeting[1] : greeting;
  }
  function shortcut(chat: boolean, diameter: number) {
    const color = chat ? '#1675ED' : '#128846';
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
            width: diameter,
            height: diameter,
            borderRadius: diameter / 2,
            boxShadow: '0 3px 9px #05132555',
            backgroundColor: color,
            borderWidth: 1,
            borderColor: '#ffffff40',
          },
        ]}
      >
        <Svg width={diameter * 0.52} height={diameter * 0.52} viewBox="0 0 24 24" accessible={false}>
          <Path fill="#fff" d={chat
            ? 'M12 2C6 2 1.5 5.8 1.5 10.8c0 2.9 1.6 5.4 4.2 7-.2 1.4-1.2 2.9-2.2 3.9 2.5-.1 4.8-.9 6.4-2.2l2.1.2c6 0 10.5-3.9 10.5-8.9S18 2 12 2Z'
            : 'M6.5 1.9c.9-.2 1.6.2 2 1l1.8 4.2c.3.7.1 1.5-.5 2L8 10.6c1 2.1 3.3 4.5 5.5 5.5l1.5-1.9c.5-.6 1.3-.8 2-.5l4.2 1.9c.8.4 1.2 1.1 1 2l-.7 2.8c-.2.9-1.2 1.7-2.2 1.7C10 22.1 1.9 14 1.9 4.7c0-1 .7-2 1.7-2.2Z'} />
        </Svg>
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
          ? 'Tap the visitor to see what they need.'
          : guest.callback && !guest.link
            ? 'Back for another shift?'
            : guest.link
              ? 'Two files. One curious pattern.'
              : guest.guest.kind === 'jail'
                ? 'Tap our visitor to hear their story.'
                : 'Looks like we have backup!'
      : currentLine();
  // Anchor the shortcuts to Bean, even when the scene fills the stage.
  function shortcuts(portrait: number) {
    const button = Math.round(Math.min(88, Math.max(48, portrait * 0.29 + 7)));
    const offset = Math.max(button + 8, portrait * 0.38 + button * 0.18);
    const dateSize = Math.round(Math.min(50, Math.max(38, portrait * 0.10 + 21)));
    return (
      <>
        {floatDate && (
          <View pointerEvents="box-none" style={{
            position: 'absolute', top: '1%', zIndex: 4, width: Math.max(210, portrait + (appearance.minimal ? 24 : 64)),
            maxWidth: '100%', alignItems: 'flex-end',
          }}>
            <CalendarLink compact badgeSize={dateSize} />
          </View>
        )}
        <View pointerEvents="box-none" style={[row, {
          position: 'absolute', zIndex: 3, bottom: 0,
          width: 2 * offset + button, maxWidth: '100%', justifyContent: 'space-between',
        }]}>
          {shortcut(true, button)}
          {shortcut(false, button)}
        </View>
      </>
    );
  }
  if (appearance.minimal) {
    const diameter = Math.max(76, Math.min(room - 48, windowWidth * 0.52, minimalBean ? 232 : 152));
    const span = Math.min(windowWidth - 44, Math.max(232, diameter + 90));
    return (
      <View style={[center, { gap: tight ? 4 : 12 }]}>
        <View style={[center, { width: span, maxWidth: '100%', minHeight: floatDate ? 120 : 76 }]}>
          <Button accessibilityLabel="Talk to Officer Bean" onPress={() => setPanel('Bean chat')}
            disabled={pending || !!uncertain}
            style={[center, {
              width: diameter, height: diameter, borderRadius: diameter / 2,
              backgroundColor: minimalBean ? '#88BFFF12' : '#FFCF6610',
              borderWidth: 1, borderColor: minimalBean ? '#88BFFF35' : '#FFCF6640',
            }]}>
            {minimalBean ? <Officer size={Math.round(diameter * 0.88)} motion={false} happy thinking={pending} /> :
              <Icon name="hq" color={colors.gold} size={Math.round(diameter * 0.59)} />}
          </Button>
          {shortcuts(diameter)}
        </View>
        {pending ? <ThinkingNotes checking={!!uncertain} /> :
          <Label size={small ? 16 : 19} weight="heavy">Officer Bean</Label>}
      </View>
    );
  }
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
      <View style={[center, { width: decorated || classic ? '100%' : Math.max(235, size + 64), maxWidth: '100%' }]}>
        {decorated && combo === 7 && motion && (
          <Spotlight tint="#ffcf65" motion height={size} burst />
        )}
        {level > 0 && motion && (
          <Spotlight key={level} tint={accent} motion={motion} height={size} burst />
        )}
        <Pressable
          style={[{ zIndex: 1 }, decorated && center, decorated && { height: size }]}
          accessibilityRole="button"
          ref={hqBean}
          collapsable={false}
          onPress={inspect}
          disabled={pending}
          accessibilityLabel={tapGame ? "Tap Officer Bean" : "Talk to Officer Bean"}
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
        {shortcuts(size)}
      </View>
      {tight && combo > 0 && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            right: 6,
          }}
        >
          {tapCount}
        </View>
      )}
      {(room >= 116 || pending) && (
        <View style={{ alignItems: 'center', maxWidth: '100%' }}>
          {combo > 0 && !tight ? (
            <View style={{ marginTop: small ? 0 : 3 }}>{tapCount}</View>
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
  const openChat = useOpenChat();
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
        {preferences.humor === 'Off' ? 'Voice calls aren’t available yet. Send a written message instead.' : dialogue.voice[0]}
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
        onPress={openChat}
      >
        <Label weight="heavy" color={colors.ink}>
          Chat with Bean
        </Label>
      </Button>
      <Button style={{ paddingHorizontal: 24 }} onPress={() => setPanel(undefined)}>
        <Label weight="heavy" color={radio}>
          Return to HQ
        </Label>
      </Button>
    </View>
  );
}
export default function Headquarters() {
  const {
    reload,
    appearance,
    preferences,
    shift,
    pins,
    featured,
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
    mood,
  } = useSession();
  const backdrop = currentSeason(preferences.season);
  const [stageTop, setStageTop] = useState(0);
  const visit = useVisitors();
  const [viewport, setViewport] = useState(0);
  const [stage, setStage] = useState(0);
  const { height, width, fontScale } = useWindowDimensions();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const inset = useKeyboardInset();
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
  const floatDate = showBean && room >= 188 && !visit;
  const caption = room < 116 ? 0 : room < 185 ? 36 : room < 260 ? 58 : 84;
  const size = Math.max(80, Math.min(412, width * 0.94, (stage || 280) - caption * fontScale));
  return (
    <Screen
      offline={<View style={[center, { flex: 1, gap: 14 }]}>
        <Label weight="heavy">Connection paused</Label>
        <CalendarLink />
        <Button onPress={reload}><Label color={colors.blue}>Retry connection</Label></Button>
      </View>}
      backdrop={
        preferences.desk && !focused && panel !== 'Discovery' && !visit?.open &&
        !reply?.flagged && (mood === undefined || mood >= 2) && (
          <SeasonScene
            season={backdrop}
            motion={motion && !panel}
            height={height}
            stage={{ top: stageTop, viewport, size }}
          />
        )
      }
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
            <Briefing floatDate={floatDate} compact={space < 325 * fontScale} stripOnly={space < 225 * fontScale || (preferences.showShift && !!shift.watched.length)} />
          )}
          {showBean && (
            <View
              onLayout={(e) => {
                if (!visit?.open) {
                  setStage(e.nativeEvent.layout.height);
                  setStageTop(e.nativeEvent.layout.y);
                }
              }}
              style={[
                center,
                {
                  flexGrow: 1,
                  flexBasis: visit?.open ? 'auto' : 0,
                  minHeight: appearance.minimal ? 126 : (preferences.showShift && pins.length > 0 && !compact && !visit?.open ? 198 : 80) * fontScale,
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
                floatDate={floatDate}
                size={size}
                room={room}
                visit={visit?.open || size >= 124 ? visit : undefined}
              />
            </View>
          )}
          {preferences.showShift && !visit?.open && !inset &&
            (!!pins.length || !!featured || shift.storageError) && <Today />}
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
