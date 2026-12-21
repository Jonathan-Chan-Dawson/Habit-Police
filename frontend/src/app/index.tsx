import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';

export default function HeadquartersScreen() {
  const isWide = useWindowDimensions().width >= 720;

  return (
    <ThemedView style={styles.page}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <View style={styles.content}>
            <ThemedText type="smallBold" themeColor="textSecondary">
              HABIT POLICE · HEADQUARTERS
            </ThemedText>
            <ThemedText type="subtitle">Your next move starts here.</ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.intro}>
              Habits are patterns to understand, not reasons to judge yourself. Choose an area to
              explore when you&apos;re ready.
            </ThemedText>

            <ThemedView type="backgroundElement" style={styles.briefing}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                A GENTLE REMINDER
              </ThemedText>
              <ThemedText type="default">
                Small experiments count. You can start with curiosity—no streaks or perfect days
                required.
              </ThemedText>
            </ThemedView>

            <View style={[styles.areas, isWide && styles.areasWide]}>
              <Link href="/jail" asChild>
                <Pressable
                  accessibilityRole="button"
                  style={isWide ? styles.areaLinkWide : undefined}>
                  {({ pressed }) => (
                    <ThemedView
                      type="backgroundElement"
                      style={[styles.areaCard, pressed && styles.pressed]}>
                      <ThemedText type="smallBold" themeColor="textSecondary">
                        UNDERSTAND A PATTERN
                      </ThemedText>
                      <ThemedText type="subtitle">Jail</ThemedText>
                      <ThemedText themeColor="textSecondary">
                        Look at an unwanted habit with honesty and without blame.
                      </ThemedText>
                      <ThemedText type="smallBold">Explore Jail →</ThemedText>
                    </ThemedView>
                  )}
                </Pressable>
              </Link>

              <Link href="/academy" asChild>
                <Pressable
                  accessibilityRole="button"
                  style={isWide ? styles.areaLinkWide : undefined}>
                  {({ pressed }) => (
                    <ThemedView
                      type="backgroundElement"
                      style={[styles.areaCard, pressed && styles.pressed]}>
                      <ThemedText type="smallBold" themeColor="textSecondary">
                        PRACTICE A NEW ROUTINE
                      </ThemedText>
                      <ThemedText type="subtitle">Academy</ThemedText>
                      <ThemedText themeColor="textSecondary">
                        Explore positive habits through small, personal experiments.
                      </ThemedText>
                      <ThemedText type="smallBold">Explore Academy →</ThemedText>
                    </ThemedView>
                  )}
                </Pressable>
              </Link>
            </View>
          </View>
        </SafeAreaView>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
  },
  safeArea: {
    width: '100%',
    flex: 1,
    alignItems: 'center',
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  intro: {
    maxWidth: 600,
  },
  briefing: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  areas: {
    gap: Spacing.three,
  },
  areasWide: {
    flexDirection: 'row',
  },
  areaLinkWide: {
    flex: 1,
    minWidth: 0,
  },
  areaCard: {
    flex: 1,
    minHeight: 190,
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  pressed: {
    opacity: 0.75,
  },
});
