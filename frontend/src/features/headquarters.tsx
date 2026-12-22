import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { MoodPicker } from '@/components/mood';
import { Officer } from '@/components/art/officer';
import { CasePortrait } from './cases/identity';
import { Insignia, Icon } from '@/components/art/symbols';
import { Label, Button, Screen, center, row } from '@/components/ui';
import { colors, palette, typeface } from '@/constants/precinct';
import type { Member } from '@/services/precinct';
import { useSession } from './session';
import { currentLevel, useDemoRevision } from './academy/demo-progress';
import {
  getAcademyPortrait,
  getJailPortrait,
  getJailCaseStage,
  useJailMissionRevision,
} from './jail/mission-state';
import { Pondering, ThinkingNotes } from './thinking';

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
                stacked && { flexDirection: 'column' },
                {
                  flex: 1,
                  borderRadius: 18,
                  backgroundColor: palette.hq.panel,
                  paddingVertical: 14,
                  paddingHorizontal: width < 380 ? 9 : 12,
                  gap: 6,
                  borderColor: expanded ? palette[kind].accent : colors.line,
                  borderWidth: 1,
                },
              ]}
            >
              <Insignia kind={kind} size={width < 380 ? 30 : 35} />
              <View style={stacked ? { alignItems: 'center' } : { flex: 1 }}>
                <Label size={16} weight="heavy">
                  {jail ? 'Jail' : 'Academy'}
                </Label>
                <Label size={13} color={colors.muted}>
                  {count} {jail ? 'suspect' : 'recruit'}
                  {count === 1 ? '' : 's'}
                </Label>
              </View>
              <Icon name={expanded ? 'up' : 'down'} size={14} color={colors.muted} />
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
          {members
            .filter((m) => m.kind === open)
            .slice(0, 2)
            .map((m) => (
              <Button
                key={m.id}
                style={[row, { paddingVertical: 4 }]}
                onPress={() => router.push({ pathname: '/character', params: { id: m.id } })}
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
const chips = ['I kept scrolling', 'I studied', 'I felt stressed'];
function Composer({
  input,
}: {
  input: React.RefObject<React.ComponentRef<typeof TextInput> | null>;
}) {
  const { draft, setDraft, suggestions, submit, mood, setMood, pending, busy, failure, uncertain } =
    useSession();
  const [focused, focus] = useState(false);
  const { width } = useWindowDimensions();

  const disabled = !!busy || pending || !draft.trim() || mood === undefined;
  function send() {
    if (disabled) return;
    Keyboard.dismiss();
    void submit();
  }
  return (
    <View style={{ gap: 9 }}>
      <MoodPicker value={mood} select={setMood} disabled={pending || !!uncertain} />
      {!!failure && (
        <Label accessibilityRole="alert" size={14} color={colors.gold}>
          {failure}
        </Label>
      )}
      {uncertain && (
        <Button
          style={[center, { backgroundColor: colors.blue, borderRadius: 14 }]}
          disabled={pending}
          onPress={send}
        >
          <Label weight="bold" color={colors.ink}>
            {pending ? 'Checking…' : 'Check history'}
          </Label>
        </Button>
      )}
      <View
        style={[
          row,
          {
            backgroundColor: '#293b56',
            padding: 8,
            paddingLeft: 16,
            borderWidth: 1.5,
            borderColor: focused ? colors.blue : '#486182',
            borderRadius: 23,
          },
        ]}
      >
        <TextInput
          ref={input}
          onFocus={() => focus(true)}
          onBlur={() => focus(false)}
          editable={!pending && !uncertain}
          maxLength={5000}
          value={draft}
          onChangeText={setDraft}
          accessibilityLabel="Report anything"
          placeholder="Report anything…"
          placeholderTextColor={colors.muted}
          onSubmitEditing={send}
          returnKeyType="send"
          style={{
            fontSize: 17,
            color: colors.paper,
            fontFamily: typeface.body,
            flex: 1,
            minWidth: 0,
            minHeight: 44,
            outlineWidth: 0,
          }}
        />
        <Button
          disabled={disabled || !!uncertain}
          accessibilityLabel="Send report"
          accessibilityHint="Enter text and choose a mood first"
          onPress={send}
          style={[
            center,
            {
              backgroundColor: disabled || uncertain ? '#365fa6' : colors.primary,
              borderRadius: 16,
              width: 46,
              height: 46,
            },
          ]}
        >
          {pending && !uncertain ? (
            <ActivityIndicator accessibilityLabel="Sending report" color={colors.paper} />
          ) : (
            <Icon name="send" color={!disabled ? 'white' : '#c4daff'} size={26} />
          )}
        </Button>
      </View>
      {suggestions && !uncertain && (
        <View style={[row, { flexWrap: 'wrap', gap: 6 }]}>
          {chips.map((chip) => (
            <Button
              key={chip}
              disabled={pending}
              onPress={() => {
                setDraft((old) =>
                  (old + (old && !/\s$/.test(old) ? ' ' : '') + chip).slice(0, 5000),
                );
                input.current?.focus();
              }}
              style={{ flexGrow: 1 }}
            >
              <View
                style={[
                  center,
                  {
                    backgroundColor: '#202e45',
                    paddingHorizontal: width < 380 ? 6 : 9,
                    paddingVertical: 8,
                    borderRadius: 20,
                    borderColor: '#354660',
                    borderWidth: 1,
                  },
                ]}
              >
                <Label size={13} weight="bold" color="#dbe6fa">
                  {chip}
                </Label>
              </View>
            </Button>
          ))}
        </View>
      )}
    </View>
  );
}
export default function Headquarters() {
  const {
    data,
    name,
    visitorAvailable,
    visitorActive,
    setPanel,
    motion,
    panel,
    pending,
    modeLabel,
    reply,
    uncertain,
    failure,
    draft,
  } = useSession();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // Keep the focused field above a resized viewport or software keyboard.
  function revealComposer() {
    if (input.current?.isFocused()) scroll.current?.scrollToEnd({ animated: false });
  }
  const { height, width } = useWindowDimensions();
  const [open, setOpen] = useState<Department>();
  // Extra lines under Officer Bean shrink him instead of pushing the composer off screen.
  const footerSpace = (visitorAvailable ? 24 : 0) + (pending ? 64 : data?.leads.length ? 44 : 0);
  const size = open
    ? Math.max(112, Math.min(205, height - 721))
    : Math.max(130, Math.min(267, width * 0.74, height - 550 - footerSpace - (failure ? 66 : 0)));
  const happy = panel === 'Reaction' && !reply?.flagged;
  return (
    <Screen
      scrollRef={scroll}
      onLayout={revealComposer}
      onContentSizeChange={revealComposer}
      title="Habit Police"
      contentContainerStyle={{ gap: open ? 5 : 10, paddingBottom: 10 }}
    >
      <Previews open={open} setOpen={setOpen} />
      <View style={[center, { flexGrow: 1, paddingVertical: open ? 0 : 3 }]}>
        <Pondering active={pending} motion={motion}>
          <Officer size={size} thinking={pending} happy={happy} motion={motion} />
        </Pondering>
        <View style={[row, { gap: 7, marginTop: 6 }]}>
          <View
            style={{
              width: 8,
              height: 8,
              backgroundColor: palette.academy.accent,
              borderRadius: 4,
            }}
          />
          <Label size={13} color={colors.muted} weight="bold" style={{ letterSpacing: 1.4 }}>
            OFFICER BEAN
          </Label>
        </View>
        <Label
          accessibilityLiveRegion="polite"
          size={width < 380 ? 25 : 28}
          style={{ textAlign: 'center', marginTop: 6, letterSpacing: -0.6 }}
          weight="heavy"
        >
          {pending
            ? uncertain
              ? 'Checking the log…'
              : 'Thinking it over…'
            : happy
              ? 'Got it, Detective!'
              : name
                ? 'What’s up, ' + name + '?'
                : 'What’s up, Detective?'}
        </Label>
        {pending && !uncertain && <ThinkingNotes motion={motion} />}
        {!pending && !!data?.leads.length && (
          <Button
            onPress={() => setPanel('Missions')}
            style={[row, { gap: 6, paddingHorizontal: 14 }]}
          >
            <Label size={14} weight="heavy" color={colors.gold}>
              {data.leads.length === 1
                ? data.leads[0].announcement + ' Take a look'
                : data.leads.length + ' new faces to review'}
            </Label>
            <Icon name="right" size={14} color={colors.gold} />
          </Button>
        )}
      </View>
      <Composer input={input} />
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
