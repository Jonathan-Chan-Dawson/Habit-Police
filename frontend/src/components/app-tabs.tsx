import { NativeTabs } from 'expo-router/native-tabs';
import { useSession } from '@/features/session';
import { colors, palette } from '@/constants/precinct';
export default function AppTabs() {
  const { cue } = useSession();
  return (
    <NativeTabs
      screenListeners={{ tabPress: () => cue('tick') }}
      backBehavior="initialRoute"
      backgroundColor={palette.hq.bg}
      tintColor={colors.blue}
      iconColor={{ default: colors.muted, selected: colors.blue }}
      indicatorColor="#304c78"
      labelStyle={{ default: { color: colors.muted }, selected: { color: colors.blue } }}
      disableTransparentOnScrollEdge
    >
      <NativeTabs.Trigger name="jail">
        <NativeTabs.Trigger.Label>Jail</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tab-icons/jail.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>HQ</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tab-icons/headquarters.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="academy">
        <NativeTabs.Trigger.Label>Academy</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tab-icons/academy.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
