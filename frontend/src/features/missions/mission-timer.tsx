import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import type { Mission } from '@/services/precinct';
import { clock, timerLeft, adjustedOffset } from '@/services/timer';
import { readFocus, type Focus } from '../agenda/focus';
import { goalFor, maxAmount } from '../agenda/model';
import { routineOn } from '../agenda/routines';
import { useSession } from '../session';
import { Action, fieldStyle } from './mission-editor';

export function Timer({
  mission: m,
  fullscreen,
  compact = false,
  paused,
  clash,
}: {
  mission: Mission;
  fullscreen: boolean;
  compact?: boolean;
  paused: boolean;
  clash: boolean;
}) {
  const diameter = compact ? 66 : fullscreen ? 212 : 164;
  const { offsets, setOffsets } = useSession();
  const [now, setNow] = useState(Date.now);
  const offset = offsets[m.id] ?? 0;
  const at = paused ? Date.parse(m.pausedAt ?? m.local!.pausedAt!) : now;
  const left = timerLeft(m.startedAt!, m.minutes, offset, at);
  function adjust(delta: number) {
    const instant = paused ? at : Date.now();
    setNow(instant);
    setOffsets((old) => ({
      ...old,
      [m.id]: adjustedOffset(m.startedAt!, m.minutes, old[m.id] ?? 0, instant, delta),
    }));
  }
  const running = left > 0 && !paused;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running, m.startedAt]);
  const dial = (
    <View style={[center, { width: diameter, height: diameter }]}>
      <View style={{ position: 'absolute' }}>
        <Svg width={diameter} height={diameter} viewBox="0 0 124 124">
          <Circle cx={62} cy={62} r={56} stroke="#263650" strokeWidth={7} fill="none" />
          <Circle
            cx={62}
            cy={62}
            r={56}
            stroke={running ? '#73e1c3' : colors.gold}
            strokeWidth={7}
            strokeLinecap="round"
            fill="none"
            transform="rotate(-90 62 62)"
            strokeDasharray={[352, 352]}
            strokeDashoffset={352 * (1 - left / Math.max(1, m.minutes * 60 + offset))}
          />
        </Svg>
      </View>
      {!compact && (
        <>
          <Icon
            name={running ? 'lock' : paused ? 'pause' : 'check'}
            color={running ? '#73e1c3' : colors.gold}
            size={fullscreen ? 24 : 17}
          />
          <Label
            weight="heavy"
            size={11}
            style={{ letterSpacing: 1 }}
            color={running ? '#73e1c3' : colors.gold}
          >
            {!left ? 'TIME’S UP' : paused ? 'PAUSED' : 'LOCKED IN'}
          </Label>
        </>
      )}
      <Label
        accessibilityRole="timer"
        weight="heavy"
        adjustsFontSizeToFit
        numberOfLines={1}
        size={compact ? 17 : left >= 6000 ? 33 : fullscreen ? 53 : 42}
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {clock(left)}
      </Label>
    </View>
  );
  if (compact) return dial;
  if (m.id.startsWith('focus:')) return <View style={center}>{dial}</View>;
  return (
    <View style={[center, { gap: 6, padding: 8, borderRadius: 20, backgroundColor: colors.ink }]}>
      {dial}
      <View
        style={[
          row,
          { gap: 6, alignSelf: 'stretch', maxWidth: 410, width: '100%', marginHorizontal: 'auto' },
        ]}
      >
        {[10, 60, 600].map((step) => (
          <View key={step} style={{ flex: 1, gap: 4 }}>
            {[1, -1].map((sign) => {
              const disabled = sign > 0 ? clash : left === 0;
              const tint = sign > 0 ? '#79e6c9' : '#a3c6ff';
              return (
                <Button
                  key={sign}
                  accessibilityLabel={
                    (sign > 0 ? 'Add ' : 'Subtract ') +
                    (step === 10 ? '10 seconds' : step === 60 ? '1 minute' : '10 minutes')
                  }
                  disabled={disabled}
                  onPress={() => adjust(step * sign)}
                  style={[
                    center,
                    {
                      backgroundColor: tint + '14',
                      borderRadius: 12,
                      opacity: disabled ? 0.45 : 1,
                    },
                  ]}
                >
                  <Label color={tint} weight="heavy" size={15}>
                    {sign > 0 ? '+' : '−'}
                    {step === 10 ? '10s' : step / 60 + 'm'}
                  </Label>
                </Button>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

// Finishing a timed habit is a request to review the minutes. Only Save writes
// to the original day's journal. Never manufacture a case or mission result.
export function FocusReview({ focus }: { focus: Focus }) {
  const { planner, shift, roster, setPanel, cue, confirmChange } = useSession();
  const { id, day } = focus;
  const { elapsedMs, suggestedMinutes } = readFocus(focus);
  const value = focus.reviewMinutes ?? (suggestedMinutes ? String(suggestedMinutes) : '');
  const date = new Date(day + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const item = Object.hasOwn(planner.routines, id) ? routineOn(planner.routines, id, day) : undefined;
  const member = roster.find(m => m.id === id && m.kind === 'academy');
  const entry = shift.journal.entries[day]?.[id];
  const goal = entry?.goal ?? item?.goal ?? goalFor(shift.journal, id, day);
  const total = (entry?.amount ?? 0) + Number(value);
  const problem = day > shift.day ? 'The session starts in the future. Check your device date.'
    : (!item && !member) || goal.unit !== 'Minutes' ? 'The original minutes goal is unavailable.'
    : total > maxAmount ? 'Reduce the minutes to stay within the daily limit.'
    : undefined;

  function save() {
    if (problem || !Number(value)) return;
    if (item) planner.log(item, day, total);
    else if (member) shift.logAmount(member, day, total);
    else return;
    planner.setFocus(undefined);
    setPanel(undefined);
    confirmChange(focus.title + ' · ' + Number(value) + ' min added to ' + date);
    if (item) cue('worked');
  }

  return (
    <View style={{ gap: 12 }}>
      <Label color={colors.muted} style={{ textAlign: 'center' }}>Tracked {clock(Math.floor(elapsedMs / 1000))} on {date}</Label>
      <View style={row}>
        <Label weight="bold" style={{ flex: 1 }}>Minutes to add</Label>
        <TextInput
          accessibilityLabel={'Minutes to add on ' + date}
          keyboardType="number-pad"
          value={value}
          maxLength={4}
          selectTextOnFocus
          placeholder="0"
          placeholderTextColor={colors.muted}
          style={[fieldStyle, { width: 84, textAlign: 'center' }]}
          onChangeText={text => planner.setFocus({ ...focus, reviewMinutes: text.replace(/\D/g, '') })}
        />
      </View>
      {problem ? <Label color={colors.gold} accessibilityRole="alert">{problem}</Label> : !Number(value) ? (
        <Label color={colors.muted} size={14}>
          {suggestedMinutes ? 'Enter at least 1 minute to save.' : 'Less than a minute tracked. Enter whole minutes to log or discard this session.'}
        </Label>
      ) : (
        <Label color={colors.muted} size={14}>
          {entry?.note === 'Rest' ? 'Replaces rest on ' + date + ' with ' : date + ' total after saving · '}{total} min
        </Label>
      )}
      <Action title={day === shift.day ? 'Save time' : 'Save to ' + date} icon="check" primary disabled={!!problem || !Number(value)} onPress={save} />
    </View>
  );
}
