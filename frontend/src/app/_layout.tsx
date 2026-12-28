import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { View } from 'react-native';
import Welcome from './welcome';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
import { AuthGate } from '@/features/auth/gate';
import { useSession } from '@/features/session';
import { TimerAlarm } from '@/features/missions/timer-alarm';
import { Panels } from '@/features/panels';
import { typeface } from '@/constants/precinct';
import '@/global.css';

function Navigation() {
  const { motion, launching, plannerHome, preferencesReady, planner, shift } = useSession();
  if (!preferencesReady || (!planner.hydrated && !shift.storageError)) return null;
  return (
    <ThemeProvider value={DarkTheme}>
      <StatusBar style={plannerHome ? 'dark' : 'light'} />
      <View style={{ flex: 1 }} aria-hidden={launching} pointerEvents={launching ? 'none' : 'auto'}>
        <Stack screenOptions={{ headerShown: false, animation: motion ? 'default' : 'none' }} />
        <Panels />
        <TimerAlarm />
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
