import { router } from 'expo-router';
import { useState, useRef, useLayoutEffect } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  ScrollView,
  Platform,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Icon } from '@/components/art/symbols';
import { MoodPicker } from '@/components/mood';
import { Button, Label, ListLink, center, row } from '@/components/ui';
import { colors, palette, typeface } from '@/constants/precinct';
import { CasePortrait } from './cases/identity';
import {
  addReference,
  referenceKey,
  type DraftReference,
  type Member,
  type Intent,
} from '@/services/precinct';
import { useSession } from './session';

// Local guidance never submits a report.

const modes = {
  Listen: {
    title: 'Just listen',
    hint: 'What’s on your mind?',
    starter: 'I feel ',
    icon: 'ask',
    accent: colors.blue,
  },
  Backup: {
    title: 'Call for backup',
    hint: 'Where are you stuck?',
    starter: 'I need help starting ',
    icon: 'hq',
    accent: colors.gold,
  },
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
const groups = {
  suspect: { title: 'Suspects', icon: 'jail', accent: colors.gold, empty: 'No suspects on file.' },
  recruit: {
    title: 'Recruits',
    icon: 'academy',
    accent: palette.academy.accent,
    empty: 'No recruits on file.',
  },
  mission: {
    title: 'Open missions',
    icon: 'missions',
    accent: colors.blue,
    empty: 'Nothing pending. Check Dispatch for leads.',
  },
  report: {
    title: 'Recent reports',
    icon: 'history',
    accent: '#c8b5ff',
    empty: 'Your first report will appear here.',
  },
} as const;
export function memberRef(member: Member): DraftReference {
  return {
    kind: member.kind === 'jail' ? 'suspect' : 'recruit',
    id: member.id,
    title: member.name,
    preview: member.habit,
  };
}

export function AskAbout({
  member,
  tab = 'Overview',
  compact = false,
}: {
  member: Member;
  tab?: string;
  compact?: boolean;
}) {
  const { setReferences, setOrigin, pending, uncertain } = useSession();
  function open() {
    setReferences((old) => addReference(old, memberRef(member)));
    setOrigin({ id: member.id, name: member.name, tab: tab.toLowerCase() });
    router.dismissTo('/');
  }
  return (
    <Button
      disabled={pending || !!uncertain}
      accessibilityLabel={'Ask Bean about this ' + (member.kind === 'jail' ? 'case' : 'recruit')}
      onPress={open}
      style={[
        row,
        center,
        { paddingHorizontal: 12, backgroundColor: colors.ink, borderRadius: 16 },
      ]}
    >
      <Icon name="ask" color={colors.blue} />
      <Label style={{ flexShrink: 1 }} weight="bold" size={compact ? 14 : 16} color={colors.blue}>
        {pending || uncertain
          ? 'Finish your report at HQ'
          : compact
            ? 'Ask Bean'
            : 'Ask Bean about this ' + (member.kind === 'jail' ? 'case' : 'recruit')}
      </Label>
    </Button>
  );
}

// The picker edits the session draft directly. Dismissing it keeps every checkmark.
export function ContextPicker() {
  const session = useSession();
  const { roster, data, active, picking, editor, setEditor, setPicking, setPanel, origin } =
    session;
  const references = picking && editor ? editor.people : session.references;
  const setReferences: typeof session.setReferences = (value) => {
    if (!picking) return session.setReferences(value);
    setEditor(
      (old) =>
        old && {
          ...old,
          daily: false,
          people: typeof value === 'function' ? value(old.people) : value,
        },
    );
  };
  const [selected, showSelected] = useState(false);
  const [search, setSearch] = useState('');
  const items: DraftReference[] = [
    ...roster.map(memberRef),
    ...active.map((m) => ({
      kind: 'mission' as const,
      id: m.id,
      title: m.title,
      preview: roster.find((person) => person.id === m.memberId)?.name ?? 'Open mission',
    })),
    ...(data?.reports ?? []).map((r) => ({
      kind: 'report' as const,
      id: r.id,
      title: new Date(r.createdAt).toLocaleString(),
      preview: r.text,
    })),
  ];
  const keys = new Set(references.map(referenceKey));
  const query = search.trim().toLowerCase();
  const filtered = items.filter((item) =>
    (item.title + ' ' + item.preview).toLowerCase().includes(query),
  );
  const close = () => (picking ? setPicking(false) : setPanel(undefined));
  function entry(item: DraftReference) {
    const key = referenceKey(item);
    const checked = keys.has(key);
    const { icon, accent } = groups[item.kind];
    const member =
      (item.kind === 'suspect' || item.kind === 'recruit') && roster.find((m) => m.id === item.id);
    const current = items.some((r) => referenceKey(r) === key);
    return (
      <Button
        key={key}
        accessibilityRole="checkbox"
        aria-checked={checked}
        accessibilityLabel={item.title}
        style={[
          row,
          {
            paddingHorizontal: 9,
            paddingVertical: 8,
            borderRadius: 15,
            backgroundColor: checked ? '#2a4264' : 'transparent',
          },
        ]}
        onPress={() =>
          setReferences((old) =>
            checked ? old.filter((r) => referenceKey(r) !== key) : addReference(old, item),
          )
        }
      >
        <View
          style={[
            center,
            {
              width: 42,
              height: 42,
              overflow: 'hidden',
              borderRadius: 12,
              backgroundColor: colors.ink,
            },
          ]}
        >
          {member ? (
            <CasePortrait member={member} size={42} />
          ) : (
            <Icon name={icon} color={accent} />
          )}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Label weight="heavy" size={15}>
            {item.title}
          </Label>
          <Label numberOfLines={selected ? undefined : 2} size={13} color={colors.muted}>
            {current ? item.preview : 'No longer available'}
          </Label>
        </View>
        <View
          style={[
            center,
            {
              width: 23,
              height: 23,
              borderRadius: 8,
              borderWidth: 1.5,
              borderColor: checked ? colors.blue : '#8196b4',
              backgroundColor: checked ? colors.blue : 'transparent',
            },
          ]}
        >
          {checked && <Icon name="check" color={colors.ink} size={17} />}
        </View>
      </Button>
    );
  }
  return (
    <>
      <View style={[row, { marginBottom: 8 }]}>
        <Button
          onPress={() => showSelected(!selected)}
          accessibilityState={{ selected }}
          style={[row, { gap: 5, paddingHorizontal: 6 }]}
        >
          <Icon name={selected ? 'back' : 'clip'} color={colors.blue} size={19} />
          <Label color={colors.blue} weight="heavy" size={15}>
            {selected ? 'All records' : 'Review'} · {references.length}
          </Label>
        </Button>
        <View style={{ flex: 1 }} />
        {!!references.length && (
          <Button
            onPress={() => {
              setReferences([]);
              showSelected(false);
              setSearch('');
            }}
          >
            <Label weight="bold" size={14}>
              Clear all
            </Label>
          </Button>
        )}
      </View>
      <ScrollView
        key={selected ? 'selected' : 'all'}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 4, paddingBottom: 12 }}
      >
        {selected ? (
          <>
            {!references.length && (
              <Label color={colors.muted}>
                Nothing attached yet. Choose All records to get started.
              </Label>
            )}
            {references.map(entry)}
          </>
        ) : (
          <>
            <View
              style={[
                row,
                { backgroundColor: colors.ink, borderRadius: 14, paddingHorizontal: 12 },
              ]}
            >
              <Icon name="search" color={colors.muted} size={18} />
              <TextInput
                style={{
                  flex: 1,
                  color: colors.paper,
                  fontFamily: typeface.body,
                  fontSize: 16,
                  minHeight: 44,
                }}
                value={search}
                onChangeText={setSearch}
                placeholder={
                  picking ? 'Find a suspect or recruit' : 'Find a person, mission or report'
                }
                placeholderTextColor={colors.muted}
                accessibilityLabel="Search records"
              />
            </View>
            {query && !filtered.length && (
              <Label color={colors.muted}>No matches. Try a shorter clue.</Label>
            )}
            {(Object.keys(groups) as DraftReference['kind'][]).map((kind) => {
              if (picking && (kind === 'mission' || kind === 'report')) return null;
              const list = filtered.filter((r) => r.kind === kind);
              if (query && !list.length) return null;
              return (
                <View key={kind} style={{ gap: 4 }}>
                  <Label
                    color={groups[kind].accent}
                    weight="heavy"
                    size={14}
                    style={{ marginTop: 10 }}
                  >
                    {groups[kind].title}
                  </Label>
                  {list.length ? (
                    list.map(entry)
                  ) : (
                    <Label color={colors.muted} size={14}>
                      {groups[kind].empty}
                    </Label>
                  )}
                </View>
              );
            })}
          </>
        )}
        {!picking && origin && (
          <ListLink
            icon={<Icon name="back" color={colors.blue} />}
            title={'Return to ' + origin.name}
            onPress={() => {
              close();
              router.push({ pathname: '/character', params: { id: origin.id, tab: origin.tab } });
            }}
          />
        )}
      </ScrollView>
      <View style={[row, { paddingTop: 10, borderTopWidth: 1, borderColor: colors.line }]}>
        <Label style={{ flex: 1 }} size={13} color={colors.muted}>
          {picking
            ? 'Session only · No automatic credit'
            : 'For your draft only. These records stay out of the report.'}
        </Label>
        <Button
          onPress={close}
          style={[
            center,
            { backgroundColor: colors.blue, borderRadius: 15, paddingHorizontal: 22 },
          ]}
        >
          <Label color={colors.ink} weight="heavy">
            Done
          </Label>
        </Button>
      </View>
    </>
  );
}
export function ComposerPanel() {
  const { panel, setPanel, setIntent, references, submit, visitorActive, connected } = useSession();
  const close = () => setPanel(undefined);

  if (panel === 'Ask Bean')
    return (
      <>
        <Label size={14} color={colors.muted}>
          Local guide · Ask without filing a report. No AI request.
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
          icon={<Icon name="history" color={colors.blue} />}
          onPress={() => setPanel('Case History')}
        />
      </>
    );
  return (
    <View style={{ gap: 14 }}>
      <Label>
        {visitorActive
          ? 'Only your typed note, mood and key go to xKiro via Vercel for a reply. No case is saved.'
          : connected
            ? 'This saves a regular report. Your words can count as evidence or update missions.'
            : 'This adds a regular demo report and may update sample cases. Replies are prewritten.'}
      </Label>
      {!!references.length && (
        <View style={{ gap: 6 }}>
          <Label color={colors.gold} weight="bold">
            This mode can’t use attached context.
          </Label>
          {references.map((r) => (
            <Label key={referenceKey(r)} color={colors.muted} size={14}>
              {r.title}
            </Label>
          ))}
          <Button style={row} onPress={() => setPanel('Context')}>
            <Icon name="clip" color={colors.blue} />
            <Label color={colors.blue} weight="heavy">
              Review attachments
            </Label>
          </Button>
        </View>
      )}
      <Button
        style={[center, { backgroundColor: colors.blue, borderRadius: 16, minHeight: 50 }]}
        onPress={() => {
          close();
          void submit();
        }}
      >
        <Label weight="heavy" color={colors.ink}>
          {references.length
            ? 'Send without context'
            : visitorActive
              ? 'Send for reply'
              : 'Send as report'}
        </Label>
      </Button>
      <Button style={center} onPress={close}>
        <Label>Keep editing</Label>
      </Button>
    </View>
  );
}

