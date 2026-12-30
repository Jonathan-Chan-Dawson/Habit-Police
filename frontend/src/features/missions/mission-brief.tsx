import { useState } from 'react';
import { Animated } from 'react-native';
import { View } from '@/components/themed';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { useSession } from '../session';
import { plannedTime } from '@/services/attempt';
import type { Member, Plan } from '@/services/precinct';
import { useRevealScale } from '../academy/rank';
import { CasePortrait } from '../characters/identity';
import { StepList } from './mission-editor';

// Existing assignments open in the workspace. Only unsigned briefs allow inline editing.
export function MissionBrief({
  plan,
  member,
  onExpand,
  onEdit,
}: {
  plan: Plan;
  member?: Member;
  onExpand: () => void;
  onEdit?: (steps: string[]) => void;
}) {
  const [open, toggle] = useState(false);
  const [editing, edit] = useState(false);
  const { motion, connected, appearance } = useSession();
  const scale = useRevealScale(motion);
  const ink = '#23334b';
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <View
        style={[
          row,
          {
            alignSelf: 'flex-start',
            gap: 6,
            backgroundColor: colors.gold,
            paddingHorizontal: 14,
            paddingVertical: 6,
            borderTopLeftRadius: 13,
            borderTopRightRadius: 18,
          },
        ]}
      >
        <Icon name="missions" size={16} color={ink} />
        <Label size={12} weight="heavy" color={ink} style={{ letterSpacing: 1.4 }}>
          MISSION BRIEF
        </Label>
      </View>
      <View
        style={{
          gap: 9,
          backgroundColor: '#fff0d3',
          borderRadius: 16,
          borderTopLeftRadius: 0,
          padding: 14,
          paddingBottom: plan.steps.length || onEdit ? 4 : 14,
          borderBottomWidth: 4,
          borderColor: '#daaa65',
        }}
      >
        <View style={[row, { gap: 6 }]}>
          {member ? (
            <CasePortrait member={member} size={42} />
          ) : (
            <Icon name="target" color="#9e5216" size={19} />
          )}
          <Label size={14} color="#804313" weight="heavy" style={{ flex: 1 }}>
            {member ? (appearance.names ? member.name : member.habit) : plan.purpose}
          </Label>
          <Icon name="history" color={ink} size={16} />
          <Label size={14} color={ink} weight="bold">
            {plan.minutes ? plan.minutes + ' min' : 'Untimed'}
          </Label>
        </View>
        <Label weight="heavy" color={ink} size={20}>
          {plan.objective}
        </Label>
        {connected && member && plan.people.length > 1 && (
          <Label size={14} color="#804313">
            Only {appearance.names ? member.name : member.habit} earns progress when you rate this “It worked”.
          </Label>
        )}
        {!!plan.when && (
          <Label size={14} weight="bold" color="#804313">
            {plannedTime(plan.when)}
          </Label>
        )}
        {(!!plan.steps.length || onEdit) && (
          <View style={{ borderTopWidth: 1, borderColor: '#dbc79f' }}>
            <View style={[row, { gap: 4 }]}>
              <Button
                style={[row, { gap: 6, flex: 1 }]}
                accessibilityLabel={plan.steps.length ? 'Mission steps' : 'Add mission steps'}
                accessibilityState={{ expanded: open }}
                disabled={editing}
                onPress={() => {
                  if (!open) onExpand();
                  if (!plan.steps.length && onEdit) {
                    edit(true);
                    onEdit(['']);
                  }
                  toggle(!open);
                }}
              >
                <Icon name="missions" size={17} color={ink} />
                <Label weight="bold" size={15} color={ink} style={{ flex: 1 }}>
                  {plan.steps.length
                    ? plan.steps.length + (plan.steps.length === 1 ? ' step' : ' steps')
                    : 'Add steps'}
                </Label>
                {!editing && (
                  <Icon
                    name={plan.steps.length ? (open ? 'up' : 'down') : 'plus'}
                    size={17}
                    color={ink}
                  />
                )}
              </Button>
              {onEdit && (editing || !!plan.steps.length) && (
                <Button
                  accessibilityLabel={editing ? 'Done editing steps' : 'Edit mission steps'}
                  style={[row, { gap: 4, paddingHorizontal: 8 }]}
                  onPress={() => {
                    if (editing) onEdit(plan.steps.map((v) => v.trim()).filter(Boolean));
                    else onExpand();
                    toggle(true);
                    edit(!editing);
                  }}
                >
                  <Icon name={editing ? 'check' : 'pencil'} size={15} color="#355580" />
                  <Label weight="heavy" color="#355580" size={14}>
                    {editing ? 'Done' : 'Edit steps'}
                  </Label>
                </Button>
              )}
            </View>
            {editing && onEdit && (
              <View style={{ paddingBottom: 8 }}>
                <StepList
                  items={plan.steps.map((text) => ({ text, done: false }))}
                  change={(items) => onEdit(items.map((v) => v.text))}
                />
              </View>
            )}
            {open &&
              (!editing || !onEdit) &&
              plan.steps.map((step, i) => (
                <View
                  key={i}
                  style={[row, { alignItems: 'flex-start', gap: 10, paddingVertical: 7 }]}
                >
                  <View
                    style={[
                      center,
                      { borderRadius: 11, width: 22, height: 22, backgroundColor: '#f5dba7' },
                    ]}
                  >
                    <Label size={13} color={ink} weight="heavy">
                      {i + 1}
                    </Label>
                  </View>
                  <Label size={15} color={ink} style={{ flex: 1, lineHeight: 22 }}>
                    {step}
                  </Label>
                </View>
              ))}
          </View>
        )}
      </View>
    </Animated.View>
  );
}
