import { useState } from 'react';
import { Switch, TextInput, View } from 'react-native';
import { Officer } from '@/components/art/officer';
import { Icon } from '@/components/art/symbols';
import { Label, ListLink, Screen, center, row } from '@/components/ui';
import { colors, palette, typeface } from '@/constants/precinct';
import { getJailCaseStage, useJailMissionRevision } from './jail/mission-state';
import { useSession } from './session';

function NameField() {
  const { name, setName, detective } = useSession();
  const [text, setText] = useState(name || detective);
  const save = () => {
    const next = text.trim();
    setName(next);
    if (!next) setText('');
  };
  return (
    <TextInput
      accessibilityLabel="Your detective name"
      accessibilityHint="Saved on this device"
      value={text}
      onChangeText={setText}
      onBlur={save}
      onSubmitEditing={save}
      maxLength={30}
      returnKeyType="done"
      placeholder="Your detective name"
      placeholderTextColor={colors.muted}
      style={{
        color: colors.paper,
        fontFamily: typeface.heavy,
        fontSize: 26,
        textAlign: 'center',
        minHeight: 48,
        width: '100%',
        borderBottomWidth: 1,
        borderColor: colors.line,
      }}
    />
  );
}
function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View
      style={[
        center,
        { flex: 1, backgroundColor: palette.hq.panel, borderRadius: 16, paddingVertical: 14 },
      ]}
    >
      <Label size={24} weight="heavy" color={colors.gold}>
        {value}
      </Label>
      <Label size={13} color={colors.muted} style={{ textAlign: 'center' }}>
        {label}
      </Label>
    </View>
  );
}
export function Profile() {
  const { data, roster: members, name, setPanel, connected, modeLabel } = useSession();
  useJailMissionRevision();
  const stats = [
    {
      value: members.filter(
        (m) =>
          m.kind === 'jail' &&
          ['Contained', 'Closed'].includes(connected ? m.stage : getJailCaseStage(m.id, m.stage)),
      ).length,
      label: 'Suspects contained',
    },
    { value: members.filter((m) => m.kind === 'academy').length, label: 'Recruits' },
    connected
      ? { value: data?.missions.filter((m) => !m.active).length ?? 0, label: 'Missions done' }
      : { value: data?.reports.length ?? 0, label: 'Reports' },
  ];
  return (
    <Screen title="Profile" back>
      <View style={[center, { gap: 8, paddingVertical: 22 }]}>
        <Icon name="hq" size={92} color={colors.gold} />
        <Label size={12} color={colors.blue} weight="heavy" style={{ letterSpacing: 1.3 }}>
          DETECTIVE NAME
        </Label>
        <NameField key={name} />
        <Label color={colors.muted}>{modeLabel}</Label>
      </View>
      <View style={[row, { alignItems: 'stretch' }]}>
        {stats.map((stat) => (
          <Stat key={stat.label} {...stat} />
        ))}
      </View>
      {(['Missions', 'Police Report', 'Case History'] as const).map((panel) => (
        <ListLink
          key={panel}
          title={panel}
          icon={<Icon name={panel === 'Case History' ? 'jail' : 'missions'} />}
          onPress={() => setPanel(panel)}
        />
      ))}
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
          ? 'Reports are saved on the server. Drafts reset when you reload.'
          : 'Demo progress and reports reset on reload.'}{' '}
        Checklists reset on reload. Your name and settings are saved on this device. Device motion
        preferences always take priority.
      </Label>
    </Screen>
  );
}
