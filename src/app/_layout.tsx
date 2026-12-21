import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
import { SessionProvider, useSession } from '@/features/session';
import { Panels } from '@/features/panels';
import { typeface } from '@/constants/precinct';
import '@/global.css';

function Navigation() {
  const { motion } = useSession();
  return (
    <ThemeProvider value={DarkTheme}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, animation: motion ? 'default' : 'none' }} />
      <Panels />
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
    <SessionProvider>
      <Navigation />
    </SessionProvider>
  );
}
