import { Icon } from '@/components/art/symbols';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Button, Label, row, center } from '@/components/ui';
import { colors, typeface } from '@/constants/precinct';
import { useSession } from '../session';
import { scheduleTime } from '@/services/attempt';
import type { Plan } from '@/services/precinct';

export function Action({
  title,
  onPress,
  primary = false,
  disabled = false,
}: {
  title: string;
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
        {
          paddingHorizontal: 12,
          borderRadius: 14,
          backgroundColor: primary ? colors.blue : '#ffffff0e',
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      <Label weight="heavy" size={15} color={primary ? colors.ink : colors.blue}>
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

function Section({
  icon,
  title,
}: {
  icon: 'target' | 'academy' | 'history' | 'missions' | 'profile';
  title: string;
}) {
  return (
    <View
      style={[row, { borderTopWidth: 1, borderColor: colors.line, paddingTop: 16, marginTop: 6 }]}
    >
      <Icon name={icon} color={colors.blue} size={19} />
      <Label weight="heavy" size={17}>
        {title}
      </Label>
    </View>
  );
}
export function MissionEditor() {
  const {
    editor: p,
    setEditor,
    storePlan,
    setPicking,
    discard,
    setDiscard,
    setPanel,
    running,
    busy,
    uncertain,
  } = useSession();
  const [opened] = useState(Date.now);
  const [more, expand] = useState(!!p?.steps.length || !!p?.when);
  const [customTimer, setCustomTimer] = useState(() => !!p?.minutes && ![2, 5, 15].includes(p.minutes));
  const [customMinutes, setCustomMinutes] = useState(() => String(p?.minutes || ''));
  if (!p) return null;
  function update(patch: Partial<Plan>) {
    setEditor((old) => old && { ...old, ...patch, daily: false });
  }
  if (discard)
    return (
      <View style={{ gap: 12 }}>
        <Label weight="heavy" size={20}>
          Discard this draft?
        </Label>
        <Label>Saved missions won’t change.</Label>
        <Action primary title="Keep editing" onPress={() => setDiscard(false)} />
        <Action
          title="Discard"
          onPress={() => {
            setEditor(undefined);
            setDiscard(false);
            setPanel('Missions');
          }}
        />
      </View>
    );
  const input = (label: string, value: string, change: (text: string) => void, multi = false) => (
    <TextInput
      accessibilityLabel={label}
      placeholder={label}
      placeholderTextColor={colors.muted}
      value={value}
      onChangeText={change}
      style={fieldStyle}
      multiline={multi}
      maxLength={400}
    />
  );
  const scheduled = !!p.when.trim();
  const invalid = scheduled && !(scheduleTime(p.when) > opened);
  const blocked = !p.objective.trim() || invalid || !!busy || !!uncertain || p.minutes > 240;
  return (
    <View style={{ gap: 12, paddingBottom: 24 }}>
      <Label color={colors.gold} size={13} weight="heavy">
        SESSION ONLY · CLEARS ON RELOAD
      </Label>
      <Label weight="heavy" size={20}>
        What’s the move?
      </Label>
      <Label size={14} color={colors.muted}>
        Start with one action. Everything else is optional.
      </Label>
      {input('One concrete goal', p.objective, (objective) => update({ objective }), true)}
      <Section icon="profile" title="Who’s involved?" />
      <Action
        title={'Choose people · ' + p.people.length}
        onPress={() => {
                setPicking(true);
        }}
      />
      {p.people.map((r, i) => (
        <Button
          key={r.kind + r.id}
          style={row}
          onPress={() => update({ people: [r, ...p.people.filter((x) => x !== r)] })}
        >
          <Label color={i ? colors.muted : colors.gold} size={13}>
            {!i ? '★ Primary' : r.kind === 'recruit' ? 'Support' : 'Related'}
          </Label>
          <Label style={{ flex: 1 }} weight="bold">
            {r.title}
          </Label>
        </Button>
      ))}
      {p.people.length > 1 && (
        <Label size={13}>Tap a name to make it primary. Linking earns no credit.</Label>
      )}
      <Section icon="academy" title="Effort" />
      <View style={wrap}>
        {(['Easy', 'Standard', 'Stretch'] as const).map((e) => (
          <Action
            key={e}
            title={e}
            primary={e === p.effort}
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
      <Section icon="history" title="Focus timer" />
      <View style={wrap}>
        {[0, 2, 5, 15].map((n) => (
          <Action
            key={n}
            title={n ? n + ' min' : 'Untimed'}
            primary={!customTimer && p.minutes === n}
            onPress={() => { setCustomTimer(false); update({ minutes: n }); }}
          />
        ))}
        <Action title="Custom" primary={customTimer} onPress={() => {
          setCustomTimer(true);
          update({ minutes: Number(customMinutes) || 0 });
        }} />
      </View>
      {customTimer && (
        <TextInput
          accessibilityLabel="Custom timer minutes"
          placeholder="Minutes · 0–240"
          placeholderTextColor={colors.muted}
          keyboardType="number-pad"
          value={customMinutes}
          onChangeText={(value) => {
            const digits = value.replace(/\D/g, '').slice(0, 3);
            setCustomMinutes(digits);
            update({ minutes: Number(digits) || 0 });
          }}
          style={fieldStyle}
        />
      )}
      <Action
        title={more ? 'Hide details' : 'Steps, schedule & details'}
        onPress={() => expand(!more)}
      />
      {more && (
        <>
          <Section icon="target" title="Name & purpose" />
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
          <Section icon="missions" title="Checklist" />
          {p.steps.map((step, i) => (
            <View key={i} style={row}>
              <View style={{ flex: 1 }}>
                {input(
                  'Step ' + (i + 1),
                  step,
                  (text) => update({ steps: p.steps.map((s, j) => (j === i ? text : s)) }),
                  true,
                )}
              </View>
              {!!i && (
                <Button
                  accessibilityLabel={'Move step ' + (i + 1) + ' up'}
                  style={{ width: 44 }}
                  onPress={() => {
                    const steps = p.steps.slice();
                    steps.splice(i - 1, 0, ...steps.splice(i, 1));
                    update({ steps });
                  }}
                >
                  <Label size={22}>↑</Label>
                </Button>
              )}
              <Button
                style={{ width: 44 }}
                accessibilityLabel={'Remove step ' + (i + 1)}
                onPress={() => update({ steps: p.steps.filter((_, j) => i !== j) })}
              >
                <Label size={22}>×</Label>
              </Button>
            </View>
          ))}
          <Action title="+ Add step" onPress={() => update({ steps: [...p.steps, ''] })} />
          {input('Resource or note', p.resource, (resource) => update({ resource }), true)}
          <Label>Due in {p.zone} · No reminders</Label>
          {input('YYYY-MM-DD HH:mm', p.when, (when) => update({ when }))}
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
        <Label>Another timer is running. Save this for later or pause the other timer first.</Label>
      )}
      {(busy || uncertain) && <Label>Resolve the pending request before saving.</Label>}
      {!scheduled && (
        <Action
          primary
          title="Start now"
          disabled={blocked || (!!running && !!p.minutes)}
          onPress={() => storePlan(p, true)}
        />
      )}
      <Action
        primary={scheduled}
        title={scheduled ? 'Schedule' : p.id ? 'Save changes' : 'Save for later'}
        disabled={blocked}
        onPress={() => storePlan(p, false)}
      />
    </View>
  );
}
