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
import { Button, ConfirmDialog, Label, ListLink, center, row } from '@/components/ui';
import { colors, palette, typeface } from '@/constants/precinct';
import { CasePortrait } from '../characters/identity';
import { addReference, referenceKey, type DraftReference, type Member } from '@/services/precinct';
import { useSession } from '../session';

// Local guidance never submits a report.

export const modes = {
  Report: {
    title: 'File a report',
    detail: 'Save a check-in and update cases.',
    hint: 'Report anything…',
    icon: 'missions',
    accent: colors.gold,
  },
  General: {
    title: 'Smart Bean',
    detail: 'Talk freely. Bean follows your lead.',
    hint: 'Talk to Bean…',
    icon: 'ask',
    accent: colors.blue,
  },
  Listen: {
    title: 'Just listen',
    detail: 'Vent without getting advice.',
    hint: 'I’m listening…',
    icon: 'heart',
    accent: '#ffabb9',
  },
  Advice: {
    title: 'Get advice',
    detail: 'Find one practical next step.',
    hint: 'I need help…',
    icon: 'idea',
    accent: palette.academy.accent,
  },
  Mission: {
    title: 'Plan a mission',
    detail: 'Turn a goal into an editable task.',
    hint: 'What’s your goal?',
    icon: 'target',
    accent: '#ffac78',
  },
  Investigate: {
    title: 'Investigate',
    detail: 'Follow clues to spot a pattern.',
    hint: 'Look for clues…',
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
  const { setIntent, setReferences, setOrigin, pending, uncertain } = useSession();
  function open() {
    setIntent('General');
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
    ...roster.filter((m) => !m.archived).map(memberRef),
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
        onPress={() => {
          session.cue('tick');
          setReferences((old) =>
            checked ? old.filter((r) => referenceKey(r) !== key) : addReference(old, item),
          );
        }}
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
            ? session.connected
              ? 'Only the primary character earns progress.'
              : 'Session only · No automatic credit'
            : 'Chat can use records you approve. Reports exclude them.'}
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
  const {
    cue,
    panel,
    savedChat,
    saveChat,
    chatError,
    draft,
    setThread,
    thread,
    setPanel,
    intent,
    setIntent,
    references,
    submit,
    visitorActive,
    connected,
    askBean,
  } = useSession();
  const [deleting, confirmDelete] = useState(false);
  const close = () => setPanel(undefined);

  if (panel === 'Ask Bean')
    return (
      <>
        <View accessibilityRole="radiogroup" style={{ gap: 3 }}>
          {(Object.keys(modes) as (keyof typeof modes)[]).map((key) => {
            if (key === 'Report') return null;
            const m = modes[key],
              checked = intent === key,
              detail = m.detail;
            return (
              <View key={key}>
                <Button
                  accessibilityRole="radio"
                  aria-checked={checked}
                  accessibilityLabel={m.title}
                  accessibilityHint={detail}
                  onPress={() => {
                    if (!checked) cue('tick');
                    setIntent(key);
                    close();
                  }}
                  style={[
                    row,
                    {
                      paddingHorizontal: 10,
                      paddingVertical: 10,
                      gap: 11,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: checked ? m.accent + '90' : 'transparent',
                      backgroundColor: checked ? m.accent + '14' : 'transparent',
                    },
                  ]}
                >
                  <View
                    style={[
                      center,
                      { width: 36, height: 36, borderRadius: 12, backgroundColor: m.accent + '19' },
                    ]}
                  >
                    <Icon name={m.icon} size={21} color={m.accent} />
                  </View>
                  <View style={{ flex: 1, gap: 1 }}>
                    <Label weight="heavy" color={checked ? m.accent : colors.paper}>
                      {m.title}
                    </Label>
                    <Label color={colors.muted} size={13}>
                      {detail}
                    </Label>
                  </View>
                  {checked && <Icon name="check" size={20} color={m.accent} />}
                </Button>
              </View>
            );
          })}
        </View>
        {askBean && (savedChat || chatError) && (
          <View
            style={[
              row,
              { borderTopWidth: 1, borderColor: colors.line, paddingLeft: 10, marginTop: 4 },
            ]}
          >
            <Button
              disabled={!savedChat || !!draft || !!references.length}
              style={[row, { flex: 1 }]}
              onPress={() => {
                setThread(savedChat!);
                setIntent(savedChat?.at(-1)?.mode ?? 'General');
                setPanel('Conversation');
              }}
            >
              <Icon name="history" size={18} color={colors.blue} />
              <Label style={{ flex: 1 }} color={colors.blue} size={14}>
                {chatError ||
                  (draft || references.length
                    ? 'Clear draft to open saved chat'
                    : thread.length
                      ? 'Restore saved chat'
                      : 'Open saved chat')}
              </Label>
            </Button>
            <Button
              accessibilityLabel="Delete saved chat"
              style={[center, { width: 44 }]}
              onPress={() => confirmDelete(true)}
            >
              <Icon name="trash" color="#ff9a92" size={18} />
            </Button>
          </View>
        )}
        {deleting && (
          <ConfirmDialog
            title="Delete saved chat?"
            detail="This erases the device copy. Your current conversation stays open."
            action="Delete copy"
            onCancel={() => confirmDelete(false)}
            onConfirm={() => {
              confirmDelete(false);
              void saveChat();
            }}
          />
        )}
        <Label color={colors.muted} size={13} style={{ textAlign: 'center', paddingVertical: 8 }}>
          {askBean ? 'Live AI · Optional mood · No report' : 'Local chat · No AI requests'}
        </Label>
      </>
    );
  return (
    <View style={{ gap: 14 }}>
      <Label>
        {visitorActive
          ? 'Only your note and mood are analyzed by xKiro. No case is saved.'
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

export function Composer({
  onReply,
  focusAnswer = false,
  focused = false,
}: {
  onReply?: (text: string) => void;
  focusAnswer?: boolean;
  focused?: boolean;
}) {
  const {
    cue,
    draft,
    setDraft,
    askBean,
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
    running,
    onDuty,
    connected,
    visitorActive,
    mockAI,
    reply,
    setPanel,
    preferences: { guidance, effects },
  } = useSession();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const { width, fontScale } = useWindowDimensions();
  const mode = intent && modes[intent];
  const accent = mode?.accent ?? colors.blue;
  const locked = pending || !!uncertain;
  const disabled = !!busy || pending || !draft.trim();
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
    if (disabled || locked) return;
    Keyboard.dismiss();
    if (onReply) return onReply(draft);
    if (intent && !uncertain) {
      cue('tick');
      setPanel('Conversation');
    } else if (!uncertain && references.length) setPanel('Review send');
    else void submit();
  }

  // Starters only write a draft. Changing mode and sending are always separate actions.
  const low = mood !== undefined && mood <= 1;
  const first = references[0];
  const hour = new Date().getHours();
  const activeCase = onDuty.find((m) => m.kind === 'jail' && m.stage === 'Jailbreak');
  const actions = first
    ? ['I noticed…', 'What helped was…']
    : low
      ? ['I feel overwhelmed.', 'I’m stuck.']
      : intent === 'Mission'
        ? ['I have five minutes.', 'Help me start.']
        : intent === 'Investigate'
          ? ['I keep putting it off.', 'I noticed a pattern.']
          : intent === 'Listen'
            ? ['I need to vent.', 'I had a hard day.']
            : intent === 'Advice'
              ? ['I have five minutes.', 'What else could I try?']
              : intent
                ? ['I’m stuck.', 'What can I try?']
                : running
                  ? ['I finished early.', 'Something got in the way.']
                  : mood !== undefined && mood >= 4
                    ? ['I made progress.', 'I studied.']
                    : activeCase
                      ? ['I tried a new approach.', 'I noticed a trigger.']
                      : hour < 11
                        ? ['I woke up feeling…', 'I went for a walk.']
                        : hour >= 20
                          ? ['I kept scrolling.', 'Today I managed…']
                          : ['I kept scrolling.', 'I studied.'];
  const showPrompts =
    !focused &&
    !onReply &&
    !draft &&
    !locked &&
    !busy &&
    suggestions &&
    guidance !== 'Quick' &&
    !reply?.flagged;
  const status = visitorActive
    ? 'AI reply · No save'
    : !connected
      ? 'Demo · Session only'
      : references.length
        ? 'Excludes attachments'
        : mockAI
          ? 'Mock report'
          : 'Saves to your case files';
  const picker = mode ? (
    <Button
      disabled={locked}
      accessibilityLabel={'Chat style, ' + mode.title}
      onPress={() => {
        Keyboard.dismiss();
        cue('tick');
        setPanel('Ask Bean');
      }}
      style={[row, { gap: 5, paddingHorizontal: 6, flexShrink: 1 }]}
    >
      <Icon name={mode.icon} color={accent} size={16} />
      <Label weight="bold" size={14} style={{ flexShrink: 1 }} color={accent}>
        {mode.title}
      </Label>
      <Icon name="down" size={14} color={accent} />
    </Button>
  ) : (
    <Label size={13} style={{ paddingLeft: 7, flexShrink: 1 }} color={colors.muted}>
      {status}
    </Label>
  );
  useLayoutEffect(() => {
    if (focusAnswer) input.current?.focus();
  }, [focusAnswer]);
  const shown = width < 370 || fontScale > 1.2 ? 1 : 2;
  return (
    <View style={{ gap: 5 }}>
      <View
        style={{
          gap: 5,
          padding: 9,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: '#415675',
          backgroundColor: '#21314a',
        }}
      >
        {!onReply && (
          <View
            accessibilityRole="radiogroup"
            style={[row, { backgroundColor: '#131e31', gap: 3, padding: 3, borderRadius: 16 }]}
          >
            {(['Report', 'Ask Bean'] as const).map((title, i) => {
              const checked = i ? !!intent : !intent;
              const tint = i ? colors.blue : colors.gold;
              return (
                <Button
                  key={title}
                  accessibilityRole="radio"
                  aria-checked={checked}
                  accessibilityLabel={title}
                  disabled={locked}
                  onPress={() => {
                    if (checked) return;
                    cue('tick');
                    if (focused) setPanel(undefined);
                    setIntent(i ? 'General' : undefined);
                  }}
                  style={[
                    row,
                    center,
                    {
                      flex: 1,
                      gap: 6,
                      borderRadius: 13,
                      backgroundColor: checked ? tint + '24' : 'transparent',
                    },
                  ]}
                >
                  <Icon
                    name={i ? 'ask' : 'missions'}
                    size={18}
                    color={checked ? tint : colors.muted}
                  />
                  <Label
                    size={15}
                    style={{ flexShrink: 1 }}
                    weight="heavy"
                    color={checked ? tint : colors.muted}
                  >
                    {title}
                  </Label>
                </Button>
              );
            })}
          </View>
        )}
        <MoodPicker
          mode={picker}
          value={mood}
          select={(value) => {
            setMood(value);
            if (value !== undefined) {
              const sound = (['exit', 'header', 'tick', 'file', 'watch', 'bean'] as const)[value];
              cue(sound, value === 5 ? effects * 0.5 : effects);
            }
          }}
          disabled={locked}
          expandedByDefault={!intent && !focused}
        />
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
        {!!references.length && (
          <View style={[row, { gap: 5 }]}>
            {references.slice(0, shown).map((item) => {
              const key = referenceKey(item);
              const { accent, icon } = groups[item.kind];
              return (
                <View
                  key={key}
                  style={[
                    row,
                    { flex: 1, gap: 0, borderRadius: 15, backgroundColor: accent + '17' },
                  ]}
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
                    onPress={() =>
                      setReferences((old) => old.filter((r) => referenceKey(r) !== key))
                    }
                    style={[center, { width: 44 }]}
                  >
                    <Icon name="close" color={colors.muted} size={16} />
                  </Button>
                </View>
              );
            })}
            {references.length > shown && (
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
                  +{references.length - shown}
                </Label>
              </Button>
            )}
          </View>
        )}
        <View
          style={[
            row,
            {
              backgroundColor: '#111e32',
              gap: 5,
              padding: 5,
              borderWidth: 1,
              borderColor: mode ? accent + '80' : '#3d5373',
              borderRadius: 18,
            },
          ]}
        >
          <Button
            disabled={locked}
            accessibilityLabel="Attach context"
            onPress={() => {
              Keyboard.dismiss();
              cue('file');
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
            onSubmitEditing={send}
            editable={!locked}
            maxLength={5000}
            value={draft}
            onChangeText={setDraft}
            onContentSizeChange={
              Platform.OS === 'web'
                ? undefined
                : (e) => setHeight(Math.ceil(e.nativeEvent.contentSize.height))
            }
            accessibilityLabel={onReply ? 'Reply to Bean' : (mode?.hint ?? 'Report anything')}
            placeholder={onReply ? 'Reply to Bean…' : (mode?.hint ?? 'Report anything…')}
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
              mode
                ? (askBean ? 'Ask Bean · ' : 'Ask locally · ') + intent
                : references.length
                  ? 'Review report'
                  : 'Send report'
            }
            accessibilityHint={
              mode
                ? askBean
                  ? 'Send your note for AI guidance'
                  : 'Enter text for local guidance'
                : 'Enter text to file a report'
            }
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

        {draft.length > 4000 && (
          <Label size={13} color={colors.gold}>
            {draft.length}/5000
          </Label>
        )}
      </View>
      {showPrompts && (
        <View style={[row, center, { gap: 5 }]}>
          {actions.map((label, i) => (
            <Button
              key={label}
              onPress={() => {
                setDraft(label);
                input.current?.focus();
              }}
              style={[
                row,
                center,
                {
                  flexShrink: 1,
                  gap: 4,
                  paddingHorizontal: width < 370 ? 6 : 10,
                  borderRadius: 17,
                  backgroundColor: '#202e46',
                  maxWidth: '49%',
                },
              ]}
            >
              <Icon name={i ? 'idea' : 'ask'} color={i ? colors.gold : colors.blue} size={16} />
              <Label size={13} weight="bold" style={{ flexShrink: 1, textAlign: 'center' }}>
                {label}
              </Label>
            </Button>
          ))}
        </View>
      )}
    </View>
  );
}
