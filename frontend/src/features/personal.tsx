import { Switch, View } from 'react-native';
import { Officer } from '@/components/art/officer';
import { Icon } from '@/components/art/symbols';
import { Label, ListLink, Screen, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { useSession } from './session';

export function Profile() {
  const { data, setPanel, connected, modeLabel } = useSession();
  return (
    <Screen title="Profile" back>
      <View style={[center, { gap: 8, paddingVertical: 22 }]}>
        <Icon name="hq" size={92} color={colors.gold} />
        <Label weight="heavy" size={26}>
          {data?.detective}
        </Label>
        <Label color={colors.muted}>{modeLabel}</Label>
      </View>
      <ListLink
        title={connected ? 'Police Report' : `Police Report (${data?.reports.length ?? 0})`}
        icon={<Icon name="missions" />}
        onPress={() => setPanel('Police Report')}
      />
      {!connected && (
        <ListLink
          title="Case History"
          icon={<Icon name="jail" />}
          onPress={() => setPanel('Case History')}
        />
      )}
    </Screen>
  );
}
export function Settings() {
  const { connected, motion, still, setStill, suggestions, setSuggestions } = useSession();
  return (
    <Screen title="Settings" back>
      <View style={[center, { paddingVertical: 18 }]}>
        <Officer size={124} motion={motion} happy={false} />
      </View>
      <Label weight="bold" color={colors.blue}>
        Preferences
      </Label>
      <View style={[row, { minHeight: 52 }]}>
        <Label style={{ flex: 1 }}>Reduce motion</Label>
        <Switch accessibilityLabel="Reduce motion" value={still} onValueChange={setStill} />
      </View>
      <View style={[row, { minHeight: 52 }]}>
        <Label style={{ flex: 1 }}>Show report suggestions</Label>
        <Switch
          accessibilityLabel="Show report suggestions"
          value={suggestions}
          onValueChange={setSuggestions}
        />
      </View>
      <Label color={colors.muted} size={14}>
        {connected
          ? 'Reports are saved on the server. Drafts and preferences stay in this session.'
          : 'Settings and reports reset when you reload the demo.'}{' '}
        Device motion preferences always take priority.
      </Label>
    </Screen>
  );
}
