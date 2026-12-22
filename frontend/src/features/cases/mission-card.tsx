import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { CasePortrait } from './identity';
import { router } from 'expo-router';
import { Button, Label, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { useSession } from '@/features/session';
import type { Mission, MissionResult } from '@/services/precinct';
import { clock, secondsLeft } from '@/services/timer';
import { UpdateCard } from './update-card';

const results: { value: MissionResult; label: string }[] = [
  { value: 'worked', label: 'It worked' },
  { value: 'partly', label: 'Partly' },
  { value: 'didnt', label: 'Didn’t help' },
];
export const resultLabel = (value?: MissionResult) =>
  results.find((r) => r.value === value)?.label ?? 'Done';

function Timer({ startedAt, minutes }: { startedAt: string; minutes: number }) {
  const [now, setNow] = useState(() => Date.now());
  const left = secondsLeft(startedAt, minutes, now);
  const running = left > 0;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  return (
    <View style={{ gap: 6 }}>
      <Label
        accessibilityRole="timer"
        weight="heavy"
        size={running ? 30 : 17}
        color={running ? colors.paper : colors.gold}
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {running ? clock(left) : 'Time’s up! How did it go?'}
      </Label>
      <View style={{ height: 6, borderRadius: 6, backgroundColor: '#0004', overflow: 'hidden' }}>
        <View
          style={{
            height: 6,
            borderRadius: 6,
            backgroundColor: colors.gold,
            width: `${100 - (left / (minutes * 60)) * 100}%`,
          }}
        />
      </View>
    </View>
  );
}

export function MissionCard({
  mission,
  showMember = true,
}: {
  mission: Mission;
  showMember?: boolean;
}) {
  const { data, busy, startMission, finishMission, caseFailure, setPanel, checks, setChecks } =
    useSession();
  const member = data?.members.find((m) => m.id === mission.memberId);
  const theme = palette[member?.kind ?? 'hq'];
  const checked = checks[mission.id] ?? [];
  const steps = mission.title
    .replace(/([.!?])\s+/g, '$1\n')
    .split(/\n+/)
    .filter(Boolean);
  const loading = busy === mission.id;
  const failure = caseFailure?.id === mission.id ? caseFailure.text : '';
  return (
    <View
      style={{
        backgroundColor: theme.panel,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: colors.line,
        borderLeftWidth: 4,
        borderLeftColor: theme.accent,
        padding: 16,
        gap: 12,
      }}
    >
      {showMember && member && (
        <Button
          style={row}
          onPress={() => {
            setPanel(undefined);
            router.push({ pathname: '/character', params: { id: member.id, tab: 'missions' } });
          }}
        >
          <View style={{ overflow: 'hidden', borderRadius: 10 }}>
            <CasePortrait member={member} size={54} />
          </View>
          <View style={{ flex: 1 }}>
            <Label size={14} weight="heavy">
              {member.name}
            </Label>
            <Label size={13} color={colors.muted}>
              {member.habit}
            </Label>
          </View>
          <Label color={theme.accent} size={24}>
            ›
          </Label>
        </Button>
      )}
      {mission.startedAt && steps.length > 1 ? (
        steps.map((step, i) => (
          <Button
            key={i}
            accessibilityRole="checkbox"
            aria-checked={checked.includes(i)}
            style={row}
            onPress={() =>
              setChecks((old) => ({
                ...old,
                [mission.id]: checked.includes(i)
                  ? checked.filter((n) => n !== i)
                  : [...checked, i],
              }))
            }
          >
            <Label color={theme.accent} size={20}>
              {checked.includes(i) ? '✓' : '○'}
            </Label>
            <Label
              style={{ flex: 1, textDecorationLine: checked.includes(i) ? 'line-through' : 'none' }}
            >
              {step}
            </Label>
          </Button>
        ))
      ) : (
        <Label size={18} weight="bold">
          {mission.title}
        </Label>
      )}
      {mission.startedAt ? (
        <>
          <Timer startedAt={mission.startedAt} minutes={mission.minutes} />
          <View style={[row, { gap: 8, flexWrap: 'wrap' }]}>
            {results.map(({ value, label }) => (
              <Button
                key={value}
                disabled={!!busy}
                onPress={() => finishMission(mission.id, value)}
                style={[
                  center,
                  {
                    flexGrow: 1,
                    paddingHorizontal: 10,
                    borderRadius: 14,
                    borderWidth: 1.5,
                    borderColor: theme.accent,
                    backgroundColor: value === 'worked' ? theme.accent : 'transparent',
                    opacity: busy ? 0.5 : 1,
                  },
                ]}
              >
                <Label
                  size={14}
                  weight="heavy"
                  color={value === 'worked' ? colors.ink : theme.accent}
                >
                  {label}
                </Label>
              </Button>
            ))}
          </View>
        </>
      ) : (
        <Button
          disabled={!!busy}
          onPress={() => startMission(mission.id)}
          style={[
            center,
            { borderRadius: 14, backgroundColor: theme.accent, opacity: busy ? 0.5 : 1 },
          ]}
        >
          <Label weight="heavy" color={colors.ink}>
            Start · {mission.minutes} min
          </Label>
        </Button>
      )}
      {loading && <ActivityIndicator accessibilityLabel="Saving" color={theme.accent} />}
      {!!failure && (
        <Label accessibilityRole="alert" size={14} color={colors.gold}>
          {failure}
        </Label>
      )}
    </View>
  );
}

const feedback: Record<MissionResult, string> = {
  worked: 'Nice work, Detective. It’s on the record.',
  partly: 'Some of it stuck. That’s useful evidence.',
  didnt: 'Thanks for trying it. That’s useful to know.',
};
/** What the last mission result changed. */
export function MissionOutcome({ memberId }: { memberId?: string }) {
  const { outcome, clearOutcome, motion, active } = useSession();
  if (!outcome || (memberId && outcome.memberId !== memberId)) return null;
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: 10 }}>
      <View style={[row, { backgroundColor: '#0003', borderRadius: 16, padding: 14 }]}>
        <View style={{ flex: 1 }}>
          <Label size={12} weight="heavy" color={colors.gold}>
            MISSION LOGGED · {resultLabel(outcome.result).toUpperCase()}
          </Label>
          <Label weight="heavy" numberOfLines={2}>
            {outcome.title}
          </Label>
          <Label size={15}>{feedback[outcome.result]}</Label>
          {active.some((m) => m.memberId === outcome.memberId) ? (
            <Label color={colors.blue} size={14}>
              Next mission ready below
            </Label>
          ) : (
            <Label size={14} color={colors.blue}>
              No further assignment on file.
            </Label>
          )}
        </View>
        <Button onPress={clearOutcome} style={[center, { width: 52 }]}>
          <Label size={14} weight="bold" color={colors.blue}>
            OK
          </Label>
        </Button>
      </View>
      {outcome.updates.map((update) => (
        <UpdateCard key={update.member.id + update.event} update={update} motion={motion} />
      ))}
    </View>
  );
}
