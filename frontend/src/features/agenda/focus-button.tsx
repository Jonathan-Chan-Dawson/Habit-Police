import { useState, type ReactNode } from 'react';
import { View } from '@/components/themed';
import { ActionDialog, Button, Label, center, row as horizontal } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { AmountInput } from './measure';
import { Icon } from '@/components/art/symbols';
import { useSession } from '../session';
import { focusMission, readFocus, startFocus } from './focus';
import { maxAmount, suggestedGoal } from './model';
import type { AgendaRow } from './schedule';
import { SmallAction } from './small-action';
import { accent } from './theme';

export function FocusButton({ row: { item, entry }, compact, suggested, onStart, render }: {
  row: { item: Pick<AgendaRow['item'], 'id' | 'title' | 'goal' | 'archived'>; entry?: AgendaRow['entry'] };
  compact?: boolean; suggested?: number; onStart?: () => void;
  render?: (start: () => void, name: string, running: boolean, label: string) => ReactNode;
}) {
  const { shift, planner, running, openMission, cue } = useSession();
  const [draft, edit] = useState<string>();
  const amount = entry?.amount ?? 0;
  if (entry?.note === 'Rest' || item.archived || amount >= maxAmount) return null;
  const aim = suggestedGoal(item.goal, shift.pace);
  const minutes = suggested ?? (item.goal.unit === 'Pages' ? 5 :
    Math.min(9999, maxAmount - amount, amount < aim ? aim - amount : aim));
  const existing = planner.focus ? focusMission(planner.focus) : running;
  const same = planner.focus?.id === item.id && planner.focus.day === shift.day;
  const paused = same && planner.focus && readFocus(planner.focus).status === 'paused';
  if (compact && existing && !same) return null;
  const label = !existing ? 'Focus timer' : !same ? 'Timer in use' : paused ? 'Paused timer' : 'View timer';
  const name = existing ? 'View timer for ' + existing.title : 'Set focus timer for ' + item.title;
  const close = () => edit(undefined);
  function open() {
    if (existing && same) return openMission(existing.id);
    edit(String(minutes));
  }
  function start() {
    if (!Number(draft) || existing) return;
    const focus = startFocus(item.id, item.title, shift.day, Number(draft), undefined, amount);
    close();
    onStart?.();
    planner.setFocus(item.goal.unit === 'Minutes' ? focus : { ...focus, checkOff: true });
    cue('start');
    openMission(focusMission(focus).id);
  }
  return (
    <>
      {render ? render(open, name, !!existing, label) : (
        <SmallAction primary={!!suggested} label={suggested && !existing ? minutes + ' min focus' : label}
          action={open} name={name}
          icon={compact ? <Icon name={existing ? 'clock' : 'play'} color={accent} size={18} /> : undefined} />
      )}
      {draft !== undefined && (
        <ActionDialog title={existing ? 'Timer in use' : 'Focus timer'} onCancel={close}>
          <View style={horizontal}>
            <Icon name="clock" color={accent} size={22} />
            <Label weight="heavy" color={accent} style={{ flex: 1 }}>{existing?.title ?? item.title}</Label>
          </View>
          {existing ? (
            <Label color={colors.muted}>Finish or discard the current {planner.focus ? 'session' : 'mission timer'} before starting another timer.</Label>
          ) : <>
            <Label weight="bold" size={14}>Minutes</Label>
            <AmountInput label="Minutes" value={draft} change={edit} limit={9999} />
            <Label size={15} color={colors.muted}>Closing the timer pauses it. {item.goal.unit === 'Pages'
              ? 'Enter the pages you read when you finish.'
              : item.goal.unit === 'Minutes' ? 'Review your minutes before saving.' : 'You choose when to mark this done.'}</Label>
          </>}
          <View style={horizontal}>
            <Button onPress={close} style={[center, { paddingHorizontal: 8 }]}>
              <Label weight="bold" color={colors.blue}>Cancel</Label>
            </Button>
            <Button disabled={!existing && !Number(draft)}
              onPress={existing ? () => { close(); openMission(existing.id); } : start}
              style={[center, horizontal, { flex: 1, borderRadius: 13, backgroundColor: accent, opacity: existing || Number(draft) ? 1 : 0.5 }]}>
              <Icon name={existing ? 'clock' : 'play'} color={colors.ink} size={18} />
              <Label weight="heavy" color={colors.ink} style={{ flexShrink: 1 }}>{existing ? 'View timer' : 'Start timer'}</Label>
            </Button>
          </View>
        </ActionDialog>
      )}
    </>
  );
}
