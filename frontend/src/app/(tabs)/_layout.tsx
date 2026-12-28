import { Slot } from 'expo-router';
import AppTabs from '@/components/app-tabs';
import { useSession } from '@/features/session';

export default function TabsLayout() {
  const { plannerHome } = useSession();
  return plannerHome ? <Slot /> : <AppTabs />;
}
export const unstable_settings = { anchor: 'index' };
