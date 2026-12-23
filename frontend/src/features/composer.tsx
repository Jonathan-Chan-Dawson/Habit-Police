import { router } from 'expo-router';
import { useState, useRef, useLayoutEffect } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Icon } from '@/components/art/symbols';
import { MoodPicker } from '@/components/mood';
import { Button, Label, ListLink, center, row } from '@/components/ui';
import { colors, palette, typeface } from '@/constants/precinct';
import type { DraftReference, Member, Intent } from '@/services/precinct';
import { useSession } from './session';

// Modes for Mission: Will Have to modify slightly

const modes = {
  Mission: {
    title: 'Give me a mission',
    hint: 'What’s your goal?',
    starter: 'I want a small mission to ',
    icon: 'missions',
    accent: colors.gold,
  },
  Advice: {
    title: 'Give me advice',
    hint: 'What feels tricky?',
    starter: 'I could use advice on ',
    icon: 'idea',
    accent: palette.academy.accent,
  },
  Investigate: {
    title: 'Investigate',
    hint: 'What happened first?',
    starter: 'Help me understand why ',
    icon: 'search',
    accent: '#c5adff',
  },
} as const;
const kinds = ['Case', 'Recruit', 'Mission', 'Recent report'] as const;
const icons = {
  Case: 'jail',
  Recruit: 'academy',
  Mission: 'missions',
  'Recent report': 'send',
} as const;
function memberRef(m: Member): DraftReference {
  return {
    kind: m.kind === 'jail' ? 'Case' : 'Recruit',
    id: m.id,
    title: m.name,
    preview: m.habit,
  };
}

export function AskAbout({ member }: { member: Member }) {
  const { reference, setReference, pending, uncertain } = useSession();
  const [confirm, setConfirm] = useState(false);
  const next = memberRef(member);
  function open() {
    if (
      !confirm &&
      reference &&
      (reference.id !== next.id || reference.kind !== next.kind)
    ) {
      setConfirm(true);
      return;
    }
    setConfirm(false);
    setReference(next);
    router.dismissTo('/');
  }
  return (
    <View style={{ gap: 4 }}>
      {confirm && (
        <Label>
          Replace “{reference?.title}” with “{member.name}” in your HQ draft?
        </Label>
      )}
      <Button
        disabled={pending || !!uncertain}
        onPress={open}
        style={[
          row,
          center,
          {
            paddingHorizontal: 12,
            backgroundColor: colors.ink,
            borderRadius: 16,
          },
        ]}
      >
        <Icon name="ask" color={colors.blue} />
        <Label style={{ flexShrink: 1 }} weight="bold" color={colors.blue}>
          {pending || uncertain ?
            'Finish your report at HQ'
          : confirm ?
            'Replace reference'
          : 'Ask Bean about this ' + next.kind.toLowerCase()}
        </Label>
      </Button>
      {confirm && (
        <Button onPress={() => setConfirm(false)} style={center}>
          <Label>Cancel</Label>
        </Button>
      )}
    </View>
  );
}

function Picker() {
  const { roster, data, setPanel, setReference, active, connected, demoTasks } =
    useSession();
  const [kind, setKind] = useState<DraftReference['kind']>();
  if (!kind)
    return (
      <>
        <Label size={14} color={colors.muted}>
          Keep one item beside your draft. It stays on this device.
        </Label>
        {kinds.map((k) => (
          <ListLink
            key={k}
            title={k}
            icon={<Icon name={icons[k]} color={colors.blue} />}
            onPress={() => setKind(k)}
          />
        ))}
      </>
    );
  const items: DraftReference[] =
    kind === 'Recent report' ?
      (data?.reports ?? []).map((r) => ({
        kind,
        id: r.id,
        title: new Date(r.createdAt).toLocaleString(),
        preview: r.text,
      }))
    : kind === 'Mission' ?
      [...active, ...(connected ? [] : demoTasks)].map((m) => ({
        kind,
        id: m.id,
        title: m.title,
        preview:
          roster.find(
            (person) => person.id === ('caseId' in m ? m.caseId : m.memberId),
          )?.name ?? 'Open mission',
      }))
    : roster.map(memberRef).filter((r) => r.kind === kind);
  return (
    <>
      <Button style={row} onPress={() => setKind(undefined)}>
        <Icon name="back" color={colors.blue} />
        <Label weight="bold" color={colors.blue}>
          {kind}
        </Label>
      </Button>
      {!items.length && (
        <Label color={colors.muted}>
          {kind === 'Mission' ?
            'No open missions. Check Dispatch for new leads.'
          : 'No entries on file yet.'}
        </Label>
      )}
      {items.map((item) => (
        <Button
          key={item.id}
          style={{
            paddingVertical: 12,
            gap: 4,
            borderBottomWidth: 1,
            borderColor: colors.line,
          }}
          onPress={() => {
            setReference(item);
            setPanel(undefined);
          }}
        >
          <Label weight="heavy">{item.title}</Label>
          <Label numberOfLines={2} color={colors.muted} size={14}>
            {item.preview}
          </Label>
        </Button>
      ))}
    </>
  );
}