export function Composer({ onFocusChange }: { onFocusChange: (value: boolean) => void }) {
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
    references,
    setReferences,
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
  const disabled = !!busy || pending || !draft.trim() || (!intent && mood === undefined);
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
    if (intent && !uncertain) setPanel('Conversation');
    else if (!uncertain && references.length) setPanel('Review send');
    else void submit();
  }
  const starters = mode ? [mode.starter] : ['I kept scrolling', 'I studied', 'I felt stressed'];
  const showStarters =
    !locked &&
    suggestions &&
    (mode ? !draft : guidance === 'Guided' || (guidance === 'Balanced' && !draft));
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
      {mode && (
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
        </View>
      )}
      {!!references.length && (
        <View style={[row, { gap: 5 }]}>
          {references.slice(0, 2).map((item) => {
            const key = referenceKey(item);
            const { accent, icon } = groups[item.kind];
            return (
              <View
                key={key}
                style={[row, { flex: 1, gap: 0, borderRadius: 15, backgroundColor: accent + '17' }]}
              >
                <Button
                  disabled={locked}
                  accessibilityLabel={'Review ' + item.title}
                  onPress={() => setPanel('Context')}
                  style={[row, { flex: 1, gap: 5, paddingLeft: 9 }]}
                >
                  <Icon name={icon} size={16} color={accent} />
                  <Label size={13} weight="bold" numberOfLines={1} style={{ flex: 1 }}>
                    {item.title.replace(/^(Professor|Inspector|Captain|Sergeant|Officer) /, '')}
                  </Label>
                </Button>
                <Button
                  disabled={locked}
                  accessibilityLabel={'Remove ' + item.title}
                  onPress={() => setReferences((old) => old.filter((r) => referenceKey(r) !== key))}
                  style={[center, { width: 44 }]}
                >
                  <Icon name="close" color={colors.muted} size={16} />
                </Button>
              </View>
            );
          })}
          {references.length > 2 && (
            <Button
              disabled={locked}
              accessibilityLabel={'Review all ' + references.length + ' attachments'}
              onPress={() => setPanel('Context')}
              style={[
                center,
                { minWidth: 44, borderRadius: 15, backgroundColor: palette.hq.panel },
              ]}
            >
              <Label weight="heavy" color={colors.blue}>
                +{references.length - 2}
              </Label>
            </Button>
          )}
        </View>
      )}
      <View
        style={[
          row,
          {
            backgroundColor: '#223651',
            gap: 5,
            padding: 7,
            borderWidth: 1.5,
            borderColor: focused || mode ? accent : '#4d698d',
            borderRadius: 23,
          },
        ]}
      >
        <Button
          disabled={locked}
          accessibilityLabel="Attach context"
          onPress={() => {
            Keyboard.dismiss();
            setPanel('Context');
          }}
          style={[center, { width: 44 }]}
        >
          <Icon name="clip" color={colors.blue} />
        </Button>
        <TextInput
          ref={input}
          hitSlop={{ top: 11, bottom: 11 }}
          multiline
          numberOfLines={Platform.OS === 'web' ? 1 : undefined}
          returnKeyType="send"
          submitBehavior="submit"
          // React Native Web uses blurOnSubmit for multiline Enter handling.
          blurOnSubmit={Platform.OS === 'web' ? true : undefined}
          onSubmitEditing={locked ? undefined : send}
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
            Platform.OS === 'web'
              ? undefined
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
            height: Platform.OS === 'web' ? 23 * fontScale : Math.min(height, limit),
            outlineWidth: 0,
          }}
        />
        <Button
          disabled={disabled || !!uncertain}
          accessibilityLabel={
            mode ? 'Ask locally · ' + intent : references.length ? 'Review report' : 'Send report'
          }
          accessibilityHint={mode?"Enter text for local guidance":"Enter text and choose a mood first"}
          onPress={send}
          style={[
            center,
            {
              backgroundColor: mode ? accent : disabled || uncertain ? '#365fa6' : colors.primary,
              opacity: mode && disabled ? 0.55 : 1,
              borderRadius: 23,
              width: 46,
              height: 46,
            },
          ]}
        >
          {pending && !uncertain ? (
            <ActivityIndicator accessibilityLabel="Sending report" color={colors.paper} />
          ) : (
            <Icon
              name="send"
              color={mode ? colors.ink : !disabled ? 'white' : '#c4daff'}
              size={25}
            />
          )}
        </Button>
      </View>
      {guidance === 'Guided' && !locked && (
        <Label color={colors.muted} size={14}>
          {!mode && mood === undefined
            ? 'Pick a mood, even if it’s 0.'
            : mode
              ? 'Write the request in your own words.'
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
                  (old + (old && !/\s$/.test(old) ? ' ' : '') + chip).slice(0, 5000),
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
                <Label size={13} weight="bold" color={mode ? accent : '#dbe6fa'}>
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
