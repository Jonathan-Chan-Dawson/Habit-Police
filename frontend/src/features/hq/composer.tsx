import { relatedRecords, sensitive } from '@/services/guidance';
import {reportLabel} from '@/services/precinct';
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
import { currentSeason } from '@/services/preferences';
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
    detail: 'Bean adapts. Nothing filed.',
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
  memory: { title: 'Saved guidance', icon: 'bookmark', accent: '#78e4c7', empty: '' },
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
  const { appearance, setIntent, setReferences, setOrigin, pending, uncertain } = useSession();
  function open() {
    setIntent('General');
    setReferences((old) => addReference(old, appearance.names ? memberRef(member) : { ...memberRef(member), title: member.habit }));
    setOrigin({ id: member.id, name: appearance.names ? member.name : member.habit, tab: tab.toLowerCase() });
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
        {
          paddingHorizontal: compact ? 5 : 12,
          gap: compact ? 5 : 10,
          backgroundColor: colors.ink,
          borderRadius: 13,
        },
      ]}
    >
      <Icon name="ask" size={compact ? 17 : 22} color={colors.blue} />
      <Label style={{ flexShrink: 1 }} weight="bold" size={compact ? 13 : 16} color={colors.blue}>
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
export function ContextPicker({ onDone }: { onDone?: () => void } = {}) {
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
  const successes = new Set<string>();
  const items: DraftReference[] = [
    ...roster.filter((m) => !m.archived).map(memberRef),
    ...Object.entries(session.orders).reverse().map(([id, preview]) => ({
      kind: 'memory' as const, id, title: id === 'preference' ? 'My preference' : 'Standing order', preview,
    })),
    ...session.missions.filter((m) => m.result === 'worked' && !session.orders[m.id])
      .filter((m) => {
        const key = m.memberId + ':' + m.title;
        if (successes.has(key)) return false;
        successes.add(key);
        return true;
      })
      .slice(0, 5).map((m) => ({
        kind: 'memory' as const, id: 'worked:' + m.id, title: 'Worked before',
        preview: [roster.find((person) => person.id === m.memberId)?.name, m.title].filter(Boolean).join(' · '),
      })),
    ...active.filter(m => !m.id.startsWith('focus:')).map((m) => ({
      kind: 'mission' as const,
      id: m.id,
      title: m.title,
      preview: roster.find((person) => person.id === m.memberId)?.name ?? 'Open mission',
    })),
    ...(data?.reports ?? []).map((r) => ({
      kind: 'report' as const,
      id: r.id,
      title: reportLabel(r),
      preview: r.text,
    })),
  ];
  const keys = new Set(references.map(referenceKey));
  const query = search.trim().toLowerCase();
  const filtered = items.filter((item) =>
    (item.title + ' ' + item.preview).toLowerCase().includes(query),
  );
  const excludedReports = new Set(data?.reports.filter((r) => r.flagged || (r.visitor && !session.visitorActive)).map((r) => r.id));
  const related = !picking && !query && session.intent && session.suggestions && session.askBean
    ? relatedRecords(items.filter((item) => !sensitive(item.preview) &&
        !(item.kind === 'report' && excludedReports.has(item.id))),
        session.draft, session.thread.at(-1)?.note ?? '', session.running?.id)
      .slice(0, {Quick: 1, Balanced: 2, Guided: 3}[session.preferences.guidance])
    : [];
  const close = () => onDone ? onDone() : (picking ? setPicking(false) : setPanel(undefined));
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
                  picking ? 'Find a suspect or recruit' : 'Search records and saved guidance'
                }
                placeholderTextColor={colors.muted}
                accessibilityLabel="Search records"
              />
            </View>
            {query && !filtered.length && (
              <Label color={colors.muted}>No matches. Try a shorter clue.</Label>
            )}
            {!!related.length && (
              <View style={{ gap: 4 }}>
                <Label weight="heavy" color={colors.blue} size={14}>Related to this chat</Label>
                {related.map(entry)}
              </View>
            )}
            {(Object.keys(groups) as DraftReference['kind'][]).map((kind) => {
              if (picking && kind !== 'suspect' && kind !== 'recruit') return null;
              const list = filtered.filter((r) => r.kind === kind && !related.includes(r));
              if (!list.length && (kind === 'memory' || related.some((r) => r.kind === kind))) return null;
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
    choosingStyle,
    setChoosingStyle,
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

  if (choosingStyle)
    return (
      <>
        <View accessibilityRole="radiogroup" style={{ gap: 3 }}>
          {(['General', 'Report', 'Investigate', 'Mission', 'Advice', 'Listen'] as const).map(
            (key) => {
              const m = modes[key],
                checked = (intent ?? 'Report') === key,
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
                      if (key === 'Report') {
                        // Leave the read-only thread intact. The report needs its own explicit send.
                        setPanel(undefined);
                        setIntent(undefined);
                      } else setIntent(key);
                      setChoosingStyle(false);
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
                        {
                          width: 36,
                          height: 36,
                          borderRadius: 12,
                          backgroundColor: m.accent + '19',
                        },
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
            },
          )}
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
                setChoosingStyle(false);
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
          {visitorActive ? 'Live AI · Session only' : askBean ? 'Live AI · Only reports update case files' : 'Local chat · No AI requests'}
        </Label>
      </>
    );
  return (
    <View style={{ gap: 14 }}>
      <View style={[row, { padding: 14, borderRadius: 15, backgroundColor: '#263b56', gap: 12 }]}>
        <Icon name={visitorActive ? 'ask' : 'missions'} color={colors.gold} size={25} />
        <Label style={{ flex: 1 }}>
        {visitorActive
          ? 'xKiro analyzes only the note and mood. You decide whether to add a character to this session.'
          : connected
            ? 'This saves a regular report. Your words can count as evidence or update missions.'
            : 'This adds a regular demo report and may update sample cases. Replies are prewritten.'}
        </Label>
      </View>
      {!!references.length && (
        <View style={{ gap: 6, padding: 12, borderRadius: 14, backgroundColor: '#393134' }}>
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
  focusAnswer = 0,
  answering = false,
  contextApproved = false,
  focused = false,
}: {
  onReply?: (text: string) => void;
  focusAnswer?: number;
  answering?: boolean;
  contextApproved?: boolean;
  focused?: boolean;
}) {
  const {
    cue,
    draft,
    setDraft,
    askBean,
    suggestions,
    setChoosingStyle,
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
    running,
    onDuty,
    connected,
    visitorActive,
    visitorAvailable,
    roster,
    mockAI,
    reply,
    setPanel,
    orders,
    preferences: { guidance, moodExpanded, season },
  } = useSession();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const { width, fontScale } = useWindowDimensions();
  const mode = intent && modes[intent];
  const chosen = mode || modes.Report;
  const accent = chosen.accent;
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
  const actions = () => {
    if (intent === 'Listen') return ['I need to vent.', 'I had a hard day.'];
    if (first?.kind === 'suspect') return ['It happened again.', 'I resisted it.'];
    if (first?.kind === 'recruit') return ['I practiced today.', 'What helped was…'];
    if (first?.kind === 'mission' || (running && intent === 'General'))
      return ['I made progress.', 'I got stuck.'];
    if (first) return ['I noticed…', 'What changed was…'];
    if (low) return ['I feel overwhelmed.', 'I’m stuck.'];
    if (intent === 'Mission') return ['I have five minutes.', 'Help me start.'];
    if (intent === 'Investigate') return ['I keep putting it off.', 'I noticed a pattern.'];

    if (intent === 'Advice') return ['I have five minutes.', 'What else could I try?'];
    if (activeCase) return ['I tried again.', 'I noticed a trigger.'];
    if (mood !== undefined && mood >= 4) return ['I made progress.', 'I kept it up!'];
    if (intent) return ['I’m stuck.', 'I made progress.', 'I have five minutes.'];
    if (running) return ['I finished early.', 'Something got in the way.'];
    return hour < 11
      ? ['I woke up feeling…', 'I went for a walk.']
      : ['I kept scrolling.', 'Today I managed…'];
  };
  const showPrompts =
    !focused &&
    !onReply &&
    !draft &&
    !locked &&
    !busy &&
    suggestions &&
    guidance !== 'Quick' &&
    !reply?.flagged;
  // Surface just the strongest match in place of starters. All records remain in the picker.
  const hint = !onReply && !focused && !locked && !busy && !references.length && suggestions &&
    mode && askBean && draft.trim().length >= 5 && !reply?.flagged
    ? relatedRecords([
        ...roster.filter((m) => !m.archived).map(memberRef),
        ...(orders.preference ? [{kind: 'memory' as const, id: 'preference', title: 'My preference', preview: orders.preference}] : []),
      ], draft, '')[0] : undefined;
  const reviewNext = !!(mode && askBean && references.length && !contextApproved);
  const reportDraft = !intent && !!draft.trim() && !failure && !uncertain && !pending;
  const status = visitorActive
    ? 'Live AI · Session only'
    : !connected
      ? 'Demo · Session only'
      : references.length
        ? 'Excludes attachments'
        : mockAI
          ? 'Mock report'
          : 'Saves to your case files';
  const picker = (
    <Button
      disabled={locked}
      accessibilityLabel={'Chat style, ' + chosen.title}
      onPress={() => {
        Keyboard.dismiss();
        cue('tick');
        setChoosingStyle(true);
      }}
      style={[row, { gap: 5, paddingHorizontal: 6, flexShrink: 1 }]}
    >
      <Icon name={chosen.icon} color={accent} size={16} />
      <Label weight="bold" size={14} style={{ flexShrink: 1 }} color={accent}>
        {chosen.title}
      </Label>
      <Icon name="down" size={14} color={accent} />
    </Button>
  );
  useLayoutEffect(() => {
    if (focusAnswer) input.current?.focus();
  }, [focusAnswer]);
  const multiple = references.length > 1;
  return (
    <View style={{ gap: 5 }}>
      <View
        style={{
          gap: onReply ? 6 : 10,
          paddingHorizontal: 11,
          paddingTop: 5,
          paddingBottom: 11,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: '#415675',
          backgroundColor: currentSeason(season) === 'Off' ? '#21314a' : '#12263fe0',
        }}
      >
        <MoodPicker
          mode={picker}
          value={mood}
          select={(value) => {
            setMood(value);
            if (value !== undefined) cue(value);
          }}
          disabled={locked}
          expandedByDefault={moodExpanded}
        />
        {(!intent || (!onReply && !connected && !visitorAvailable)) && (
          reportDraft ? (
            <View style={[row,{paddingHorizontal:6,gap:6}]}>
              <Icon name="pencil" color={colors.gold} size={15}/>
              <Label accessibilityLiveRegion="polite" weight="bold" size={13} color={colors.gold} style={{flex:1}}>
                Report drafted · {visitorActive||!connected||mockAI?status:references.length?'Not filed · Text only':'Not filed'}
              </Label>
            </View>
          ) : <Label size={13} color={!intent ? colors.gold : colors.muted} style={{paddingHorizontal:6}}>{status}</Label>
        )}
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
            <ScrollView horizontal nestedScrollEnabled keyboardShouldPersistTaps="handled"
              showsHorizontalScrollIndicator={false} style={{ flex: 1 }}
              contentContainerStyle={{ flexGrow: 1, gap: 6 }}>
              {references.map((item) => {
                const { accent, icon } = groups[item.kind];
                const member = (item.kind === 'suspect' || item.kind === 'recruit') &&
                  roster.find((m) => m.id === item.id);
                return (
                  <View key={referenceKey(item)} style={[row, {
                    ...(multiple ? { width: Math.min(225, width * 0.56) } : { flex: 1 }),
                    gap: 0, borderRadius: 14, backgroundColor: accent + '17',
                  }]}>
                    <Button disabled={locked} accessibilityLabel={'Review ' + item.title + ', ' + item.preview}
                      onPress={() => setPanel('Context')}
                      style={[row, { flex: 1, gap: 8, paddingLeft: 6, paddingVertical: 4 }]}>
                      {member ? (
                        <View style={{ overflow: 'hidden', borderRadius: 9 }}>
                          <CasePortrait member={member} size={35} />
                        </View>
                      ) : <Icon name={icon} size={20} color={accent} />}
                      <View style={{ flex: 1 }}>
                        <Label size={14} weight="bold" numberOfLines={1}>
                          {member && multiple && width < 420
                            ? item.title.replace(/^(Professor|Inspector|Captain|Sergeant|Officer) (?=\S)/, '')
                            : item.title}
                        </Label>
                        {!!item.preview && item.preview !== item.title && (
                          <Label size={13} numberOfLines={1} color={colors.muted}>{item.preview}</Label>
                        )}
                      </View>
                    </Button>
                    <Button disabled={locked} accessibilityLabel={'Remove ' + item.title}
                      onPress={() => setReferences((old) => old.filter((r) => referenceKey(r) !== referenceKey(item)))}
                      style={[center, { width: 44 }]}>
                      <Icon name="close" color={colors.muted} size={17} />
                    </Button>
                  </View>
                );
              })}
            </ScrollView>
            {multiple && (
              <Button disabled={locked} accessibilityLabel={'Review all ' + references.length + ' attachments'}
                onPress={() => setPanel('Context')}
                style={[center, { minWidth: 44, borderRadius: 14, backgroundColor: palette.hq.panel }]}>
                <Icon name="clip" color={colors.blue} size={16} />
                <Label size={13} weight="heavy" color={colors.blue}>{references.length}</Label>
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
            placeholder={
              answering
                ? 'Write your own answer…'
                : onReply
                  ? 'Reply to Bean…'
                  : (mode?.hint ?? 'Report anything…')
            }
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
              reviewNext ? 'Review before sharing' : mode
                ? (askBean ? 'Ask Bean · ' : 'Ask locally · ') + intent
                : references.length
                  ? 'Review report'
                  : 'Send report'
            }
            accessibilityHint={
              reviewNext ? 'Check the message and attachments before sharing them with live AI' : mode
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
                width: reviewNext?72:46,
                minHeight: 46,
              },
            ]}
          >
            {pending && !uncertain ? (
              <ActivityIndicator accessibilityLabel="Sending report" color={colors.paper} />
            ) : (
              reviewNext ? <Label weight="heavy" color={colors.ink} size={14}>Review</Label> : <Icon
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
        {hint && (
          <Button style={[row, {backgroundColor: '#2b405e', borderRadius: 14, paddingHorizontal: 12}]}
            accessibilityLabel={'Attach ' + hint.title + ', ' + hint.preview}
            onPress={() => setReferences((old) => addReference(old, hint))}>
            <Icon name="plus" color={groups[hint.kind].accent} size={16} />
            <Label size={14} color={groups[hint.kind].accent} weight="bold" numberOfLines={1} style={{flexShrink: 1}}>
              {hint.id === 'preference' ? 'Attach preference' : 'Attach ' + hint.title}
            </Label>
            <Label size={13} color={colors.muted} numberOfLines={1} style={{flex: 1}}>{hint.preview}</Label>
          </Button>
        )}
        {showPrompts && (
          <View style={[row, center, { gap: 8 }]}>
            {actions()
              .slice(0, width >= 420 ? 3 : 2)
              .map((label) => (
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
                      flex: 1,
                      gap: 6,
                      paddingHorizontal: 6,
                      borderRadius: 14,
                      backgroundColor: '#2b405e',
                    },
                  ]}
                >
                  <Icon name="pencil" color={colors.blue} size={14} />
                  <Label size={13} weight="bold" style={{ flexShrink: 1, textAlign: 'center' }}>
                    {label}
                  </Label>
                </Button>
              ))}
          </View>
        )}
      </View>
    </View>
  );
}
