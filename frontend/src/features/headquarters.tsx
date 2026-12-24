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
import {
  getAcademyPortrait,
  getJailPortrait,
  getJailCaseStage,
  useJailMissionRevision,
} from './jail/mission-state';
import { dialogue, Pondering, ThinkingNotes } from './thinking';

type Department = Member['kind'];
function Previews({ open, setOpen }: { open?: Department; setOpen: (value?: Department) => void }) {
  useDemoRevision();
  useJailMissionRevision();
  const { roster: members, connected } = useSession();
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 345 || fontScale > 1.2;

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(['jail', 'academy'] as const).map((kind) => {
          const jail = kind === 'jail';
          const count = members.filter((m) => m.kind === kind).length;
          const expanded = open === kind;
          return (
            <Button
              key={kind}
              accessibilityState={{ expanded }}
              onPress={() => setOpen(expanded ? undefined : kind)}
              style={[
                row,
                stacked ? { flexDirection: 'column' } : { flexWrap: 'wrap' },
                {
                  flex: 1,
                  borderRadius: 18,
                  backgroundColor: palette.hq.panel,
                  paddingVertical: 14,
                  paddingLeft: width < 380 ? 9 : 12,
                  paddingRight: stacked ? 9 : 28,
                  gap: 6,
                  borderColor: expanded ? palette[kind].accent : colors.line,
                  borderWidth: 1,
                },
              ]}
            >
              <Insignia kind={kind} size={width < 380 ? 30 : 35} />
              <View style={stacked ? { alignItems: 'center' } : { flexGrow: 1, maxWidth: '100%' }}>
                <Label size={16} weight="heavy">
                  {jail ? 'Jail' : 'Academy'}
                </Label>
                <Label size={13} color={colors.muted}>
                  {count} {jail ? 'suspect' : 'recruit'}
                  {count === 1 ? '' : 's'}
                </Label>
              </View>
              <View style={{ position: 'absolute', right: 9, alignSelf: 'center' }}>
                <Icon name={expanded ? 'up' : 'down'} size={14} color={colors.muted} />
              </View>
            </Button>
          );
        })}
      </View>
      {open && (
        <View
          style={{
            backgroundColor: palette.hq.panel,
            borderRadius: 16,
            paddingHorizontal: 14,
            paddingTop: 6,
          }}
        >
          {!members.some((m) => m.kind === open) && (
            <Label size={14} color={colors.muted} style={{ paddingVertical: 10 }}>
              {open === 'jail'
                ? 'No open files. Report a recurring habit to start a trail.'
                : 'No recruits yet. Tell Bean about something you practiced.'}
            </Label>
          )}
          {members
            .filter((m) => m.kind === open)
            .slice(0, 2)
            .map((m) => (
              <Button
                key={m.id}
                style={[row, { paddingVertical: 4 }]}
                onPress={() => {
                  setOpen(undefined);
                  router.push({ pathname: '/character', params: { id: m.id } });
                }}
              >
                <CasePortrait
                  member={
                    connected || m.leadId
                      ? m
                      : {
                          ...m,
                          portrait:
                            m.kind === 'jail'
                              ? getJailPortrait(m.id, m.portrait)
                              : getAcademyPortrait(m.id, m.portrait),
                        }
                  }
                  size={40}
                />
                <Label size={14} weight="bold" style={{ flex: 1 }}>
                  {m.name}
                </Label>
                <Label color={colors.muted} size={13}>
                  {m.kind === 'jail'
                    ? connected
                      ? m.stage
                      : getJailCaseStage(m.id, m.stage)
                    : m.source === 'server'
                      ? m.rank
                      : `Level ${currentLevel(m.id, m.level)}`}
                </Label>
              </Button>
            ))}
          <Button
            style={[row, { borderTopWidth: 1, borderColor: colors.line }]}
            onPress={() => {
              setOpen(undefined);
              router.navigate(open === 'jail' ? '/jail' : '/academy');
            }}
          >
            <Label weight="bold" size={14} color={palette[open].accent}>
              See all {open === 'jail' ? 'suspects' : 'recruits'}
            </Label>
            <Icon name="right" size={14} color={palette[open].accent} />
          </Button>
        </View>
      )}
    </View>
  );
}
function Bean({ size, hotline, toggle }: { size: number; hotline: boolean; toggle: () => void }) {
  const {
    motion,
    pending,
    uncertain,
    reply,
    answer,
    draft,
    mood,
    reference,
    intent,
    setPanel,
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
    !!answer?.flagged ||
    !!reference ||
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
    if (playful && visits > 1) return dialogue.return[visits % dialogue.return.length];
    return humor === 'High' ? dialogue.greeting[1] : greeting;
  }
  const line = currentLine();
  const ring = {
    position: 'absolute',
    bottom: Math.round(size * 0.06),
    height: 48,
    width: 48,
    borderRadius: 24,
    borderWidth: 1.5,
  } as const;
  const radio = palette.academy.accent;
  return (
    <>
      <View style={[center, { width: size + 82, maxWidth: '100%' }]}>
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
                { left: 0, backgroundColor: '#383444', borderColor: '#94764b' },
              ]}
            >
              <Icon name="ask" color={colors.gold} size={25} />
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
                { right: 0, backgroundColor: '#203d43', borderColor: '#40716c' },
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
          color={hotline ? radio : colors.muted}
          weight="bold"
          style={{ letterSpacing: 1.4 }}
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
                    opacity: 0.4 + height / 55,
                  }}
                />
              ),
            )}
          </View>
          <Label weight="bold" color={radio}>
            Voice preview · No call connected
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
    visitorAvailable,
    visitorActive,
    setPanel,
    pending,
    modeLabel,
    uncertain,
    draft,
    reference,
    intent,
    preferences,
    reply,
    answer,
  } = useSession();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [focused, focus] = useState(false);
  const [hotline, setHotline] = useState(false);
  const [open, setOpen] = useState<Department>();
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
  const leads = !pending && !reply?.flagged && !answer?.flagged && !!data?.leads.length && !hotline;
  const space =
    (viewport || height - 144) - (visitorAvailable ? 44 : 18) - (leads ? 44 : 0) - (open ? 145 : 0);
  const size = hotline
    ? Math.max(130, Math.min(width * 0.72, 267, space - 375))
    : Math.max(
        focused ? 88 : 112,
        Math.min(
          267,
          width * 0.74,
          space -
            (composer || 200) -
            120 -
            65 * fontScale -
            (pending || intent || reference || preferences.humor === 'High' ? 22 : 0),
        ),
      );
  return (
    <Screen
      scrollRef={scroll}
      onLayout={(e) => setViewport(e.nativeEvent.layout.height)}
      onContentSizeChange={reveal}
      title="Habit Police"
      contentContainerStyle={{ gap: open ? 5 : 9, paddingBottom: 8 }}
    >
      <Previews open={open} setOpen={setOpen} />
      <View style={[center, { flexGrow: 1, paddingVertical: 3 }]}>
        <Bean size={size} hotline={hotline} toggle={() => setHotline((v) => !v)} />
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
          style={[row, center, { gap: 6 }]}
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
