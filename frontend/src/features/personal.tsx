import { useState } from 'react';
import { router } from 'expo-router';
import { Switch, TextInput, View } from 'react-native';
import { Officer } from '@/components/art/officer';
import { Icon } from '@/components/art/symbols';
import { Button, Segments, Label, ListLink, Screen, center, row } from '@/components/ui';
import { colors, palette, typeface } from '@/constants/precinct';
import { getJailCaseStage, useJailMissionRevision } from './jail/mission-state';
import { useSession } from './session';

function NameField() {
  const { name, setName, detective } = useSession();
  const [editing, edit] = useState(false);
  const [text, setText] = useState(name || detective);
  return (
    <View style={{ gap: 10, width: '100%' }}>
      {editing ? <TextInput
      accessibilityLabel="Your detective name"
      accessibilityHint="Saved on this device"
      value={text}
      onChangeText={setText}
      onSubmitEditing={() => { setName(text.trim()); edit(false); }}
      maxLength={30}
      returnKeyType="done"
      placeholder="Your detective name"
      placeholderTextColor={colors.muted}
      style={{
        color: colors.paper,
        fontFamily: typeface.heavy,
        fontSize: 26,
        textAlign: 'left',
        minHeight: 48,
        width: '100%',
        borderBottomWidth: 1,
        borderColor: colors.line,
      }}
    /> : <Label size={28} weight="heavy">{name || detective}</Label>}
      <View style={[row, { flexWrap: 'wrap' }]}>
        {editing ? <>
          <Button style={[center, { paddingHorizontal: 16, backgroundColor: colors.blue, borderRadius: 12 }]} onPress={() => { setName(text.trim()); edit(false); }}><Label weight="heavy" color={colors.ink}>Save name</Label></Button>
          <Button style={{ paddingHorizontal: 12 }} onPress={() => { setText(name || detective); edit(false); }}><Label color={colors.blue}>Cancel</Label></Button>
        </> : <Button onPress={() => { setText(name || detective); edit(true); }}><Label size={14} weight="bold" color={colors.blue}>Edit detective name</Label></Button>}
      </View>
    </View>
  );
}
function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View
      style={[
        center,
        { flex: 1, backgroundColor: palette.hq.panel, borderRadius: 16, padding: 14, gap: 3, minHeight: 86 },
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
  const { data, roster: members, name, setPanel, connected, modeLabel, missions } = useSession();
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
    { value: missions.filter((m) => !m.active).length, label: 'Missions done' },
    { value: data?.reports.length ?? 0, label: 'Reports filed' },
  ];
  return (
    <Screen title="Profile" back>
      <View style={{ gap: 12, padding: 18, borderRadius: 20, backgroundColor: palette.hq.panel }}>
        <View style={[row, { alignItems: 'flex-start' }]}>
          <View style={[center, { width: 60, height: 60, borderRadius: 16, backgroundColor: colors.ink }]}><Icon name="hq" size={38} color={colors.gold} /></View>
          <View style={{ flex: 1, gap: 3 }}>
            <Label size={12} color={colors.gold} weight="heavy" style={{ letterSpacing: 1.3 }}>DETECTIVE FILE</Label>
            <Label size={13} color={colors.muted}>{modeLabel}</Label>
          </View>
        </View>
        <NameField key={name} />
      </View>
      <View style={{ gap: 9 }}>
        <Label size={19} weight="heavy">Activity summary</Label>
        {[stats.slice(0, 2), stats.slice(2, 4)].map((pair, i) => <View key={i} style={[row, { alignItems: 'stretch' }]}>
          {pair.map((stat) => <Stat key={stat.label} {...stat} />)}
        </View>)}
      </View>
      <Label size={19} weight="heavy">Your activity</Label>
      {(['Missions', 'Police Report', 'Case History'] as const).map((panel) => (
        <ListLink
          key={panel}
          title={panel}
          icon={<Icon name={panel === 'Case History' ? 'jail' : 'missions'} />}
          onPress={() => setPanel(panel)}
        />
      ))}
      <ListLink title="Settings" icon={<Icon name="profile" />} onPress={() => router.push('/settings')} />
    </Screen>
  );
}
export function Settings() {
  const {
    connected,
    motion,
    still,
    setStill,
    suggestions,
    setSuggestions,
    resetPreferences,
    clearDraft,
    pending,
    uncertain,
    draft,
    mood,
    references,
    intent,
    preferences,
    prefer,
    modeLabel,
    visitorActive,
    visitorAvailable,
    setPanel,
  } = useSession();
  const [reset, confirm] = useState<'preferences' | 'draft'>();
  const [advanced, setAdvanced] = useState(false);
  const card = {
    padding: 16,
    gap: 12,
    borderRadius: 20,
    backgroundColor: '#202f48',
    borderWidth: 1,
    borderColor: colors.line,
  };
  return (
    <Screen title="Settings" back>
      <View style={[row, { paddingHorizontal: 8 }]}>
        <Officer size={80} motion={motion} happy={false} />
        <View style={{ flex: 1, gap: 3 }}>
          <Label weight="heavy" size={21}>
            Officer & AI
          </Label>
          <Label color={colors.muted} size={14}>
            Personalize Bean on this device. Generated replies stay the same.
          </Label>
        </View>
      </View>
      <View style={card}>
        <Label weight="heavy">Humor</Label>
        <Segments
          items={['Off', 'Moderate', 'High'] as const}
          current={preferences.humor}
          onChange={(humor) => prefer({ humor })}
        />
        <Label weight="heavy">Bean’s guidance</Label>
        <Segments
          items={['Quick', 'Balanced', 'Guided'] as const}
          current={preferences.guidance}
          onChange={(guidance) => prefer({ guidance })}
        />
        <Label size={14} color={colors.muted}>
          {preferences.guidance === 'Quick'
            ? 'Direct ideas without report starters.'
            : preferences.guidance === 'Balanced'
              ? 'Suggestions step aside when you type.'
              : 'Try up to two optional questions with Bean.'}
        </Label>
        <View style={[row, { minHeight: 44 }]}>
          <Label style={{ flex: 1 }}>Show report suggestions</Label>
          <Switch
            accessibilityLabel="Show report suggestions"
            value={suggestions}
            onValueChange={setSuggestions}
          />
        </View>
      </View>
      <View style={card}>
        <Label weight="heavy" color={colors.blue}>
          Appearance & accessibility
        </Label>
        <View style={[row, { minHeight: 44 }]}>
          <Label style={{ flex: 1 }}>Reduce motion</Label>
          <Switch accessibilityLabel="Reduce motion" value={still} onValueChange={setStill} />
        </View>
        <Label color={colors.muted} size={14}>
          Your device’s reduced motion setting always takes priority.
        </Label>
      </View>
      <Button
        accessibilityState={{ expanded: advanced }}
        style={[row, { justifyContent: 'space-between', paddingHorizontal: 10 }]}
        onPress={() => {
          confirm(undefined);
          setAdvanced(!advanced);
        }}
      >
        <Label weight="heavy">Advanced</Label>
        <Icon name={advanced ? 'up' : 'down'} />
      </Button>
      {advanced && (
        <View style={card}>
          <Label weight="heavy" color={colors.gold}>
            {modeLabel}
          </Label>
          <Label>
            {connected
              ? 'The server receives your note, mood and time zone. Reports and case progress survive reload.'
              : visitorActive
                ? 'Your note, mood and key go through Vercel to xKiro for a reply only. No history is sent. Reload clears your key.'
                : 'Sample replies run on this device. Nothing is sent.'}
          </Label>
          <Label color={colors.muted} size={14}>
            Your name and preferences stay on this device. Reload clears drafts, references,
            checklist ticks
            {connected ? ' and temporary selections.' : ', demo progress and session history.'}
          </Label>
          {visitorAvailable && (
            <ListLink
              title="Demo & AI"
              icon={<Icon name="info" color={colors.blue} />}
              onPress={() => setPanel('Demo & AI')}
            />
          )}
          {reset ? (
            <View style={{ gap: 8 }}>
              <Label>
                {reset === 'draft'
                  ? 'Discard this draft, mood and attachments?'
                  : 'Restore defaults and clear your local detective name? Reports stay intact.'}
              </Label>
              <View style={row}>
                <Button onPress={() => confirm(undefined)} style={[center, { flex: 1 }]}>
                  <Label>Cancel</Label>
                </Button>
                <Button
                  disabled={reset === 'draft' && (pending || !!uncertain)}
                  style={[center, { flex: 1, backgroundColor: colors.gold, borderRadius: 14 }]}
                  onPress={() => {
                    if (reset === 'draft') clearDraft();
                    else resetPreferences();
                    confirm(undefined);
                  }}
                >
                  <Label color={colors.ink} weight="heavy">
                    Confirm
                  </Label>
                </Button>
              </View>
            </View>
          ) : (
            <>
              <ListLink
                title="Reset local preferences"
                icon={<Icon name="settings" />}
                onPress={() => confirm('preferences')}
              />
              {!pending &&
                !uncertain &&
                !!(draft || mood !== undefined || references.length || intent) && (
                  <ListLink
                    title="Discard HQ draft"
                    icon={<Icon name="close" />}
                    onPress={() => confirm('draft')}
                  />
                )}
            </>
          )}
        </View>
      )}
    </Screen>
  );
}
