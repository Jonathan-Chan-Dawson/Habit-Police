import { VisitorError } from '@/services/visitor';
import { Officer } from '@/components/art/officer';
import { Icon } from '@/components/art/symbols';
import { useEffect, useState, useRef, useLayoutEffect } from 'react';
import { CasePortrait } from '../characters/identity';
import { Platform, useWindowDimensions } from 'react-native';
import { TextInput, View, ScrollView } from '@/components/themed';
import { ConfirmDialog, Button, Label, row, center } from '@/components/ui';
import { colors, typeface } from '@/constants/precinct';
import { useSession } from '../session';
import { scheduleTime, tomorrowMorning } from '@/services/attempt';
import { sensitive } from '@/services/guidance';
import type { Plan, Guidance } from '@/services/precinct';

export function Action({
  title,
  icon,
  onPress,
  primary = false,
  disabled = false,
}: {
  title: string;
  icon?: React.ComponentProps<typeof Icon>['name'];
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Button
      disabled={disabled}
      onPress={onPress}
      style={[
        center,
        icon && row,
        {
          paddingHorizontal: 12,
          paddingVertical: 8,
          gap: 6,
          borderRadius: 14,
          backgroundColor: primary ? colors.blue : '#ffffff0e',
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      {icon && <Icon name={icon} size={icon === 'play' ? 22 : 18} color={primary ? colors.ink : colors.blue} />}
      <Label
        style={{ flexShrink: 1, textAlign: 'center' }}
        weight="heavy"
        size={15}
        color={primary ? colors.ink : colors.blue}
      >
        {title}
      </Label>
    </Button>
  );
}
export const wrap = { ...row, flexWrap: 'wrap', gap: 6 } as const;
export const fieldStyle = {
  fontFamily: typeface.body,
  fontSize: 16,
  color: colors.paper,
  backgroundColor: colors.ink,
  padding: 12,
  borderRadius: 12,
  minHeight: 46,
};

// Measure the real wrapped text so long steps stay readable at any font scale.
function MissionField({
  label,
  value,
  change,
  autoFocus,
  inputRef,
  compact = false,
}: {
  inputRef?: React.RefObject<React.ComponentRef<typeof TextInput> | null>;
  compact?: boolean;
  autoFocus?: boolean;
  label: string;
  value: string;
  change: (value: string) => void;
}) {
  const localRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const ref = inputRef ?? localRef;
  const { width, fontScale } = useWindowDimensions();
  const [height, setHeight] = useState(0);
  const step = label.startsWith('Step ');
  const limit = compact ? Math.ceil(3 * 22 * fontScale) + 24 : undefined;
  const goal = label === 'Mission objective';
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || !ref.current) return;
    const el = ref.current as unknown as HTMLTextAreaElement;
    if (compact) el.style.overflowY = 'auto';
    el.style.height = '0px';
    el.style.height = el.scrollHeight + 2 + 'px';
  }, [value, width, fontScale, ref, compact, goal]);
  return (
    <TextInput
      ref={ref}
      autoFocus={autoFocus}
      accessibilityLabel={label}
      placeholder={goal ? 'e.g. Read one page before bed' : step ? 'Describe this step…' : label}
      placeholderTextColor={goal ? '#806644' : colors.muted}
      value={value}
      onChangeText={change}
      multiline
      scrollEnabled={compact}
      maxLength={400}
      onContentSizeChange={
        Platform.OS === 'web'
          ? undefined
          : (e) => setHeight(Math.ceil(e.nativeEvent.contentSize.height) + 8)
      }
      style={[
        fieldStyle,
        { textAlignVertical: 'top', lineHeight: 22 },
        step && { paddingHorizontal: 0, backgroundColor: 'transparent' },
        compact && { maxHeight: limit },
        goal && {
          fontFamily: typeface.heavy,
          fontSize: 20,
          lineHeight: 26,
          minHeight: 65,
          color: '#23334b',
          backgroundColor: '#fff0d3',
          paddingHorizontal: 0,
          paddingTop: 8,
          borderRadius: 0,
        },
        !!height && { height },
      ]}
    />
  );
}