export function ComposerPanel() {
  const {
    panel,
    setPanel,
    setIntent,
    reference,
    setReference,
    submit,
    visitorActive,
    connected,
  } = useSession();
  const close = () => setPanel(undefined);
  if (panel === 'Add reference') return <Picker />;
  if (panel === 'Ask Bean')
    return (
      <>
        <Label size={14} color={colors.muted}>
          Pick a prompt. Nothing sends until you say so.
        </Label>
        {(Object.keys(modes) as Intent[]).map((intent) => {
          const m = modes[intent];
          return (
            <ListLink
              key={intent}
              title={m.title}
              icon={<Icon name={m.icon} color={m.accent} />}
              onPress={() => {
                setIntent(intent);
                close();
              }}
            />
          );
        })}
        <ListLink
          title="What's new"
          icon={<Icon name="info" color={colors.blue} />}
          onPress={() => setPanel('Case History')}
        />
      </>
    );
  if (panel === 'Reference' && reference)
    return (
      <View style={{ gap: 10 }}>
        <Label color={colors.blue}>
          {reference.kind} · Only visible to you
        </Label>
        <Label weight="heavy">{reference.title}</Label>
        <Label>{reference.preview}</Label>
        <ListLink
          title="Replace"
          icon={<Icon name="plus" />}
          onPress={() => setPanel('Add reference')}
        />
        <ListLink
          title="Remove"
          icon={<Icon name="close" />}
          onPress={() => {
            setReference(undefined);
            close();
          }}
        />
      </View>
    );
  return (
    <View style={{ gap: 14 }}>
      <Label>
        {visitorActive ?
          'Only your typed note, mood and key go to xKiro via Vercel for a reply. No case is saved.'
        : connected ?
          'This saves a regular report. Your words can count as evidence or update missions.'
        : 'This adds a regular demo report and may update sample cases. Replies are prewritten.'
        }
      </Label>
      {reference && (
        <Label color={colors.gold}>
          References aren’t supported here. “{reference.title}” will stay out of
          the report.
        </Label>
      )}
      <Button
        style={[
          center,
          { backgroundColor: colors.blue, borderRadius: 16, minHeight: 50 },
        ]}
        onPress={() => {
          close();
          void submit();
        }}
      >
        <Label weight="heavy" color={colors.ink}>
          {reference ?
            'Send without reference'
          : visitorActive ?
            'Send for reply'
          : 'Send as report'}
        </Label>
      </Button>
      <Button style={center} onPress={close}>
        <Label>Keep editing</Label>
      </Button>
    </View>
  );
}

