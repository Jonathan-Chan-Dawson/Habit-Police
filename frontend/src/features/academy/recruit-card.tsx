import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Recruit } from '@/features/academy/fake-recruits';
import { Palette } from '@/features/academy/palette';
import { getNextRank, getRank } from '@/features/academy/ranks';

type RecruitCardProps = {
  recruit: Recruit;
  expanded: boolean;
  onToggle: () => void;
  onCheckIn: () => void;
};

export function RecruitCard({ recruit, expanded, onToggle, onCheckIn }: RecruitCardProps) {
  const rank = getRank(recruit.streak);
  const nextRank = getNextRank(recruit.streak);
  const daysToNext = nextRank ? nextRank.minStreak - recruit.streak : 0;

  let streakText = 'Not started yet';
  if (recruit.streak === 1) {
    streakText = 'Day 1';
  } else if (recruit.streak > 1) {
    streakText = `🔥 ${recruit.streak} day streak`;
  }

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${recruit.name}, ${recruit.habit}, rank ${rank.name}`}
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarEmoji}>{recruit.emoji}</Text>
        </View>

        <View style={styles.info}>
          <Text style={styles.name}>{recruit.name}</Text>
          <Text style={styles.habit}>{recruit.habit}</Text>
          <View style={styles.streakRow}>
            {recruit.isNew ? <Text style={styles.newTag}>NEW</Text> : null}
            <Text style={styles.streak}>{streakText}</Text>
          </View>
        </View>

        <View style={styles.rank}>
          <Text style={styles.rankBadge}>{rank.badge}</Text>
          <Text style={styles.rankName}>{rank.name}</Text>
        </View>
      </Pressable>

      {expanded ? (
        <View style={styles.details}>
          <Text style={styles.hint}>
            {nextRank
              ? `${daysToNext} more ${daysToNext === 1 ? 'day' : 'days'} to reach ${nextRank.name}.`
              : 'Top rank reached. Great work!'}
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={recruit.checkedInToday}
            onPress={onCheckIn}
            style={[styles.checkInButton, recruit.checkedInToday && styles.checkInDone]}>
            <Text style={styles.checkInText}>
              {recruit.checkedInToday ? '✓ Checked in today' : 'Check in for today'}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: Palette.mintBorder,
    borderRadius: 14,
    backgroundColor: Palette.mint,
    overflow: 'hidden',
  },
  header: {
    minHeight: 84,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.cream,
  },
  avatarEmoji: {
    fontSize: 28,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: Palette.darkText,
    fontSize: 17,
    fontWeight: '800',
  },
  habit: {
    color: Palette.darkText,
    fontSize: 14,
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  newTag: {
    overflow: 'hidden',
    borderRadius: 4,
    backgroundColor: Palette.coral,
    color: Palette.onCoral,
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  streak: {
    color: Palette.flame,
    fontSize: 13,
    fontWeight: '700',
  },
  rank: {
    minWidth: 76,
    alignItems: 'center',
    gap: 2,
  },
  rankBadge: {
    color: Palette.flame,
    fontSize: 16,
    fontWeight: '800',
  },
  rankName: {
    color: Palette.darkMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  details: {
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: Palette.mintBorder,
    padding: 14,
  },
  hint: {
    color: Palette.darkMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  checkInButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: Palette.gold,
  },
  checkInDone: {
    backgroundColor: Palette.mintBorder,
  },
  checkInText: {
    color: Palette.darkText,
    fontSize: 15,
    fontWeight: '800',
  },
});