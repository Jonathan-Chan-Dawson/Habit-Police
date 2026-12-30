import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { View, usePalette } from '@/components/themed';
import Welcome from './welcome';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
import { AuthGate } from '@/features/auth/gate';
import { useSession } from '@/features/session';
import { TimerAlarm } from '@/features/missions/timer-alarm';
import { CaseEvents } from '@/features/characters/update-card';
import { Panels } from '@/features/panels';
import { Label, row } from '@/components/ui';
import { Icon } from '@/components/art/symbols';
import { colors, typeface } from '@/constants/precinct';
import '@/global.css';

function Navigation() {
  const theme = usePalette();
  const { motion, launching, preferencesReady, planner, shift, confirmation } = useSession();
  if (!preferencesReady || (!planner.hydrated && !shift.storageError)) return null;
  return (
    <ThemeProvider value={DarkTheme}>
      <StatusBar style={theme?.light ? 'dark' : 'light'} />
      <View style={{ flex: 1 }} aria-hidden={launching} pointerEvents={launching ? 'none' : 'auto'}>
        <Stack screenOptions={{ headerShown: false, contentStyle: theme ? { backgroundColor: theme.bg } : undefined, animation: motion ? 'default' : 'none' }} />
        <Panels />
        <TimerAlarm />
        <CaseEvents />
        {!!confirmation && !shift.storageError && (
          <View pointerEvents="none" style={[row, {
            position: 'absolute', bottom: '14%', alignSelf: 'center', maxWidth: '90%',
            backgroundColor: '#D0F8EA', paddingHorizontal: 16, paddingVertical: 10,
            borderRadius: 18, gap: 8, boxShadow: '0 4px 14px #06121e66',
          }]}>
            <Icon name="check" size={18} color="#10674F" />
            <Label accessibilityLiveRegion="polite" weight="bold" size={14} color={colors.ink} style={{ flexShrink: 1 }}>
              {confirmation}
            </Label>
          </View>
        )}
      </View>
      {launching && <Welcome />}
    </ThemeProvider>
  );
}
export default function RootLayout() {
  const [ready, error] = useFonts({
    [typeface.body]: Nunito_600SemiBold,
    [typeface.bold]: Nunito_800ExtraBold,
    [typeface.heavy]: Nunito_900Black,
  });
  if (!ready && !error) return null;
  return (
    <AuthGate>
      <Navigation />
    </AuthGate>
  );
}
