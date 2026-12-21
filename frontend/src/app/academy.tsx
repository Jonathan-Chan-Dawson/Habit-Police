import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomTabInset } from '@/constants/theme';
import { fakeRecruits } from '@/features/academy/fake-recruits';
import { Palette } from '@/features/academy/palette';
import { RecruitCard } from '@/features/academy/recruit-card';

export default function AcademyScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 820;

  const recruitCount = fakeRecruits.length;
  const topLevel = Math.max(...fakeRecruits.map((recruit) => recruit.level));
  const trainedToday = fakeRecruits.filter((recruit) => recruit.lastTrained === 'today').length;

  const stats = [
    { label: 'RECRUITS', value: recruitCount },
    { label: 'TOP LEVEL', value: topLevel },
    { label: 'TRAINED TODAY', value: trainedToday },
  ];

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.shell}>
          <View style={styles.eyebrow}>
            <View style={styles.statusDot} />
            <Text style={styles.eyebrowText}>RECRUITS IN TRAINING</Text>
          </View>

          <Text style={[styles.title, isWide && styles.titleWide]}>
            Build good habits.
            {'\n'}
            <Text style={styles.titleAccent}>Earn your badge.</Text>
          </Text>
          <Text style={styles.intro}>
            Small, steady practice turns a good habit into a recruit that levels up. No pressure,
            no perfect streaks.
          </Text>

          <View style={styles.statsRow}>
            {stats.map((stat) => (
              <View key={stat.label} style={styles.statBox}>
                <Text style={styles.statValue}>{stat.value}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.divider} />

          <View style={styles.sectionHeading}>
            <Text style={styles.sectionEyebrow}>THE ROSTER</Text>
            <Text style={styles.sectionTitle}>Your recruits</Text>
          </View>

          <View style={[styles.cards, isWide && styles.cardsWide]}>
            {fakeRecruits.map((recruit) => (
              <View key={recruit.id} style={[styles.cell, isWide && styles.cellWide]}>
                <RecruitCard recruit={recruit} />
              </View>
            ))}
          </View>

          <Pressable accessibilityRole="button" style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Recruit a new habit</Text>
            <Text style={styles.primaryButtonArrow}>+</Text>
          </Pressable>

          <Text style={styles.finePrint}>Sample recruits shown while the app is being built.</Text>
        </View>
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
    paddingHorizontal: 24,
    paddingTop: 28,
    gap: 20,
  },
  eyebrow: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 100,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Palette.coral,
  },
  eyebrowText: {
    color: Palette.cream,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    color: Palette.cream,
    fontSize: 40,
    fontWeight: '800',
    lineHeight: 46,
    letterSpacing: -1.4,
  },
  titleWide: {
    fontSize: 56,
    lineHeight: 62,
  },
  titleAccent: {
    color: Palette.gold,
  },
  intro: {
    maxWidth: 480,
    color: Palette.muted,
    fontSize: 16,
    lineHeight: 25,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statBox: {
    flex: 1,
    gap: 4,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 10,
    backgroundColor: Palette.panel,
    padding: 14,
  },
  statValue: {
    color: Palette.gold,
    fontSize: 26,
    fontWeight: '800',
  },
  statLabel: {
    color: Palette.muted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.border,
  },
  sectionHeading: {
    gap: 8,
  },
  sectionEyebrow: {
    color: Palette.coral,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  sectionTitle: {
    color: Palette.cream,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  cards: {
    gap: 12,
  },
  cardsWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: '100%',
  },
  cellWide: {
    width: '48.8%',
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
    fontSize: 11,
    lineHeight: 18,
  },
});