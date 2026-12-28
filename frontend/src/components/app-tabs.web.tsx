import { useWindowDimensions } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, column, palette, typeface } from '@/constants/precinct';
import { Icon } from './art/symbols';
import { useSession } from '@/features/session';
export default function AppTabs() {
  const { cue, appearance } = useSession();
  const { width } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenListeners={{ tabPress: () => cue('tick') }}
      backBehavior="initialRoute"
      screenOptions={({ route }) => {
        const theme =
          palette[route.name === 'jail' ? 'jail' : route.name === 'academy' ? 'academy' : 'hq'];
        // Three small screens share the same loaded session. Mount once and retain scroll state.
        return {
          lazy: false,
          animation: 'none',
          headerShown: false,
          tabBarLabelPosition: 'below-icon',
          tabBarActiveTintColor: theme.accent,
          tabBarInactiveTintColor: colors.muted,
          tabBarActiveBackgroundColor: theme.panel,
          tabBarItemStyle: {
            overflow: 'hidden',
            borderRadius: 16,
            marginHorizontal: 5,
            paddingVertical: 2,
          },
          tabBarLabelStyle: { fontFamily: typeface.bold, fontSize: appearance.minimal && width < 360 ? 12 : 13 },
          tabBarStyle: {
            height: 76 + bottom,
            paddingTop: 6,
            paddingHorizontal: Math.max(12, (width - column.maxWidth) / 2 + 12),
            paddingBottom: 6 + bottom,
            backgroundColor: appearance.minimal ? appearance.background : theme.bg,
            borderTopColor: colors.line,
            boxShadow: 'none',
          },
        };
      }}
    >
      <Tabs.Screen
        name="jail"
        options={{
          title: appearance.minimal ? 'Bad Habits' : 'Jail',
          tabBarIcon: ({ color }) => <Icon name="jail" color={String(color)} size={25} />,
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: 'HQ',
          tabBarIcon: ({ color }) => <Icon name="hq" color={String(color)} size={25} />,
        }}
      />
      <Tabs.Screen
        name="academy"
        options={{
          title: appearance.minimal ? 'Good Habits' : 'Academy',
          tabBarIcon: ({ color }) => <Icon name="academy" color={String(color)} size={25} />,
        }}
      />
    </Tabs>
  );
}
