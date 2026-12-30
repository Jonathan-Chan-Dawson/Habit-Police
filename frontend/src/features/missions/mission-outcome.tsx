import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from '@/components/themed';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { useSession } from '../session';
import { goalFor } from '../agenda/model';
import { memberRef } from '@/services/attempt';
import type { MissionResult } from '@/services/precinct';
import { EventBean, UpdateCard } from '../characters/update-card';
import { Action, fieldStyle, wrap } from './mission-editor';

export const verdict = {
  worked: { color: '#71e3bd', icon: 'check' },
  partly: { color: colors.gold, icon: 'target' },
  didnt: { color: '#ffad95', icon: 'history' },
} as const;
export const results: { value: MissionResult; label: string }[] = [
  { value: 'worked', label: 'It worked' },
  { value: 'partly', label: 'Partly' },
  { value: 'didnt', label: 'Didn’t help' },
];
export const resultLabel = (value?: MissionResult) =>
  results.find((r) => r.value === value)?.label ?? 'Done';

export function MissionOutcome({ memberId }: { memberId?: string }) {
  const {
    outcome,
    clearOutcome,
    applyMissionTime,
    shift,
    motion,
    askBean,
    setIntent,
    setPanel,
    setThread,
    setReferences,
    roster,
    draft,
    pending,
    uncertain,
    setDraft,
    references,
  } = useSession();
  if (!outcome || (memberId && outcome.memberId !== memberId)) return null;
  const { color, icon } = verdict[outcome.result];
  const time = outcome.time;
  const person = time && roster.find(m => m.id === time.id && !m.archived);
  const entry = time && shift.journal.entries[time.day]?.[time.id];
  const goal = time && goalFor(shift.journal, time.id, time.day);
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: 6 }}>
      <View
        style={{
          borderRadius: 16,
          backgroundColor: color + '12',
          paddingHorizontal: 12,
          paddingVertical: 9,
        }}
      >
        <View style={[row, { gap: 8 }]}>
          <View
            style={[
              center,
              { width: 30, height: 30, borderRadius: 15, backgroundColor: color + '22' },
            ]}
          >
            <Icon name={icon} size={19} color={color} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Label size={13} color={color} weight="heavy">
              {resultLabel(outcome.result)}
            </Label>
            <Label numberOfLines={2} weight="bold" size={14}>
              {outcome.title}
            </Label>
          </View>
          <Button
            accessibilityLabel="Dismiss result"
            style={[center, { width: 44 }]}
            onPress={clearOutcome}
          >
            <Icon name="close" size={17} color={colors.muted} />
          </Button>
        </View>
        {time && person && goal?.unit === 'Minutes' && time.day <= shift.day &&
          entry?.note !== 'Rest' && (entry?.amount ?? 0) === time.before && (
            <View style={{ gap: 4, paddingVertical: 6 }}>
              <Label size={14} color={colors.muted}>
                {person.habit} · {time.day === shift.day ? 'Today' : time.day} · {time.before} → {time.before + time.minutes}/{goal.target} min
              </Label>
              <Action icon="plus" title={'Add ' + time.minutes + ' min to ' + person.habit} onPress={applyMissionTime} />
            </View>
          )}
        {askBean &&
          !draft &&
          !references.length &&
          !pending &&
          !uncertain &&
          outcome.result !== 'worked' && (
            <Button
              style={[row, center]}
              onPress={() => {
                const person = roster.find((m) => m.id === outcome.memberId);
                setThread([]);
                setIntent('Investigate');
                setReferences([
                  ...(person ? [memberRef(person)] : []),
                  {
                    kind: 'mission',
                    id: outcome.id,
                    title: outcome.title,
                    preview: resultLabel(outcome.result),
                  },
                ]);
                setDraft('What got in the way? Ask me a follow-up, then adjust the mission.');
                router.navigate('/');
                setPanel('Conversation');
              }}
            >
              <Icon name="idea" size={16} color={colors.blue} />
              <Label weight="bold" color={colors.blue} size={14}>
                Adjust with Bean
              </Label>
            </Button>
          )}
        {outcome.result === 'worked' && (
          <OrderOffer key={outcome.id} id={outcome.id} title={outcome.title} />
        )}
      </View>
      {!!outcome.updates.length && <EventBean event={outcome.updates[0].event} />}
      {outcome.updates.map((update) => (
        <UpdateCard key={update.member.id + update.event} update={update} motion={motion} />
      ))}
    </View>
  );
}
function OrderOffer({ id, title }: { id: string; title: string }) {
  const { orders, setOrders, memoryLabel } = useSession();
  const [value, write] = useState('Next time, I’ll try this — ' + title);
  const [editing, edit] = useState(false);
  const [hidden, hide] = useState(false);
  if (hidden || orders[id]) return null;
  return (
    <View style={{ gap: 8 }}>
      {editing ? (
        <>
          <Label weight="heavy">Standing order · {memoryLabel}</Label>
          <TextInput
            style={fieldStyle}
            value={value}
            multiline
            accessibilityLabel="Standing order"
            onChangeText={write}
            maxLength={400}
          />
          <View style={wrap}>
            <Action
              primary
              disabled={!value.trim()}
              title="Approve"
              onPress={() => setOrders((old) => ({ ...old, [id]: value.trim() }))}
            />
            <Action title="Dismiss" onPress={() => hide(true)} />
          </View>
        </>
      ) : (
        <Button style={[row, { paddingLeft: 38, gap: 5 }]} onPress={() => edit(true)}>
          <Icon name="plus" color={colors.blue} size={15} />
          <Label size={14} color={colors.blue} weight="bold">
            Save as standing order
          </Label>
        </Button>
      )}
    </View>
  );
}
