import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, ScrollView, View, useWindowDimensions } from 'react-native';
import { Composer } from './composer';
import { Officer } from '@/components/art/officer';
import { CasePortrait } from './cases/identity';
import { Insignia, Icon } from '@/components/art/symbols';
import { Label, Button, Screen, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import type { Member } from '@/services/precinct';
import { useSession } from './session';
import { currentLevel, useDemoRevision } from './academy/demo-progress';
import { getJailCaseStage, useJailMissionRevision } from './jail/mission-state';
import { dialogue, Pondering, ThinkingNotes } from './thinking';

function Previews() {
  const { roster, setPanel } = useSession();
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 350 || fontScale > 1.18;
  return (
    <View style={[row, { gap: 10, alignItems: 'stretch' }]}>
      {(['jail', 'academy'] as const).map((kind) => {
        const jail = kind === 'jail';
        const title = jail ? 'Jail' : 'Academy';
        const department = roster.filter((m) => m.kind === kind);
        const count = department.length;
        const featured = department.find((m) => m.kind === 'jail' && m.stage === 'Jailbreak') ?? department[0];
        const color = palette[kind].accent;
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
                flexWrap: 'wrap',
                gap: 7,
                paddingHorizontal: 10,
                paddingVertical: 10,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: color + '42',
                backgroundColor: jail ? '#302d34' : '#193537',
              },
              stacked && { flexDirection: 'column' },
            ]}
          >
            {featured ? (
              <View
                style={{
                  borderRadius: 11,
                  borderWidth: 1,
                  borderColor: color + '88',
                  overflow: 'hidden',
                  transform: [{ rotate: jail ? '-5deg' : '4deg' }],
                }}
              >
                <CasePortrait member={featured} size={width < 380 ? 32 : 38} />
              </View>
            ) : (
              <Insignia kind={kind} size={34} />
            )}
            <View style={stacked ? { alignItems: 'center' } : { flexGrow: 1, maxWidth: '100%' }}>
              <Label size={16} weight="heavy" color={color}>
                {title}
              </Label>
              <Label size={13} color={colors.paper}>
                {count} {jail ? 'suspect' : 'recruit'}
                {count === 1 ? '' : 's'}
              </Label>
            </View>
            {!stacked && <Icon name="right" size={14} color={color} />}
          </Button>
        );
      })}
    </View>
  );
}