export function Composer({
  onFocusChange,
}: {
  onFocusChange: (value: boolean) => void;
}) {
  const {
    draft,
    setDraft,
    suggestions,
    submit,
    mood,
    setMood,
    pending,
    busy,
    failure,
    uncertain,
    reference,
    setReference,
    intent,
    setIntent,
    setPanel,
    preferences: { guidance },
  } = useSession();
  const [focused, focus] = useState(false);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const { width, fontScale } = useWindowDimensions();
  const mode = intent && modes[intent];
  const accent = mode?.accent ?? colors.blue;
  const locked = pending || !!uncertain;
  const disabled = !!busy || pending || !draft.trim() || mood === undefined;
  const [height, setHeight] = useState(44);
  const limit = 4 * 23 * fontScale;
  // A textarea's scrollHeight includes its current height. Collapse before measuring deletions.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    const field = input.current as unknown as HTMLTextAreaElement | null;
    if (!field) return;
    field.style.outline = 'none';
    field.style.height = '0px';
    field.style.height = Math.min(limit, field.scrollHeight) + 'px';
  }, [draft, width, limit, mode]);
  function send() {
    if (disabled) return;
    Keyboard.dismiss();
    if (!uncertain && (reference || intent)) setPanel('Review send');
    else void submit();
  }
  const starters =
    mode ?
      [mode.starter]
    : ['I kept scrolling', 'I studied', 'I felt stressed'];
  const showStarters =
    !locked &&
    suggestions &&
    (mode ? !draft : (
      guidance === 'Guided' || (guidance === 'Balanced' && !draft)
    ));
  return (
    <View style={{ gap: 9 }}>
      <MoodPicker value={mood} select={setMood} disabled={locked} />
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
      {(mode || reference) && (
        <View style={[row, { gap: 6, flexWrap: 'wrap' }]}>
          {mode && (
            <Button
              accessibilityLabel="Remove intent"
              disabled={locked}
              onPress={() => setIntent(undefined)}
              style={[
                row,
                {
                  backgroundColor: accent + '20',
                  borderRadius: 18,
                  paddingHorizontal: 12,
                  gap: 6,
                },
              ]}
            >
              <Icon name={mode.icon} color={accent} size={17} />
              <Label size={14} color={accent} weight="heavy">
                {intent}
              </Label>
              <Icon name="close" size={16} color={accent} />
            </Button>
          )}
          {reference && (
            <View
              style={[
                row,
                {
                  flex: 1,
                  minWidth: 150,
                  gap: 0,
                  backgroundColor: palette.hq.panel,
                  borderRadius: 18,
                },
              ]}
            >
              <Button
                disabled={locked}
                accessibilityLabel={'Preview reference: ' + reference.title}
                style={[row, { flex: 1, paddingLeft: 12, gap: 6 }]}
                onPress={() => setPanel('Reference')}
              >
                <Icon
                  name={icons[reference.kind]}
                  color={colors.blue}
                  size={17}
                />
                <Label style={{ flex: 1 }} numberOfLines={1} size={14}>
                  {reference.title}
                </Label>
              </Button>
              <Button
                disabled={locked}
                accessibilityLabel="Remove reference"
                style={[center, { width: 44 }]}
                onPress={() => setReference(undefined)}
              >
                <Icon name="close" size={17} />
              </Button>
            </View>
          )}
        </View>
      )}
      <View
        style={[
          row,
          {
            backgroundColor: '#293b56',
            gap: 5,
            padding: 7,
            borderWidth: 1.5,
            borderColor: focused || mode ? accent : '#486182',
            borderRadius: 23,
          },
        ]}
      >
        <Button
          disabled={locked}
          accessibilityLabel={reference ? 'Manage reference' : 'Add reference'}
          onPress={() => {
            Keyboard.dismiss();
            setPanel(reference ? 'Reference' : 'Add reference');
          }}
          style={[center, { width: 44 }]}
        >
          <Icon name="plus" color={colors.blue} />
        </Button>
        <TextInput
          ref={input}
          hitSlop={{ top: 11, bottom: 11 }}
          multiline
          numberOfLines={Platform.OS === 'web' ? 1 : undefined}
          submitBehavior="newline"
          onFocus={() => {
            focus(true);
            onFocusChange(true);
          }}
          onBlur={() => {
            focus(false);
            onFocusChange(false);
          }}
          editable={!locked}
          maxLength={5000}
          value={draft}
          onChangeText={setDraft}
          onContentSizeChange={
            Platform.OS === 'web' ?
              undefined
            : (e) => setHeight(Math.ceil(e.nativeEvent.contentSize.height))
          }
          accessibilityLabel={mode?.hint ?? 'Report anything'}
          placeholder={mode?.hint ?? 'Report anything…'}
          placeholderTextColor={colors.muted}
          style={{
            fontSize: 17,
            lineHeight: 23,
            paddingVertical: 0,
            paddingHorizontal: 0,
            color: colors.paper,
            fontFamily: typeface.body,
            flex: 1,
            minWidth: 0,
            minHeight: 23 * fontScale,
            height:
              Platform.OS === 'web' ? 23 * fontScale : Math.min(height, limit),
            outlineWidth: 0,
          }}
        />
        <Button
          disabled={disabled || !!uncertain}
          accessibilityLabel={
            mode ? 'Review ' + intent + ' report'
            : reference ?
              'Review report'
            : 'Send report'
          }
          accessibilityHint="Enter text and choose a mood first"
          onPress={send}
          style={[
            center,
            {
              backgroundColor:
                mode ? accent
                : disabled || uncertain ? '#365fa6'
                : colors.primary,
              opacity: mode && disabled ? 0.55 : 1,
              borderRadius: 16,
              width: 46,
              height: 46,
            },
          ]}
        >
          {pending && !uncertain ?
            <ActivityIndicator
              accessibilityLabel="Sending report"
              color={colors.paper}
            />
          : <Icon
              name={mode?.icon ?? 'send'}
              color={
                mode ? colors.ink
                : !disabled ?
                  'white'
                : '#c4daff'
              }
              size={25}
            />
          }
        </Button>
      </View>
      {guidance === 'Guided' && !locked && (
        <Label color={colors.muted} size={14}>
          {mood === undefined ?
            'Pick a mood, even if it’s 0.'
          : mode ?
            'Write the request in your own words.'
          : 'Try one detail about what happened and when.'}
        </Label>
      )}
      {showStarters && (
        <View style={[row, { flexWrap: 'wrap', gap: 6 }]}>
          {starters.map((chip) => (
            <Button
              key={chip}
              style={{ flexGrow: 1 }}
              onPress={() => {
                setDraft((old) =>
                  (old + (old && !/\s$/.test(old) ? ' ' : '') + chip).slice(
                    0,
                    5000,
                  ),
                );
                input.current?.focus();
              }}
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
                <Label
                  size={13}
                  weight="bold"
                  color={mode ? accent : '#dbe6fa'}
                >
                  {mode ? 'Start with “' + chip.trim() + '…”' : chip}
                </Label>
              </View>
            </Button>
          ))}
        </View>
      )}
    </View>
  );
}
