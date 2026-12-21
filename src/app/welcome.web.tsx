import { Link } from 'expo-router';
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

// Keep the landing-page palette local until the full app design system is settled.
const INK = '#101F2F';
const PANEL = '#1A2D40';
const BORDER = '#32495E';
const CREAM = '#FFF3DA';
const MUTED = '#B4C0CC';
const GOLD = '#E7B45A';
const CORAL = '#E86E55';

// These are product principles, not sample activity or fabricated user data.
const principles = [
  {
    number: '01',
    title: 'Notice the pattern',
    description: 'Get curious about what happens before and after a habit.',
  },
  {
    number: '02',
    title: 'Run a small experiment',
    description: 'Try a practical change that fits your real life.',
  },
  {
    number: '03',
    title: 'Keep what works',
    description: 'Build momentum with progress that belongs to you.',
  },
];

export default function LandingScreen() {
  const { width } = useWindowDimensions();
  // Keep the content stacked on phones and only split the hero on wider screens.
  const isWide = width >= 820;

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.shell}>
          <View style={styles.nav}>
            <View style={styles.brand}>
              <Image
                source={require('@/assets/images/icon.png')}
                style={styles.brandIcon}
                accessibilityLabel="Habit Police badge"
              />
              <View>
                <Text style={styles.brandName}>HABIT POLICE</Text>
                <Text style={styles.brandNote}>YOUR PERSONAL PATTERN UNIT</Text>
              </View>
            </View>
            {/* Both entry points lead to the same Expo Router app on web and native. */}
            <Link href="/" asChild>
              <Pressable accessibilityRole="button">
                <View style={styles.navLink}>
                  <Text style={styles.navLinkText}>
                    ENTER HQ <Text style={styles.arrow}>↗</Text>
                  </Text>
                </View>
              </Pressable>
            </Link>
          </View>

          <View style={[styles.hero, isWide && styles.heroWide]}>
            <View style={[styles.heroCopy, isWide && styles.heroCopyWide]}>
              <View style={styles.eyebrow}>
                <View style={styles.statusDot} />
                <Text style={styles.eyebrowText}>YOUR NEXT CHAPTER STARTS HERE</Text>
              </View>
              <Text style={[styles.title, isWide && styles.titleWide]}>
                Meet your habits.
                {'\n'}
                <Text style={styles.titleAccent}>Change the story.</Text>
              </Text>
              <Text style={styles.intro}>
                A little order. A lot of self-understanding. Spot the patterns, try small
                experiments, and build routines that feel like yours.
              </Text>
              <View style={styles.tags}>
                <Text style={styles.tag}>CURIOUS, NOT JUDGMENTAL</Text>
                <Text style={styles.tag}>SMALL STEPS COUNT</Text>
              </View>
              <Link href="/" asChild>
                <Pressable accessibilityRole="button">
                  <View style={styles.primaryButton}>
                    <Text style={styles.primaryButtonText}>Step inside headquarters</Text>
                    <Text style={styles.primaryButtonArrow}>→</Text>
                  </View>
                </Pressable>
              </Link>
              <Text style={styles.finePrint}>No shame. No perfect streaks. Just a place to begin.</Text>
            </View>

            <View style={[styles.illustrationFrame, isWide && styles.illustrationFrameWide]}>
              <Image
                source={require('@/assets/images/precinct-entrance.png')}
                style={styles.illustration}
                resizeMode="contain"
                accessibilityLabel="A giant friendly police officer face framed by the Habit Police headquarters entrance"
              />
              <View style={styles.imageCaption}>
                <View style={styles.captionDot} />
                <Text style={styles.imageCaptionText}>HEADQUARTERS · OPEN TO ALL RECRUITS</Text>
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.approach}>
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionEyebrow}>THE CASE-FILE METHOD</Text>
              <Text style={styles.sectionTitle}>Progress, without the pressure.</Text>
            </View>
            {/* Map the short product method from data so future copy changes stay simple. */}
            <View style={[styles.cards, isWide && styles.cardsWide]}>
              {principles.map((principle) => (
                <View key={principle.number} style={styles.card}>
                  <Text style={styles.cardNumber}>{principle.number}</Text>
                  <Text style={styles.cardTitle}>{principle.title}</Text>
                  <Text style={styles.cardDescription}>{principle.description}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerBrand}>HABIT POLICE</Text>
            <Text style={styles.footerNote}>A kinder way to investigate your habits.</Text>
          </View>
        </View>
      </SafeAreaView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // A scroll container prevents the landing copy from being clipped on short devices.
  page: {
    flex: 1,
    backgroundColor: INK,
  },
  scrollContent: {
    flexGrow: 1,
  },
  safeArea: {
    flex: 1,
    alignItems: 'center',
  },
  shell: {
    width: '100%',
    maxWidth: 1240,
    paddingHorizontal: 24,
    paddingTop: 18,
  },
  // Header and hero layout.
  nav: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
  },
  brandName: {
    color: CREAM,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  brandNote: {
    color: MUTED,
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 1,
    marginTop: 3,
  },
  navLink: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  navLinkText: {
    color: CREAM,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  arrow: {
    color: GOLD,
  },
  hero: {
    gap: 24,
    paddingTop: 28,
    paddingBottom: 52,
  },
  heroWide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 36,
    paddingTop: 48,
    paddingBottom: 72,
  },
  heroCopy: {
    gap: 20,
  },
  heroCopyWide: {
    flex: 1,
    maxWidth: 520,
  },
  // Status pill and typography stay compact enough for narrow phone widths.
  eyebrow: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 100,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: CORAL,
  },
  eyebrowText: {
    color: CREAM,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    color: CREAM,
    fontSize: 48,
    fontWeight: '800',
    lineHeight: 54,
    letterSpacing: -1.7,
  },
  titleWide: {
    fontSize: 68,
    lineHeight: 74,
  },
  titleAccent: {
    color: GOLD,
  },
  intro: {
    maxWidth: 480,
    color: MUTED,
    fontSize: 16,
    lineHeight: 25,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    overflow: 'hidden',
    borderRadius: 5,
    backgroundColor: PANEL,
    color: '#D5DEE7',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.65,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  // The call-to-action is a view inside Link so the button shape renders on web and native.
  primaryButton: {
    minHeight: 54,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    borderRadius: 8,
    backgroundColor: CORAL,
    paddingHorizontal: 20,
  },
  primaryButtonText: {
    color: '#172B3F',
    fontSize: 14,
    fontWeight: '800',
  },
  primaryButtonArrow: {
    color: '#172B3F',
    fontSize: 20,
    fontWeight: '700',
  },
  finePrint: {
    color: MUTED,
    fontSize: 11,
    lineHeight: 18,
  },
  // Keep the entrance image proportional while allowing its column to flex on desktop.
  illustrationFrame: {
    width: '100%',
    alignItems: 'center',
  },
  illustrationFrameWide: {
    flex: 1,
    minWidth: 0,
  },
  illustration: {
    width: '100%',
    height: 300,
  },
  imageCaption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  captionDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: GOLD,
  },
  imageCaptionText: {
    color: MUTED,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  divider: {
    height: 1,
    backgroundColor: BORDER,
  },
  // The method is introductory copy only; there are no mock missions or progress metrics.
  approach: {
    gap: 24,
    paddingVertical: 42,
  },
  sectionHeading: {
    gap: 8,
  },
  sectionEyebrow: {
    color: CORAL,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  sectionTitle: {
    color: CREAM,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  cards: {
    gap: 12,
  },
  cardsWide: {
    flexDirection: 'row',
  },
  card: {
    flex: 1,
    minHeight: 142,
    gap: 10,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    backgroundColor: PANEL,
    padding: 18,
  },
  cardNumber: {
    color: GOLD,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  cardTitle: {
    color: CREAM,
    fontSize: 16,
    fontWeight: '700',
  },
  cardDescription: {
    color: MUTED,
    fontSize: 13,
    lineHeight: 20,
  },
  // Footer content wraps rather than overflowing on small screens.
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    paddingTop: 18,
    paddingBottom: 24,
  },
  footerBrand: {
    color: CREAM,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  footerNote: {
    color: MUTED,
    fontSize: 11,
  },
});