export function DepartmentPreview({ kind }: { kind: Member['kind'] }) {
  useDemoRevision();
  useJailMissionRevision();
  const { roster, connected, setPanel } = useSession();
  const members = roster.filter((m) => m.kind === kind);
  const jail = kind === 'jail';
  const accent = palette[kind].accent;
  return (
    <View style={{ gap: 6 }}>
      {!members.length && (
        <Label color={colors.muted}>
          {jail
            ? 'No suspects on file. Tell Bean about a recurring habit.'
            : 'No recruits yet. Tell Bean what you practiced.'}
        </Label>
      )}
      {members.slice(0, 3).map((m) => (
        <Button
          key={m.id}
          onPress={() => {
            setPanel(undefined);
            router.push({ pathname: '/character', params: { id: m.id } });
          }}
          style={[row, { paddingVertical: 9, borderBottomWidth: 1, borderColor: colors.line }]}
        >
          <View style={{ overflow: 'hidden', borderRadius: 13 }}>
            <CasePortrait member={m} size={54} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Label weight="heavy">{m.name}</Label>
            <Label color={colors.muted} size={13}>
              {m.habit} ·{' '}
              {m.kind === 'jail'
                ? connected
                  ? m.stage
                  : getJailCaseStage(m.id, m.stage)
                : m.source === 'server'
                  ? m.rank
                  : 'Level ' + currentLevel(m.id, m.level)}
            </Label>
          </View>
          <Icon name="right" color={accent} size={18} />
        </Button>
      ))}
      <Button
        style={[row, center, { backgroundColor: accent + '18', borderRadius: 15, marginTop: 8 }]}
        onPress={() => {
          setPanel(undefined);
          router.navigate(jail ? '/jail' : '/academy');
        }}
      >
        <Label weight="heavy" color={accent}>
          {jail ? 'Open Jail' : 'Open Academy'} · {members.length}
        </Label>
        <Icon name="right" color={accent} size={16} />
      </Button>
    </View>
  );
}
function Bean({ size, hotline, toggle }: { size: number; hotline: boolean; toggle: () => void }) {
  const {
    motion,
    pending,
    uncertain,
    reply,
    draft,
    mood,
    references,
    intent,
    setPanel,
    transitions,
    preferences: { humor },
    name,
    failure,
  } = useSession();
  const [tap, setTap] = useState(0);
  const last = useRef(0);
  const count = useRef(0);
  const [calls, call] = useState(0);
  const [visits, visit] = useState(0);
  useFocusEffect(
    useCallback(() => {
      visit((v) => v + 1);
    }, []),
  );
  useEffect(() => {
    if (!tap) return;
    const timer = setTimeout(() => setTap(0), 2800);
    return () => clearTimeout(timer);
  }, [tap]);
  function inspect() {
    if (Date.now() - last.current < 700) return;
    if (Date.now() - last.current > 4500) count.current = 0;
    last.current = Date.now();
    setTap(++count.current);
  }
  const quiet =
    !!draft.trim() ||
    !!reply?.flagged ||
    references.length > 0 ||
    !!failure ||
    !!uncertain ||
    (mood !== undefined && mood < 2);
  const playful = !quiet && humor !== 'Off';
  const greeting = name ? "What's the situation, " + name + '?' : dialogue.greeting[0];
  function currentLine() {
    if (hotline)
      return playful ? dialogue.voice[calls % dialogue.voice.length] : 'The line is quiet.';
    if (quiet) return dialogue.support[tap % dialogue.support.length];
    if (tap) {
      if (!playful) return dialogue.tap[0];
      if (tap === 1) return dialogue.tap[humor === 'High' ? 2 : 1];
      return dialogue.repeat[(tap - 2) % dialogue.repeat.length];
    }
    if (intent) return dialogue[intent][intent === 'Mission' && !playful ? 0 : visits % 2];
    if (transitions.length)
      return transitions[0].stage === 'Jailbreak'
        ? 'A familiar face. We still have your notes.'
        : 'Back in containment. Your record stays intact.';
    if (playful && visits > 1) return dialogue.return[visits % dialogue.return.length];
    return humor === 'High' ? dialogue.greeting[1] : greeting;
  }
  const line = currentLine();
  const ring = {
    position: 'absolute',
    bottom: Math.round(size * 0.06),
    height: 50,
    width: 50,
    borderRadius: 25,
    borderWidth: 1.5,
  } as const;
  const radio = palette.academy.accent;
  return (
    <>
      <View style={[center, { width: size + 90, maxWidth: '100%' }]}>
        {hotline &&
          [1.1, 0.99].map((scale) => (
            <View
              key={scale}
              style={{
                position: 'absolute',
                width: size * scale,
                height: size * scale,
                borderRadius: size,
                backgroundColor: '#58f3d210',
                borderWidth: 1.5,
                borderColor: '#76e2bc50',
              }}
            />
          ))}
        <Button
          onPress={inspect}
          disabled={pending || hotline}
          accessibilityLabel="Tap Officer Bean"
        >
          <Pondering active={pending} motion={motion}>
            <Officer
              size={size}
              thinking={pending}
              happy={!!tap && playful && !hotline}
              motion={motion}
            />
          </Pondering>
        </Button>
        {!hotline && (
          <>
            <Button
              disabled={pending || !!uncertain}
              onPress={() => {
                Keyboard.dismiss();
                setTap(0);
                setPanel('Ask Bean');
              }}
              accessibilityLabel="Ask Bean"
              style={[
                center,
                ring,
                { left: 0, backgroundColor: '#324e7c', borderColor: '#739feb' },
              ]}
            >
              <Icon name="ask" color="#d8eaff" size={26} />
            </Button>
            <Button
              disabled={pending || !!uncertain}
              onPress={() => {
                Keyboard.dismiss();
                setTap(0);
                call((n) => n + 1);
                toggle();
              }}
              accessibilityLabel="Officer Hotline"
              style={[
                center,
                ring,
                { right: 0, backgroundColor: '#1f4449', borderColor: '#51958b' },
              ]}
            >
              <Icon name="phone" color={radio} size={23} />
            </Button>
          </>
        )}
      </View>
      <View style={[row, { gap: 7, marginTop: 8 }]}>
        <View style={{ width: 8, height: 8, backgroundColor: radio, borderRadius: 4 }} />
        <Label
          size={13}
          color={hotline ? radio : colors.blue}
          weight="bold"
          style={{ letterSpacing: 1.9 }}
        >
          {hotline ? 'OFFICER HOTLINE' : 'OFFICER BEAN'}
        </Label>
      </View>
      {pending ? (
        <ThinkingNotes checking={!!uncertain} />
      ) : (
        <Label
          accessibilityLiveRegion="polite"
          size={line.length > 32 ? 19 : line.length > 23 ? 21 : 25}
          style={{ textAlign: 'center', marginTop: 5, letterSpacing: -0.45 }}
          weight="heavy"
        >
          {line}
        </Label>
      )}
      {hotline && (
        <View style={[center, { gap: 16, marginTop: 20 }]}>
          <View style={[row, { gap: 4 }]}>
            {[4, 7, 12, 6, 16, 28, 18, 8, 14, 32, 23, 12, 6, 16, 24, 11, 5, 8, 4].map(
              (height, i) => (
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
              ),
            )}
          </View>
          <Label weight="bold" color={radio}>
            Preview • no call connected
          </Label>
          <Button
            onPress={toggle}
            style={[
              row,
              center,
              { paddingHorizontal: 22, minHeight: 50, backgroundColor: radio, borderRadius: 20 },
            ]}
          >
            <Icon name="back" color={colors.ink} size={20} />
            <Label weight="heavy" color={colors.ink}>
              Back to typing
            </Label>
          </Button>
        </View>
      )}
    </>
  );
}