// Share one editor across planning and live attempts. Reorder the checkmark with its step.
export function StepList({
  items,
  change,
}: {
  items: { text: string; done: boolean }[];
  change: (next: { text: string; done: boolean }[]) => void;
}) {
  const [tools, show] = useState<number>();
  const toolRow = useRef<React.ComponentRef<typeof View>>(null);
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || tools === undefined) return;
    (toolRow.current as unknown as HTMLElement | null)?.scrollIntoView({ block: 'nearest' });
  }, [tools]);
  const [focus, focusStep] = useState<number>();
  function remove(index: number) {
    show(undefined);
    focusStep(undefined);
    change(items.filter((_, i) => i !== index));
  }
  function move(index: number, by: number) {
    const next = items.slice();
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    show(index + by);
    change(next);
  }
  return (
    <View style={{ gap: 7 }}>
      {items.map(({ text, done }, i) => (
        <View
          key={i}
          style={{
            backgroundColor: colors.ink,
            borderRadius: 14,
            paddingLeft: 10,
            borderWidth: 1,
            borderColor: tools === i ? '#537697' : 'transparent',
          }}
        >
          <View style={[row, { gap: 8 }]}>
            <View
              style={[
                center,
                {
                  width: 25,
                  height: 25,
                  borderRadius: 9,
                  backgroundColor: done ? '#77e5c6' : '#193e45',
                },
              ]}
            >
              {done ? (
                <Icon name="check" size={17} color={colors.ink} />
              ) : (
                <Label size={13} weight="heavy" color="#7ae3cb">
                  {i + 1}
                </Label>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <MissionField
                autoFocus={focus === i}
                label={'Step ' + (i + 1)}
                value={text}
                change={(value) =>
                  change(
                    items.map((v, j) =>
                      i === j ? { text: value, done: v.done && value.trim() === v.text.trim() } : v,
                    ),
                  )
                }
              />
            </View>
            {items.length === 1 ? (
              <Button
                accessibilityLabel="Remove step 1"
                onPress={() => remove(i)}
                style={[center, { width: 44 }]}
              >
                <Icon name="trash" size={19} color="#ff9aa9" />
              </Button>
            ) : (
              <Button
                accessibilityLabel={'Step ' + (i + 1) + ' options'}
                accessibilityState={{ expanded: tools === i }}
                onPress={() => show(tools === i ? undefined : i)}
                style={[center, { width: 44 }]}
              >
                <Icon name={tools === i ? 'up' : 'more'} size={20} color={colors.blue} />
              </Button>
            )}
          </View>
          {items.length > 1 && tools === i && (
            <View
              ref={toolRow}
              style={[
                row,
                {
                  borderTopWidth: 1,
                  borderColor: colors.line,
                  justifyContent: 'space-between',
                  gap: 2,
                  paddingRight: 12,
                },
              ]}
            >
              {[-1, 1].map((by) => {
                const disabled = i + by < 0 || i + by >= items.length;
                return (
                  <Button
                    key={by}
                    accessibilityLabel={'Move step ' + (i + 1) + (by < 0 ? ' up' : ' down')}
                    disabled={disabled}
                    onPress={() => move(i, by)}
                    style={[row, { gap: 3, minWidth: 44, opacity: disabled ? 0.36 : 1 }]}
                  >
                    <Icon name={by < 0 ? 'up' : 'down'} size={16} color={colors.blue} />
                    <Label size={13} weight="bold" color={colors.blue}>
                      {by < 0 ? 'Up' : 'Down'}
                    </Label>
                  </Button>
                );
              })}
              <Button
                style={[row, { gap: 4 }]}
                accessibilityLabel={'Remove step ' + (i + 1)}
                onPress={() => remove(i)}
              >
                <Icon name="trash" size={16} color="#ff9aa9" />
                <Label size={13} weight="bold" color="#ff9aa9">
                  Remove
                </Label>
              </Button>
            </View>
          )}
        </View>
      ))}
      <Action
        title="Add step"
        icon="plus"
        disabled={items.length >= 40}
        onPress={() => {
          show(undefined);
          focusStep(items.length);
          change([...items, { text: '', done: false }]);
        }}
      />
    </View>
  );
}
export function MissionEditor() {
  const {
    editor: p,
    motion,
    askBean,
    preferences,
    roster,
    setEditor,
    storePlan,
    connected,
    caseFailure,
    setPicking,
    discard,
    setDiscard,
    setPanel,
    running,
    busy,
    uncertain,
  } = useSession();

  const { width, fontScale } = useWindowDimensions();
  const [opened, setOpened] = useState(Date.now);
  const objectiveField = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [open, setOpen] = useState('');
  const [preview, show] = useState(false);
  const [approach, choose] = useState<'Simplify' | 'Break down' | 'Challenge'>();
  const [advanced, expand] = useState(false);
  const [instructions, instruct] = useState('');
  const [proposal, propose] = useState<Guidance>();
  const [reviewing, review] = useState(false);
  const [problem, fail] = useState('');
  const [request, setRequest] = useState<AbortController>();
  useEffect(() => () => request?.abort(), [request]);
  if (!p) return null;
  async function revise() {
    if (!askBean || !p || reviewing || !(instructions.trim() || p.objective.trim())) return;
    const text = [
      'Revise this plan. Match minutes to the requested duration. Use zero for no timer or a goal under one minute.',
      p.objective,
      'Timer: ' + p.minutes + ' min',
      ...p.steps,
      approach === 'Challenge'
        ? 'Make this a manageable stretch. Add one specific extra milestone without increasing the timer or inventing rewards.'
        : approach === 'Simplify'
          ? 'Give me the smallest useful first action, with one step. Limit to two minutes or keep untimed.'
          : approach === 'Break down'
            ? 'Break this goal into 2 to 4 concrete ordered steps. Keep the same timer.'
            : '',
      instructions,
    ].join('\n');
    if (text.length > 5000 || sensitive(text)) {
      fail('Keep this plan manual, or shorten the checklist.');
      return;
    }
    const controller = new AbortController();
    setRequest(controller);
    fail('');
    review(true);
    propose(undefined);
    try {
      const next = await askBean(
        {
          text,
          mode: 'Mission',
          answers: [],
          style: preferences.guidance + ' guidance, ' + preferences.humor + ' humor',
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (next.goal) propose(next);
      else fail(next.reply);
    } catch (error) {
      if (!controller.signal.aborted) fail(error instanceof VisitorError ? error.message : 'Bean couldn’t connect. Retry or edit directly.');
    } finally {
      if (!controller.signal.aborted) review(false);
    }
  }
  function update(patch: Partial<Plan>) {
    request?.abort();
    review(false);
    fail('');
    propose(undefined);
    show(false);
    setEditor((old) => old && { ...old, ...patch, daily: false });
  }
  const input = (label: string, value: string, change: (text: string) => void, multi = false) =>
    multi ? (
      <MissionField {...{ label, value, change }} />
    ) : (
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.muted}
        value={value}
        onChangeText={change}
        style={fieldStyle}
        maxLength={400}
      />
    );
  const proposedTime = tomorrowMorning(instructions, new Date(opened));
  const solo = p.people.length === 1 ? roster.find((m) => m.id === p.people[0].id) : undefined;
  const scheduled = !!p.when.trim();
  const dueAt = scheduled ? scheduleTime(p.when, p.zone) : opened + 3600000;
  const invalid = scheduled && !(dueAt > opened);
  const blocked =
    reviewing ||
    !!proposal ||
    preview ||
    !p.objective.trim() ||
    invalid ||
    !!busy ||
    !!uncertain ||
    p.minutes > 240;
  const stepCount = p.steps.filter((step) => step.trim()).length;
  const first = p.steps.find((x) => x.trim()) || p.objective.split(/[.!?\n]/)[0] || p.objective;
  const smaller = {
    objective: first.trim(),
    minutes: /\d+\s*[- ]?(?:minutes?|mins?|hours?|hrs?)\b/i.test(first)
      ? 0
      : Math.min(2, p.minutes),
    effort: 'Easy',
    steps: [first],
  } as const;
  const due = new Date(dueAt);
  const validDate = Number.isFinite(due.getTime());
  const format = (date: Date) =>
    new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16)
      .replace('T', ' ');
  function shift(days: number, minutes: number) {
    const date = validDate && scheduled ? new Date(due) : new Date();
    date.setDate(date.getDate() + days);
    date.setMinutes(date.getMinutes() + minutes);
    update({ when: format(date) });
  }
  const section = (
    title: string,
    icon: React.ComponentProps<typeof Icon>['name'],
    value: string,
    children: React.ReactNode,
  ) => {
    const checklist = title === 'Checklist';
    const expanded = checklist ? checklistOpen : open === title;
    return (
      <View
        style={{
          borderRadius: 15,
          paddingHorizontal: 10,
          backgroundColor: icon === 'ask' ? '#332f50' : '#233650',
        }}
      >
        <Button
          accessibilityState={{ expanded }}
          accessibilityLabel={title}
          onPress={() => {
            if (!reviewing && !proposal) {
              show(false);
              if (checklist) setChecklistOpen(!expanded);
              else setOpen(expanded ? '' : title);
            }
          }}
          style={[row, { minHeight: 51, gap: 8 }]}
        >
          {icon === 'ask' ? (
            <Officer
              size={40}
              motion={motion}
              thinking={reviewing}
              happy={!reviewing}
              reaction={proposal ? 'stars' : undefined}
            />
          ) : (
            <Icon name={icon} color="#7ae3cb" size={19} />
          )}
          <Label weight="heavy" size={16}>
            {title}
          </Label>
          <Label
            style={{ flex: 1, textAlign: 'right' }}
            numberOfLines={1}
            size={14}
            color={invalid && title === 'Schedule' ? colors.gold : colors.muted}
          >
            {value}
          </Label>
          <Icon
            name={expanded ? 'up' : checklist && !stepCount ? 'plus' : 'down'}
            size={18}
            color={colors.blue}
          />
        </Button>
        {expanded && <View style={{ gap: 9, paddingBottom: 14 }}>{children}</View>}
      </View>
    );
  };
  return (
    <View style={{ flexShrink: 1 }}>
      {discard && (
        <ConfirmDialog
          title="Discard this draft?"
          detail="Your unsaved edits will be lost. Saved missions stay intact."
          cancel="Keep editing"
          action="Discard"
          onCancel={() => setDiscard(false)}
          onConfirm={() => {
            setEditor(undefined);
            setDiscard(false);
            setPanel('Missions');
          }}
        />
      )}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 10, gap: 5 }}
      >
        <View
          nativeID="mission-objective"
          style={{
            borderRadius: 17,
            paddingHorizontal: 14,
            paddingBottom: 4,
            borderBottomWidth: 4,
            borderColor: '#dfae63',
            backgroundColor: '#fff0d3',
            overflow: 'hidden',
          }}
        >
          <View
            style={[row, { borderBottomWidth: 1, borderColor: '#dbc79f', minHeight: 44, gap: 6 }]}
          >
            <Icon name="target" size={18} color="#904811" />
            <Label weight="heavy" style={{ flex: 1, letterSpacing: 1 }} color="#904811" size={12}>
              OBJECTIVE
            </Label>
            <Button
              accessibilityLabel="Edit objective"
              onPress={() => objectiveField.current?.focus()}
              style={[row, { gap: 5, paddingHorizontal: 5 }]}
            >
              <Icon name="pencil" size={16} color="#83420e" />
              <Label size={14} weight="heavy" color="#83420e">
                Edit
              </Label>
            </Button>
          </View>
          <MissionField
            inputRef={objectiveField}
            label="Mission objective"
            value={p.objective}
            change={(objective) => update({ objective })}
          />
        </View>
        {!connected && (
          <Label size={13} color={colors.gold}>
            Demo · Session only
          </Label>
        )}
        {askBean &&
          section(
            'Plan with Bean',
            'ask',
            reviewing ? 'Planning…' : proposal ? 'Preview' : 'AI',
            <>
              {!proposal && (
                <>
                  {!!p.objective.trim() && (
                    <View style={[row, { gap: 5 }]}>
                      {(['Simplify', 'Break down', 'Challenge'] as const).map((option) => {
                        const selected = approach === option;
                        const color =
                          option === 'Challenge'
                            ? colors.gold
                            : option === 'Simplify'
                              ? '#7ce3c9'
                              : '#c8bcff';
                        return (
                          <Button
                            key={option}
                            disabled={reviewing}
                            accessibilityState={{ selected }}
                            onPress={() => {
                              choose(selected ? undefined : option);
                              fail('');
                            }}
                            style={[
                              center,
                              {
                                gap: 4,
                                flex: 1,
                                minHeight: 62,
                                borderRadius: 13,
                                backgroundColor: selected ? color : '#1d213d',
                              },
                            ]}
                          >
                            <Icon
                              name={
                                option === 'Challenge'
                                  ? 'academy'
                                  : option === 'Simplify'
                                    ? 'target'
                                    : 'missions'
                              }
                              color={selected ? colors.ink : color}
                              size={20}
                            />
                            <Label
                              size={13}
                              weight="bold"
                              color={selected ? colors.ink : color}
                              style={{ textAlign: 'center' }}
                            >
                              {option}
                            </Label>
                          </Button>
                        );
                      })}
                    </View>
                  )}
                  <Label size={14} weight="bold">
                    {!p.objective.trim()
                      ? 'What would you like to do?'
                      : approach === 'Challenge'
                        ? 'Stretch · Add a milestone in the same time.'
                        : approach === 'Simplify'
                          ? 'Easy · Start with one small action.'
                          : approach === 'Break down'
                            ? 'Turn the goal into 2–4 steps.'
                            : 'How should Bean change the plan?'}
                  </Label>
                  <MissionField
                    compact
                    label={
                      p.objective.trim()
                        ? 'Optional instructions…'
                        : 'e.g. Help me study for tomorrow’s quiz'
                    }
                    value={instructions}
                    change={(t) => {
                      request?.abort();
                      review(false);
                      instruct(t);
                      propose(undefined);
                      fail('');
                    }}
                  />
                  <Label size={13} color={colors.muted}>
                    AI sees this goal, timer, steps and instructions.
                  </Label>
                </>
              )}
              {!!problem && (
                <Label accessibilityRole="alert" color={colors.gold}>
                  {problem}
                </Label>
              )}
              {proposal ? (
                <View
                  style={{ gap: 8, padding: 12, borderRadius: 14, backgroundColor: colors.ink }}
                >
                  <Label size={13} weight="heavy" color={colors.gold}>
                    {proposal.minutes ? proposal.minutes + ' min' : 'Untimed'} ·{' '}
                    {approach === 'Challenge'
                      ? 'Stretch'
                      : approach === 'Simplify'
                        ? 'Easy'
                        : p.effort}{' '}
                    · Preview
                  </Label>
                  <Label weight="heavy">{proposal.goal}</Label>
                  {!!proposedTime && (
                    <Label color={colors.blue}>Schedule · {proposedTime} local</Label>
                  )}
                  {proposal.steps?.map((step, i) => (
                    <Label key={i} size={14}>
                      {i + 1}. {step}
                    </Label>
                  ))}
                  <Label size={13} color={colors.muted}>
                    Replaces the goal, timer and steps. Your team stays.
                  </Label>
                  <View style={wrap}>
                    <Action
                      title="Apply draft"
                      primary
                      onPress={() => {
                        update({
                          objective: proposal.goal,
                          effort:
                            approach === 'Challenge'
                              ? 'Stretch'
                              : approach === 'Simplify'
                                ? 'Easy'
                                : p.effort,
                          when: proposedTime || p.when,
                          minutes: proposal.minutes,
                          steps: proposal.steps ?? [],
                        });
                        instruct('');
                        if (proposal.steps?.length) setChecklistOpen(true);
                        choose(undefined);
                        if (proposedTime) expand(true);
                        setOpen('');
                      }}
                    />
                    <Action title="Keep original" onPress={() => propose(undefined)} />
                  </View>
                </View>
              ) : (
                <Action
                  icon="ask"
                  title={reviewing ? 'Bean is planning…' : 'Preview with Bean'}
                  primary
                  disabled={reviewing || !(instructions.trim() || p.objective.trim())}
                  onPress={revise}
                />
              )}
            </>,
          )}
        <Button
          style={[row, { minHeight: solo ? 58 : 46, paddingHorizontal: 10 }]}
          accessibilityLabel={solo ? 'Change teammate, ' + solo.name : 'Choose people'}
          disabled={reviewing || !!proposal}
          onPress={() => setPicking(true)}
        >
          {solo ? (
            <CasePortrait member={solo} size={48} />
          ) : (
            <Icon name="profile" size={22} color={colors.gold} />
          )}
          <Label weight="heavy" style={{ flex: 1 }}>
            {solo?.name ?? 'Team'}
          </Label>
          {!p.people.length && (
            <Label color={colors.blue} size={14}>
              Add
            </Label>
          )}
          {!!p.people.length && (!solo || width / fontScale >= 360) && (
            <Label color={colors.blue} size={14}>
              {p.people.length === 1 ? 'Change' : 'Edit · ' + p.people.length}
            </Label>
          )}
          <Icon name={p.people.length ? 'pencil' : 'plus'} size={19} color={colors.blue} />
        </Button>
        {!solo && (
          <View style={[wrap, { gap: 5 }]}>
            {p.people.map((r, i) => {
              const member = roster.find((m) => m.id === r.id);
              return (
                <Button
                  key={r.id}
                  accessibilityLabel={'Make ' + r.title + ' primary'}
                  accessibilityState={{ selected: i === 0 }}
                  style={[
                    row,
                    {
                      maxWidth: '100%',
                      backgroundColor: i ? '#ffffff09' : '#ffcd5d10',
                      borderRadius: 12,
                      paddingHorizontal: 8,
                      paddingVertical: 5,
                      marginBottom: 4,
                    },
                  ]}
                  onPress={() => update({ people: [r, ...p.people.filter((x) => x !== r)] })}
                >
                  {member && <CasePortrait member={member} size={42} />}
                  <Label weight="bold" size={15} numberOfLines={2} style={{ flexShrink: 1 }}>
                    {r.title}
                  </Label>
                  {!i && p.people.length > 1 && (
                    <Label size={13} color={colors.gold}>★ Primary</Label>
                  )}
                </Button>
              );
            })}
          </View>
        )}
        {(connected || p.people.length > 1) && (
          <Label style={{ marginBottom: 6 }} size={13} color={colors.muted}>
            {!connected
              ? 'Tap a character to make them primary.'
              : !p.people.length
                ? 'Link a character to earn progress.'
                : p.people.length > 1
                  ? 'Only the primary earns credit. Tap a teammate to switch.'
                  : p.people[0].kind === 'suspect'
                    ? 'Mission credits start after the last sighting.'
                    : '“It worked” counts as practice once a day.'}
          </Label>
        )}
        <View
          style={{
            gap: 4,
            backgroundColor: '#15243b',
            borderRadius: 16,
            paddingHorizontal: 10,
            paddingBottom: 10,
          }}
        >
          <View style={row}>
            <Icon name="history" size={19} color="#7ae3cb" />
            <Label weight="heavy" style={{ flex: 1 }}>
              Focus timer
            </Label>
            <Button style={row} onPress={() => setOpen(open === 'Custom' ? '' : 'Custom')}>
              <Label size={14} color={colors.blue} weight="bold">
                {[0, 2, 5, 15, 25].includes(p.minutes) ? 'Custom' : p.minutes + ' min'}
              </Label>
              <Icon name={open === 'Custom' ? 'up' : 'down'} color={colors.blue} size={14} />
            </Button>
          </View>
          <View style={[row, { gap: 5 }]}>
            {[0, 2, 5, 15, 25].map((n) => (
              <Button
                key={n}
                accessibilityState={{ selected: p.minutes === n }}
                style={[
                  center,
                  {
                    flex: 1,
                    backgroundColor: p.minutes === n ? colors.blue : colors.ink,
                    borderRadius: 12,
                  },
                ]}
                onPress={() => update({ minutes: n })}
              >
                <Label size={14} weight="heavy" color={p.minutes === n ? colors.ink : colors.muted}>
                  {n ? n + 'm' : 'Off'}
                </Label>
              </Button>
            ))}
          </View>
          {open === 'Custom' && (
            <View style={row}>
              <Action
                title="−5"
                disabled={!p.minutes}
                onPress={() => update({ minutes: Math.max(0, p.minutes - 5) })}
              />
              <TextInput
                accessibilityLabel="Minutes"
                placeholder="0"
                placeholderTextColor={colors.muted}
                style={[fieldStyle, { flex: 1, textAlign: 'center' }]}
                keyboardType="number-pad"
                selectTextOnFocus
                maxLength={3}
                value={String(p.minutes || '')}
                onChangeText={(v) => update({ minutes: Number(v.replace(/\D/g, '').slice(0, 3)) })}
              />
              <Action
                title="+5"
                disabled={p.minutes >= 240}
                onPress={() => update({ minutes: Math.min(240, p.minutes + 5) })}
              />
              <Label size={13} color={colors.muted}>
                min
              </Label>
            </View>
          )}
        </View>
        {p.minutes > 240 && <Label color={colors.gold}>Choose 0 to 240 minutes.</Label>}
        {section(
          'Checklist',
          'missions',
          stepCount ? stepCount + (stepCount === 1 ? ' step' : ' steps') : 'Add steps',
          <>
            {preview ? (
              <View style={{ padding: 14, gap: 9, borderRadius: 15, backgroundColor: colors.ink }}>
                <Label color="#7ae3cb" size={12} weight="heavy">
                  EASY · FIRST STEP ONLY
                </Label>
                <Label weight="heavy">{smaller.objective}</Label>
                <Label size={14} color={colors.muted}>
                  {smaller.minutes ? smaller.minutes + ' min' : 'Untimed'} · Replaces the objective
                  and checklist. Your team stays.
                </Label>
                <Action
                  primary
                  title="Use just this step"
                  onPress={() => update({ ...smaller, steps: [first.trim()] })}
                />
                <Action title="Keep original" onPress={() => show(false)} />
              </View>
            ) : (
              <>
                {(p.steps.some((step) => step.trim()) || first !== p.objective) && (
                  <Button onPress={() => show(true)} style={[row, { gap: 6 }]}>
                    <Icon name="target" size={17} color="#7ae3cb" />
                    <Label color="#7ae3cb" weight="bold" size={14}>
                      Preview first step only
                    </Label>
                  </Button>
                )}
                <StepList
                  items={p.steps.map((text) => ({ text, done: false }))}
                  change={(items) => update({ steps: items.map((v) => v.text) })}
                />
              </>
            )}
          </>,
        )}
        <Button
          accessibilityState={{ expanded: advanced }}
          style={[row, { minHeight: 46, paddingHorizontal: 10 }]}
          onPress={() => expand(!advanced)}
        >
          <Icon name="settings" color={colors.blue} size={19} />
          <Label weight="bold" style={{ flex: 1 }}>
            Advanced
          </Label>
          <Label size={13} color={colors.muted}>
            {[scheduled && 'Scheduled', p.effort !== 'Standard' && p.effort]
              .filter(Boolean)
              .join(' · ') || 'Schedule, effort & more'}
          </Label>
          <Icon name={advanced ? 'up' : 'down'} size={15} />
        </Button>
        {advanced && (
          <>
            {section(
              'Schedule',
              'calendar',
              !scheduled
                ? 'Anytime'
                : !validDate
                  ? 'Check time'
                  : due.toLocaleString(undefined, {
                      timeZone: p.zone,
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    }),
              <>
                <View style={wrap}>
                  <Action
                    title="In 1 hour"
                    onPress={() => update({ when: format(new Date(Date.now() + 3600000)) })}
                  />
                  <Action
                    title="Tomorrow · 9 AM"
                    onPress={() => {
                      const d = new Date();
                      d.setDate(d.getDate() + 1);
                      d.setHours(9, 0);
                      update({ when: format(d) });
                    }}
                  />
                  {scheduled && <Action title="Clear" onPress={() => update({ when: '' })} />}
                </View>
                {Platform.OS === 'web' ? (
                  <input
                    aria-label="Due date and time"
                    type="datetime-local"
                    min={format(new Date(opened)).replace(' ', 'T')}
                    value={p.when.replace(' ', 'T')}
                    onChange={(e) => update({ when: e.target.value.replace('T', ' ') })}
                    style={{
                      background: colors.ink,
                      color: colors.paper,
                      colorScheme: 'dark',
                      padding: 12,
                      border: 'none',
                      borderRadius: 12,
                      fontSize: 16,
                      minWidth: 0,
                      width: '100%',
                      boxSizing: 'border-box',
                    }}
                  />
                ) : (
                  <View style={wrap}>
                    <Action title="− Day" onPress={() => shift(-1, 0)} />
                    <Action title="+ Day" onPress={() => shift(1, 0)} />
                    <Action title="−15 min" onPress={() => shift(0, -15)} />
                    <Action title="+15 min" onPress={() => shift(0, 15)} />
                  </View>
                )}
                <Label size={13} color={colors.muted}>
                  {p.zone.replaceAll('_', ' ').split('/').pop()} time · No reminders
                </Label>
              </>,
            )}
            {section(
              'Effort',
              'academy',
              p.effort,
              <>
                <View style={wrap}>
                  {(['Easy', 'Standard', 'Stretch'] as const).map((e) => (
                    <Action
                      key={e}
                      title={e}
                      primary={p.effort === e}
                      onPress={() => update({ effort: e })}
                    />
                  ))}
                </View>
                <Label size={14} color={colors.muted}>
                  {p.effort === 'Easy'
                    ? 'Try the first step.'
                    : p.effort === 'Standard'
                      ? 'Aim for one full round.'
                      : 'Try a second round and explain what worked.'}
                </Label>
              </>,
            )}
            {section(
              'Details',
              'target',
              p.name || p.purpose,
              <>
                {input('Operation name', p.name, (name) => update({ name }))}
                <View style={wrap}>
                  {(['Personal', 'Countermeasure', 'Training'] as const).map((v) => (
                    <Action
                      key={v}
                      title={v}
                      primary={p.purpose === v}
                      onPress={() => update({ purpose: v })}
                    />
                  ))}
                </View>
                {input('Resource or note', p.resource, (resource) => update({ resource }), true)}
              </>,
            )}
          </>
        )}
        {invalid && (
          <Label color={colors.gold}>Choose a future date and time or clear the schedule.</Label>
        )}
        {p.daily && (
          <Label color={colors.gold}>
            Original daily assignment · Editing makes a practice copy.
          </Label>
        )}
        {!!running && !!p.minutes && (
          <Label>A timer is active. Start without a timer or save this plan for later.</Label>
        )}
        {(busy || uncertain) && <Label>Resolve the pending request before saving.</Label>}
      </ScrollView>
      {caseFailure?.id === 'approve' && (
        <Label accessibilityRole="alert" color={colors.gold}>
          Couldn’t confirm this save. Check Dispatch or retry the same plan.
        </Label>
      )}
      <View style={[row, { borderTopWidth: 1, borderColor: colors.line, paddingTop: 10 }]}>
        <View style={{ flex: 1 }}>
          <Action
            primary={false}
            title={
              busy === 'approve'
                ? 'Saving…'
                : scheduled
                  ? 'Schedule'
                  : p.id
                    ? 'Save changes'
                    : 'Save for later'
            }
            disabled={blocked}
            onPress={() => {
              if (scheduled && dueAt <= Date.now()) {
                setOpened(Date.now());
                expand(true);
                setOpen('Schedule');
                return;
              }
              storePlan(p, false);
            }}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Action
            primary
            icon="play"
            title={
              running && p.minutes
                ? 'Start untimed'
                : scheduled
                  ? 'Start now'
                  : width / fontScale < 360 ? 'Start' : 'Start mission'
            }
            disabled={blocked}
            onPress={() => storePlan({ ...p, when: '', minutes: running ? 0 : p.minutes }, true)}
          />
        </View>
      </View>
    </View>
  );
}
