import { SettingsShortcuts } from './quick-settings';
import { useState } from 'react';
import { router } from 'expo-router';
import { TextInput, View } from '@/components/themed';
import { Icon } from '@/components/art/symbols';
import {
  ConfirmDialog,
  Button,
  Label,
  ListLink,
  Screen,
  center,
  row,
} from '@/components/ui';
import { colors, palette, typeface } from '@/constants/precinct';
import { getJailCaseStage, useJailMissionRevision } from '../jail/mission-state';
import { useSession } from '../session';

function NameField() {
  const { name, setName, detective } = useSession();
  const [editing, edit] = useState(false);
  const [text, setText] = useState(name || detective);
  return (
    <View style={{ gap: 10, width: '100%' }}>
      {editing ? (
        <TextInput
          accessibilityLabel="Your detective name"
          accessibilityHint="Saved on this device"
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => {
            setName(text.trim());
            edit(false);
          }}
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
        />
      ) : (
        <Label size={28} weight="heavy">
          {name || detective}
        </Label>
      )}
      <View style={[row, { flexWrap: 'wrap' }]}>
        {editing ? (
          <>
            <Button
              style={[
                center,
                { paddingHorizontal: 16, backgroundColor: colors.blue, borderRadius: 12 },
              ]}
              onPress={() => {
                setName(text.trim());
                edit(false);
              }}
            >
              <Label weight="heavy" color={colors.ink}>
                Save name
              </Label>
            </Button>
            <Button
              style={{ paddingHorizontal: 12 }}
              onPress={() => {
                setText(name || detective);
                edit(false);
              }}
            >
              <Label color={colors.blue}>Cancel</Label>
            </Button>
          </>
        ) : (
          <Button
            onPress={() => {
              setText(name || detective);
              edit(true);
            }}
          >
            <Label size={14} weight="bold" color={colors.blue}>
              Edit detective name
            </Label>
          </Button>
        )}
      </View>
    </View>
  );
}
function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View
      style={[
        center,
        {
          flex: 1,
          backgroundColor: palette.hq.panel,
          borderRadius: 16,
          padding: 14,
          gap: 3,
          minHeight: 86,
        },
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
  const { data, roster: members, name, connected, modeLabel, missions } = useSession();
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
    {
      value: missions.filter((m) => !m.active && !m.cancelled && !m.local?.cancelled).length,
      label: 'Missions done',
    },
    {
      value: data?.reports.filter((r) => !r.visitor && r.counted !== false).length ?? 0,
      label: 'Reports filed',
    },
  ];
  return (
    <Screen title="Profile" back>
      <View style={{ gap: 12, padding: 18, borderRadius: 20, backgroundColor: palette.hq.panel }}>
        <View style={[row, { alignItems: 'flex-start' }]}>
          <View
            style={[
              center,
              { width: 60, height: 60, borderRadius: 16, backgroundColor: colors.ink },
            ]}
          >
            <Icon name="hq" size={38} color={colors.gold} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Label size={12} color={colors.gold} weight="heavy" style={{ letterSpacing: 1.3 }}>
              DETECTIVE FILE
            </Label>
            <Label size={13} color={colors.muted}>
              {modeLabel}
            </Label>
          </View>
        </View>
        <NameField key={name} />
        <Button
          accessibilityLabel="Settings"
          onPress={() => router.push('/settings')}
          style={[row, { gap: 10, borderTopWidth: 1, borderColor: colors.line, paddingTop: 8 }]}
        >
          <Icon name="settings" color={colors.blue} size={19} />
          <Label weight="bold" style={{ flex: 1 }}>Settings</Label>
          <Icon name="right" size={16} color={colors.muted} />
        </Button>
      </View>
      <View style={{ gap: 9 }}>
        <Label size={19} weight="heavy">
          Activity summary
        </Label>
        {[stats.slice(0, 2), stats.slice(2, 4)].map((pair, i) => (
          <View key={i} style={[row, { alignItems: 'stretch' }]}>
            {pair.map((stat) => (
              <Stat key={stat.label} {...stat} />
            ))}
          </View>
        ))}
      </View>
    </Screen>
  );
}

export function Settings() {
  const {
    connected,
    resetPreferences,
    clearDraft,
    pending,
    uncertain,
    draft,
    mood,
    references,
    intent,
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
      <View style={{ gap: 3 }}>
        <Label weight="heavy" color={colors.blue}>Daily use</Label>
        <SettingsShortcuts daily />
      </View>
      <View style={{ gap: 3 }}>
        <Label weight="heavy" color={colors.blue}>Personalization</Label>
        <SettingsShortcuts />
      </View>
      <Button
        accessibilityState={{ expanded: advanced }}
        style={[row, { justifyContent: 'space-between', paddingHorizontal: 10 }]}
        onPress={() => {
          confirm(undefined);
          setAdvanced(!advanced);
        }}
      >
        <Label weight="heavy" style={{ flexShrink: 1 }}>Privacy &amp; advanced</Label>
        <Icon name={advanced ? 'up' : 'down'} />
      </Button>
      {advanced && (
        <View style={card}>
          <Label weight="heavy" color={colors.gold}>
            {modeLabel}
          </Label>
          <Label>
            {connected
              ? 'Reports save your note, optional mood and date. Live chat sends your message, the last six exchanges, guidance style and approved context to AI. Chats clear on reload unless you save a copy on this device.'
              : visitorActive
                ? 'xKiro receives your note and mood via Vercel. Chat also shares your style, up to six exchanges and approved context. Reload clears any personal key.'
                : 'Sample replies run on this device. Nothing is sent.'}
          </Label>
          <Label color={colors.muted} size={14}>
            Your display name stays on this device. Reload clears drafts, references, checklist
            ticks
            {connected ? ' and temporary selections.' : ', demo progress and session history.'}
          </Label>
          {visitorAvailable && (
            <ListLink
              title="Demo & AI"
              icon={<Icon name="info" color={colors.blue} />}
              onPress={() => setPanel('Demo & AI')}
            />
          )}
          {reset && (
            <ConfirmDialog
              title={reset === 'draft' ? 'Discard HQ draft?' : 'Reset preferences?'}
              detail={
                reset === 'draft'
                  ? 'Your unsent note, mood and attachments will be removed.'
                  : 'Your local name and preferences will reset. Reports stay intact.'
              }
              icon={reset === 'draft' ? 'trash' : 'settings'}
              action={reset === 'draft' ? 'Discard' : 'Reset'}
              onCancel={() => confirm(undefined)}
              disabled={reset === 'draft' && (pending || !!uncertain)}
              onConfirm={() => {
                if (reset === 'draft') clearDraft();
                else {
                  resetPreferences();
                }
                confirm(undefined);
              }}
            />
          )}
          <ListLink
            title="Reset local preferences"
            icon={<Icon name="settings" />}
            onPress={() => confirm('preferences')}
          />
          {!pending &&
            !uncertain &&
            !!(draft || mood !== undefined || references.length || intent !== 'General') && (
              <ListLink
                title="Discard HQ draft"
                icon={<Icon name="close" />}
                onPress={() => confirm('draft')}
              />
            )}
        </View>
      )}
    </Screen>
  );
}
