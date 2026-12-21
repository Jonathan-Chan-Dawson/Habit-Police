import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Recruit } from '@/features/academy/fake-recruits';
import { Palette } from '@/features/academy/palette';

export function RecruitCard({ recruit }: { recruit: Recruit }) {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.level}>LEVEL {recruit.level}</Text>
        <Text style={styles.focus}>{recruit.focus.toUpperCase()}</Text>
      </View>

      <Text style={styles.name}>{recruit.name}</Text>
      <Text style={styles.motto}>{recruit.motto}</Text>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${recruit.xp}%` }]} />
      </View>
      <View style={styles.bottomRow}>
        <Text style={styles.xpText}>{recruit.xp}% TO NEXT LEVEL</Text>
        <Text style={styles.lastTrained}>Last trained {recruit.lastTrained}</Text>
      </View>

      <Pressable accessibilityRole="button" style={styles.trainButton}>
        <Text style={styles.trainButtonText}>Train today</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 10,
    backgroundColor: Palette.panel,
    padding: 18,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  level: {
    color: Palette.gold,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  focus: {
    color: Palette.muted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  name: {
    color: Palette.cream,
    fontSize: 18,
    fontWeight: '700',
  },
  motto: {
    color: Palette.muted,
    fontSize: 13,
    lineHeight: 20,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.ink,
    overflow: 'hidden',
    marginTop: 4,
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.gold,
  },
  bottomRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
  },
  xpText: {
    color: Palette.muted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  lastTrained: {
    color: Palette.muted,
    fontSize: 11,
  },
  trainButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Palette.gold,
    marginTop: 4,
  },
  trainButtonText: {
    color: Palette.gold,
    fontSize: 13,
    fontWeight: '800',
  },
});