export default function Headquarters() {
  const {
    data,
    running,
    visitorAvailable,
    visitorActive,
    setPanel,
    pending,
    modeLabel,
    uncertain,
    draft,
    references,
    intent,
    preferences,
    reply,
  } = useSession();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [focused, focus] = useState(false);
  const [hotline, setHotline] = useState(false);

  const [viewport, setViewport] = useState(0);
  const [composer, setComposer] = useState(0);
  const { height, width, fontScale } = useWindowDimensions();
  useFocusEffect(useCallback(() => () => setHotline(false), []));
  function reveal() {
    if (focused) scroll.current?.scrollToEnd({ animated: false });
  }
  useEffect(() => {
    if (focused) scroll.current?.scrollToEnd({ animated: false });
  }, [focused, viewport, composer]);
  const leads = !pending && !reply?.flagged && !!data?.leads.length && !hotline;
  const shortcut =
    !leads && !hotline && !pending && !reply?.flagged && !draft && !focused && running;
  // The navigator already reserves its bar and safe area. Use the measured
  // scroll viewport once instead of guessing the height of a device's tabs.
  const available = viewport || height;
  const compact = focused && available < 500;
  const space = available - (visitorAvailable ? 44 : 18) - (leads || shortcut ? 44 : 0);
  const size = hotline
    ? Math.max(146, Math.min(width * 0.72, 267, space - 350))
    : Math.max(
        compact ? 94 : 156,
        Math.min(
          274,
          width * 0.73,
          space -
            (composer || 200) -
            (compact ? 36 : 107) -
            66 * fontScale -
            (pending || (!draft && !references.length && (intent || preferences.humor === 'High'))
              ? 20
              : 0),
        ),
      );
  return (
    <Screen
      scrollRef={scroll}
      onLayout={(e) => setViewport(e.nativeEvent.layout.height)}
      onContentSizeChange={reveal}
      title="Habit Police"
      contentContainerStyle={{ gap: 8, paddingBottom: 10 }}
    >
      {!compact && <Previews />}
      <View style={[center, { flexGrow: 1, paddingVertical: 3 }]}>
        <Bean size={size} hotline={hotline} toggle={() => setHotline((v) => !v)} />
        {shortcut && (
          <Button style={[row, { paddingHorizontal: 12 }]} onPress={() => setPanel('Missions')}>
            <Icon name="history" color={colors.gold} size={18} />
            <Label
              numberOfLines={1}
              style={{ flexShrink: 1 }}
              size={14}
              color={colors.gold}
              weight="heavy"
            >
              Resume · {shortcut.title}
            </Label>
            <Icon name="right" size={15} color={colors.gold} />
          </Button>
        )}
        {leads && (
          <Button
            onPress={() => setPanel('Missions')}
            style={[row, { gap: 6, paddingHorizontal: 14 }]}
          >
            <Label style={{ flexShrink: 1 }} size={14} weight="heavy" color={colors.gold}>
              {data.leads.length === 1
                ? data.leads[0].announcement + ' Take a look'
                : data.leads.length + ' new faces to review'}
            </Label>
            <Icon name="right" size={14} color={colors.gold} />
          </Button>
        )}
      </View>
      {!hotline && (
        <View onLayout={(e) => setComposer(e.nativeEvent.layout.height)}>
          <Composer onFocusChange={focus} />
        </View>
      )}
      {visitorAvailable ? (
        <Button
          accessibilityLabel="Demo & AI"
          onPress={() => setPanel('Demo & AI')}
          style={[row, center, { gap: 6, alignSelf: 'center', paddingHorizontal: 16 }]}
        >
          <Icon name="info" size={16} color={colors.blue} />
          <Label size={13} weight="bold" color={colors.blue}>
            {visitorActive ? 'xKiro AI · Manage key' : 'Demo · Try real AI'}
          </Label>
        </Button>
      ) : (
        <Label size={12} color={colors.muted} style={{ textAlign: 'center' }}>
          {!pending && draft && !uncertain ? 'Unsent · ' : ''}
          {modeLabel}
        </Label>
      )}
    </Screen>
  );
}
