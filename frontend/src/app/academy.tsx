import { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomTabInset } from '@/constants/theme';
import { CelebrationModal, type Celebration } from '@/features/academy/celebration-modal';
import { fakeRecruits, rankedUpThisWeek, weeklyGoal, type Recruit } from '@/features/academy/fake-recruits';
import { Palette } from '@/features/academy/palette';
import { getRank, ranks } from '@/features/academy/ranks';
import { RecruitCard } from '@/features/academy/recruit-card';

export default function AcademyScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 820;

  const [recruits, setRecruits] = useState<Recruit[]>(fakeRecruits);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showRanks, setShowRanks] = useState(false);
  const [celebrations, setCelebrations] = useState<Celebration[]>([]);

  const checkedInCount = recruits.filter((recruit) => recruit.checkedInToday).length;
  const goalPercent = Math.round((weeklyGoal.daysDone / weeklyGoal.daysTotal) * 100);

  function toggleCard(id: string) {
    setExpandedId((current) => (current === id ? null : id));
  }

      function checkIn(id: string) {
    const target = recruits.find((recruit) => recruit.id === id);
    if (!target || target.checkedInToday) {
      return;
    }

    const newStreak = target.streak + 1;
    const rankBefore = getRank(target.streak);
    const rankAfter = getRank(newStreak);

    const updated = recruits.map((recruit) =>
      recruit.id === id ? { ...recruit, streak: newStreak, checkedInToday: true } : recruit,
    );
    setRecruits(updated);

    // A single check-in can earn more than one celebration, so they are shown one after another.
    const newCelebrations: Celebration[] = [];

    if (rankAfter.name !== rankBefore.name) {
      newCelebrations.push({
        emoji: '🎉',
        title: 'Rank up!',
        message: `${target.name} is now a ${rankAfter.name}.`,
      });
    }

    if (updated.every((recruit) => recruit.checkedInToday)) {
      newCelebrations.push({
        emoji: '🏅',
        title: 'Full roster!',
        message: 'Every cadet checked in today. Great work, Officer!',
      });
    }

    if (newCelebrations.length > 0) {
      setCelebrations((current) => [...current, ...newCelebrations]);
    }
  }

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.shell}>
          <View style={styles.headerRow}>
            <Text style={styles.headerIcon}>🎓</Text>
            <View style={styles.headerText}>
              <Text style={styles.title}>Academy</Text>
              <Text style={styles.subtitle}>
                {recruits.length} {recruits.length === 1 ? 'cadet' : 'cadets'} in training
              </Text>
            </View>
            <Text style={styles.headerIcon}>🏆</Text>
          </View>

          <View style={styles.officerCard}>
            <View style={styles.officerRow}>
                            <Image
                source={require('@/assets/images/officer.png')}
                style={styles.officerImage}
                resizeMode="contain"
                accessibilityLabel="Habit Police officer"
              />
              <View style={styles.bubble}>
                <Text style={styles.bubbleText}>
                  Great work, Officer! {rankedUpThisWeek} cadets ranked up this week.
                </Text>
                <Text style={styles.bubbleSub}>
                  {checkedInCount} of {recruits.length} checked in today.
                </Text>
              </View>
            </View>
            <View style={styles.goalRow}>
              <Text style={styles.goalLabel}>Weekly goal</Text>
              <Text style={styles.goalLabel}>
                {weeklyGoal.daysDone} of {weeklyGoal.daysTotal} days
              </Text>
            </View>
            <View style={styles.goalTrack}>
              <View style={[styles.goalFill, { width: `${goalPercent}%` }]} />
            </View>
          </View>

          {recruits.length === 0 ? (
            <Text style={styles.empty}>No cadets yet. Recruit your first habit to begin.</Text>
          ) : (
            <View style={[styles.cards, isWide && styles.cardsWide]}>
              {recruits.map((recruit) => (
                <View key={recruit.id} style={[styles.cell, isWide && styles.cellWide]}>
                  <RecruitCard
                    recruit={recruit}
                    expanded={expandedId === recruit.id}
                    onToggle={() => toggleCard(recruit.id)}
                    onCheckIn={() => checkIn(recruit.id)}
                  />
                </View>
              ))}
            </View>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showRanks }}
            onPress={() => setShowRanks((current) => !current)}
            style={styles.ranksButton}>
            <Text style={styles.ranksButtonText}>
              {showRanks ? 'Hide ranks' : '🎖 View all ranks'}
            </Text>
          </Pressable>

          {showRanks ? (
            <View style={styles.ranksPanel}>
              {ranks.map((rank) => (
                <View key={rank.name} style={styles.rankRow}>
                  <Text style={styles.rankRowBadge}>{rank.badge}</Text>
                  <Text style={styles.rankRowName}>{rank.name}</Text>
                  <Text style={styles.rankRowNeed}>
                    {rank.minStreak === 0 ? 'Start here' : `${rank.minStreak}-day streak`}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* Placeholder: adding a new habit isn't connected yet. */}
          <Pressable accessibilityRole="button" style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Recruit a new habit</Text>
            <Text style={styles.primaryButtonArrow}>+</Text>
          </Pressable>

          <Text style={styles.finePrint}>Sample cadets shown while the app is being built.</Text>
        </View>
                        <CelebrationModal
          celebration={celebrations[0] ?? null}
          onClose={() => setCelebrations((current) => current.slice(1))}
        />
      </SafeAreaView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: Palette.ink,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: BottomTabInset + 24,
  },
  safeArea: {
    flex: 1,
    alignItems: 'center',
  },
  shell: {
    width: '100%',
    maxWidth: 1240,
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIcon: {
    fontSize: 32,
  },
  headerText: {
    flex: 1,
  },
  title: {
    color: Palette.cream,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  subtitle: {
    color: Palette.muted,
    fontSize: 14,
  },
  officerCard: {
    gap: 10,
    borderRadius: 14,
    backgroundColor: Palette.cream,
    padding: 14,
  },
  officerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
    officerImage: {
    width: 64,
    height: 83,
  },
  bubble: {
    flex: 1,
    gap: 4,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    padding: 12,
  },
  bubbleText: {
    color: Palette.darkText,
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 22,
  },
  bubbleSub: {
    color: Palette.darkMuted,
    fontSize: 13,
  },
  goalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  goalLabel: {
    color: Palette.darkMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  goalTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E6D9BC',
    overflow: 'hidden',
  },
  goalFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.gold,
  },
  empty: {
    color: Palette.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  cards: {
    gap: 12,
  },
  cardsWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
  },
  cell: {
    width: '100%',
  },
  cellWide: {
    width: '48.8%',
  },
  ranksButton: {
    minHeight: 44,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: Palette.cream,
    paddingHorizontal: 20,
  },
  ranksButtonText: {
    color: Palette.darkText,
    fontSize: 14,
    fontWeight: '800',
  },
  ranksPanel: {
    gap: 8,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 12,
    backgroundColor: Palette.panel,
    padding: 14,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rankRowBadge: {
    width: 56,
    color: Palette.gold,
    fontSize: 14,
    fontWeight: '800',
  },
  rankRowName: {
    flex: 1,
    color: Palette.cream,
    fontSize: 15,
    fontWeight: '700',
  },
  rankRowNeed: {
    color: Palette.muted,
    fontSize: 13,
  },
  primaryButton: {
    minHeight: 54,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    borderRadius: 8,
    backgroundColor: Palette.coral,
    paddingHorizontal: 20,
  },
  primaryButtonText: {
    color: Palette.onCoral,
    fontSize: 14,
    fontWeight: '800',
  },
  primaryButtonArrow: {
    color: Palette.onCoral,
    fontSize: 20,
    fontWeight: '700',
  },
  finePrint: {
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 18,
  },
});