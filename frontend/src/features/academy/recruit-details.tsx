import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, View } from 'react-native';

import { Button, Label, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { CelebrationModal, type Celebration } from '@/features/academy/celebration-modal';
import { useSession } from '@/features/session';
import type { Rank, Recruit } from '@/services/precinct';

type ServerRecruit = Extract<Recruit, { source: 'server' }>;
type DemoRecruit = Extract<Recruit, { source: 'demo' }>;

// Streak lengths follow the backend rules: rank rises at 3, 5 and 7 days.
const ladder: { rank: Rank; days: number }[] = [
  { rank: 'Recruit', days: 0 },
  { rank: 'Private', days: 3 },
  { rank: 'Corporal', days: 5 },
  { rank: 'Sergeant', days: 7 },
];
const PRACTICE_XP = 25;

function Panel({ title, children }: { title: string; children: ReactNode }) {
  const theme = palette.academy;
  return (
    <View style={{ padding: 20, borderRadius: 18, backgroundColor: theme.panel, gap: 8 }}>
      <Label size={18} weight="heavy" color={theme.accent}>
        {title}
      </Label>
      {children}
    </View>
  );
}

export function RecruitDetails({ member }: { member: Recruit }) {
  return member.source === 'server' ? (
    <RankProgress member={member} />
  ) : (
    <DemoPractice member={member} />
  );
}

function RankProgress({ member }: { member: ServerRecruit }) {
  const index = ladder.findIndex((step) => step.rank === member.rank);
  const next = ladder[index + 1];
  return (
    <Panel title="Next rank">
      <Label>
        {next
          ? `Report a ${next.days}-day streak to become ${next.rank}.`
          : 'Top rank reached. Great work, Officer!'}
      </Label>
      <Label size={13} color={colors.muted}>
        Rank stays even if a streak breaks. Reports at HQ count toward the streak.
      </Label>
    </Panel>
  );
}

// Remembers demo progress while the app is open, so leaving and reopening
// the profile can't be used to practice again the same day.
const demoProgress = new Map<string, { level: number; xp: number; day: string | null }>();

function DemoPractice({ member }: { member: DemoRecruit }) {
  const { motion, data } = useSession();
  const theme = palette.academy;
  const saved = demoProgress.get(member.id);
  const [level, setLevel] = useState(saved?.level ?? member.level);
  const [xp, setXp] = useState(saved?.xp ?? member.xp);
  const [day, setDay] = useState<string | null>(saved?.day ?? null);
  const [celebrations, setCelebrations] = useState<Celebration[]>([]);
  const fill = useRef(new Animated.Value(saved?.xp ?? member.xp)).current;
  const practicedToday = day === new Date().toDateString();

  useEffect(() => {
    // The bar glides to its new value unless the user prefers reduced motion.
    Animated.timing(fill, {
      toValue: xp,
      duration: motion ? 450 : 0,
      useNativeDriver: false,
    }).start();
  }, [xp, motion, fill]);

    function logPractice() {
    if (practicedToday) return;
    const today = new Date().toDateString();
    let nextLevel = level;
    let nextXp = xp + PRACTICE_XP;
    const wins: Celebration[] = [];

    if (nextXp >= 100) {
      nextLevel = level + 1;
      nextXp -= 100;
      wins.push({
        title: '🎉 Level up!',
        message: `${member.name} reached level ${nextLevel}.`,
      });
    }

    setLevel(nextLevel);
    setXp(nextXp);
    setDay(today);
    demoProgress.set(member.id, { level: nextLevel, xp: nextXp, day: today });

    // Celebrate once every demo recruit has practiced today.
    const roster =
      data?.members.filter((m) => m.kind === 'academy' && m.source === 'demo') ?? [];
    if (roster.length > 0 && roster.every((m) => demoProgress.get(m.id)?.day === today)) {
      wins.push({
        title: '🏅 Full roster!',
        message: 'Every recruit practiced today. Great work, Officer!',
      });
    }

    if (wins.length > 0) setCelebrations((current) => [...current, ...wins]);
  }

  return (
    <Panel title="Practice session">
      <View style={[row, { justifyContent: 'space-between' }]}>
        <Label weight="bold" color={colors.gold}>
          Level {level}
        </Label>
        <Label size={13} color={colors.muted}>
          {xp}/100 XP
        </Label>
      </View>
      <View style={{ backgroundColor: '#102724', height: 8, borderRadius: 8, overflow: 'hidden' }}>
        <Animated.View
          style={{
            backgroundColor: theme.accent,
            height: 8,
            borderRadius: 8,
            width: fill.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }),
          }}
        />
      </View>
      <Button
        onPress={logPractice}
        disabled={practicedToday}
        style={[
          center,
          {
            marginTop: 6,
            borderRadius: 14,
            backgroundColor: practicedToday ? '#2c4d48' : theme.accent,
          },
        ]}
      >
        <Label weight="heavy" color={practicedToday ? colors.muted : colors.ink}>
          {practicedToday ? '✓ Practiced today. Come back tomorrow!' : `Log practice today (+${PRACTICE_XP} XP)`}
        </Label>
      </Button>
      <Label size={12} color={colors.muted}>
        Demo only. Progress resets when the app reloads.
      </Label>
        <CelebrationModal
        celebration={celebrations[0] ?? null}
        motion={motion}
        onClose={() => setCelebrations((current) => current.slice(1))}
      />
    </Panel>
  );
}