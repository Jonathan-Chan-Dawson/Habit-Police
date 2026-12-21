import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { fakeRecruits } from '@/features/academy/fake-recruits';
import { RecruitCard } from '@/features/academy/recruit-card';

export default function AcademyScreen() {
  return (
    <ThemedView style={styles.page}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            BUILD WHAT LASTS
          </ThemedText>
          <ThemedText type="subtitle">Academy</ThemedText>
          {fakeRecruits.map((recruit) => (
            <RecruitCard key={recruit.id} recruit={recruit} />
          ))}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safeArea: { flex: 1 },
  scroll: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  content: {
    padding: Spacing.four,
    gap: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.four,
  },
});