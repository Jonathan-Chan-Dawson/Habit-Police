import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { Recruit } from '@/features/academy/fake-recruits';

export function RecruitCard({ recruit }: { recruit: Recruit }) {
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        LEVEL {recruit.level}
      </ThemedText>
      <ThemedText type="default">{recruit.name}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {recruit.motto}
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.one,
  },
});