import { useKeepAwake } from 'expo-keep-awake';
import { memo, useState, useSyncExternalStore } from 'react';
import { useWindowDimensions } from 'react-native';
import { View, paint, usePalette } from '@/components/themed';
import Svg, { Circle } from 'react-native-svg';
import { Officer } from '@/components/art/officer';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import type { Mission } from '@/services/precinct';
import { clock, timerLeft, adjustedOffset } from '@/services/timer';
import { adjustFocus } from '../agenda/focus';
import { useSession } from '../session';

// Every mounted link and the full dial read the same deadline. One shared
// refresh keeps hidden tabs from each starting their own interval.
const listeners = new Set<() => void>();
let refresh: ReturnType<typeof setInterval> | undefined;
function subscribe(listener: () => void) {
  listeners.add(listener);
  refresh ??= setInterval(() => listeners.forEach(update => update()), 1000);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      clearInterval(refresh);
      refresh = undefined;
    }
  };
}

function useSecondsLeft(m: Mission, offset: number) {
  const pausedAt = m.pausedAt ?? m.local?.pausedAt;
  const read = () => m.startedAt && m.minutes
    ? timerLeft(m.startedAt, m.minutes, offset, pausedAt ? Date.parse(pausedAt) : Date.now())
    : 0;
  return useSyncExternalStore(subscribe, read, read);
}

export function TimerLink({ mission: m, date }: { mission: Mission; date?: string }) {
  const { offsets, openMission, planner } = useSession();
  const left = useSecondsLeft(m, offsets[m.id] ?? 0);
  const paused = !!(m.pausedAt || m.local?.pausedAt);
  const focus = m.id.startsWith('focus:');
  const finished = !!m.minutes && !left;
  const status = finished ? (focus ? planner.focusReviewLabel : 'Time’s up') : paused ? 'Paused' : focus ? 'Focus' : 'Mission';
  const tint = finished || paused ? colors.gold : '#79e6c9';
  return (
    <Button onPress={() => openMission(m.id)}
      accessibilityLabel={'Open timer for ' + m.title + ' · ' + status}
      style={[row, { minHeight: 54, gap: 10, paddingVertical: 8,
        paddingHorizontal: 12, backgroundColor: '#223551', borderRadius: 15 }]}>
      <Icon name={paused ? 'pause' : focus ? 'clock' : 'target'} color={tint} size={20} />
      <View style={{ flex: 1, gap: 2 }}>
        <Label size={12} color={tint} weight="bold">{date ? date + ' · ' : ''}{status}</Label>
        <Label weight="heavy" size={15} numberOfLines={2}>{m.title}</Label>
      </View>
      {!!left && <Label size={17} color={tint} weight="heavy" style={{ fontVariant: ['tabular-nums'] }}>{clock(left)}</Label>}
      <Icon name="right" color={colors.blue} size={16} />
    </Button>
  );
}

// Mount only for an open, running dial. Mini timers never hold a wake lock.
function KeepTimerAwake() {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  return null;
}

const TimerBean = memo(function TimerBean({ size }: { size: number }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Officer size={size} motion={false} happy />
    </View>
  );
});

export function Timer({
  mission: m,
  fullscreen,
  paused,
  clash,
}: {
  mission: Mission;
  fullscreen: boolean;
  paused: boolean;
  clash: boolean;
}) {
  const { width, height } = useWindowDimensions();
  const diameter = fullscreen ? Math.min(212, Math.max(164, width - 110), height < 620 ? 172 : 212) : 164;
  const { offsets, setOffsets, planner, preferences, appearance } = useSession();
  const showBean = appearance.minimal ? preferences.minimalTimerBean : preferences.timerBean;
  const [adjusting, setAdjusting] = useState(false);
  const offset = offsets[m.id] ?? 0;
  const left = useSecondsLeft(m, offset);
  const running = left > 0 && !paused;
  const tint = running ? '#73e1c3' : colors.gold;
  function adjust(delta: number) {
    if (m.id.startsWith('focus:')) {
      planner.setFocus(old => old && 'focus:' + old.id === m.id ? adjustFocus(old, delta) : old);
      return;
    }
    const instant = paused ? Date.parse(m.pausedAt ?? m.local!.pausedAt!) : Date.now();
    setOffsets((old) => ({
      ...old,
      [m.id]: adjustedOffset(m.startedAt!, m.minutes, old[m.id] ?? 0, instant, delta),
    }));
  }
  const theme = usePalette();
  const dial = (
    <View style={[center, { width: diameter, height: diameter }]}>
      <View style={{ position: 'absolute' }}>
        <Svg width={diameter} height={diameter} viewBox="0 0 124 124">
          <Circle cx={62} cy={62} r={56} stroke={theme?.rule ?? "#263650"} strokeWidth={7} fill="none" />
          <Circle
            cx={62}
            cy={62}
            r={56}
            stroke={paint(theme, tint)}
            strokeWidth={7}
            strokeLinecap="round"
            fill="none"
            transform="rotate(-90 62 62)"
            strokeDasharray={[352, 352]}
            strokeDashoffset={352 * (1 - left / Math.max(1, m.minutes * 60 + offset))}
          />
        </Svg>
      </View>
      {showBean ? <TimerBean size={Math.round(diameter * 0.23)} /> : (
        <Icon name={running ? 'lock' : paused ? 'pause' : 'check'} color={tint} size={fullscreen ? 24 : 17} />
      )}
      <Label weight="heavy" size={11} maxFontSizeMultiplier={1.35}
        style={{ letterSpacing: 1 }} color={tint}>
        {!left ? 'TIME’S UP' : paused ? 'PAUSED' : 'LOCKED IN'}
      </Label>
      <Label
        accessibilityRole="timer"
        weight="heavy"
        adjustsFontSizeToFit
        numberOfLines={1}
        size={Math.round(diameter * (left >= 6000 ? 0.19 : 0.24))}
        style={{ fontVariant: ['tabular-nums'], maxWidth: '78%', textAlign: 'center' }}
      >
        {clock(left)}
      </Label>
    </View>
  );
  return (
    <View style={[center, { gap: 4, padding: 8, borderRadius: 20, backgroundColor: colors.ink }]}>
      {preferences.timerAwake && running && <KeepTimerAwake />}
      {dial}
      <Button accessibilityState={{ expanded: adjusting }} onPress={() => setAdjusting(open => !open)}
        style={[row, center, { gap: 7, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#223551' }]}>
        <Icon name="settings" color={colors.blue} size={17} />
        <Label color={colors.blue} weight="bold" size={14} style={{ flexShrink: 1 }}>Adjust time</Label>
        <Icon name={adjusting ? 'up' : 'down'} color={colors.blue} size={15} />
      </Button>
      {adjusting && <View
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
      </View>}
    </View>
  );
}
