import { useWindowDimensions } from 'react-native';
import { Tabs, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, column, palette, typeface } from '@/constants/precinct';
import { Icon } from './art/symbols';
export default function AppTabs() {
  const { width } = useWindowDimensions();
  const path = usePathname();
  const theme = palette[path === '/academy' ? 'academy' : path === '/jail' ? 'jail' : 'hq'];
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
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
        tabBarLabelStyle: { fontFamily: typeface.bold, fontSize: 13 },
        tabBarStyle: {
          height: 82 + bottom,
          paddingTop: 9,
          paddingHorizontal: Math.max(12, (width - column.maxWidth) / 2 + 12),
          paddingBottom: 9 + bottom,
          backgroundColor: theme.bg,
          borderTopColor: colors.line,
          boxShadow: 'none',
        },
      }}
    >
      <Tabs.Screen
        name="jail"
        options={{
          title: 'Jail',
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
          title: 'Academy',
          tabBarIcon: ({ color }) => <Icon name="academy" color={String(color)} size={25} />,
        }}
      />
    </Tabs>
  );
}
