import { DailyOptions, MinimalOptions } from './daily-options';
import { SeasonScene, themes } from '@/components/art/season-scene';
import { currentSeason, seasons } from '@/services/preferences';
import { Slider } from '@expo/ui/community/slider';
import { Image } from 'expo-image';
import { useState } from 'react';
import { router } from 'expo-router';
import { Switch, TextInput, View } from 'react-native';
import { Officer } from '@/components/art/officer';
import { Icon } from '@/components/art/symbols';
import {
  ConfirmDialog,
  departmentArt,
  Button,
  Segments,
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
function Volume({
  label,
  value,
  change,
  color,
}: {
  label: string;
  value: number;
  change: (level: number) => void;
  color: string;
}) {
  return (
    <View>
      <View style={[row, { justifyContent: 'space-between' }]}>
        <Label weight="bold">{label}</Label>
        <Label weight="heavy" color={color}>
          {value ? value + '%' : 'Muted'}
        </Label>
      </View>
      <Slider
        accessibilityLabel={label}
        value={value}
        maximumValue={100}
        step={1}
        minimumTrackTintColor={color}
        thumbTintColor={color}
        maximumTrackTintColor={colors.line}
        style={{ width: '100%', height: 44 }}
        onValueChange={(level) => change(Math.round(level))}
      />
    </View>
  );
}

export function SoundControls() {
  const { preferences, prefer, cue, appearance } = useSession();
  const muted = appearance.minimal && !preferences.minimalAudio;
  return (
    <View style={{ gap: 10 }}>
      {appearance.minimal && (
        <View style={[row, { gap: 10 }]}>
          <View style={{ flex: 1, gap: 3 }}>
            <Label weight="bold">Audio in Minimal</Label>
            {muted && <Label size={13} color={colors.muted}>Effects, timer sounds and radio are off.</Label>}
          </View>
          <Switch accessibilityLabel="Audio in Minimal" value={!muted}
            onValueChange={minimalAudio => prefer({ minimalAudio })} />
        </View>
      )}
      {!muted && <>
      <Volume
        label="Sound effects"
        color={colors.gold}
        value={preferences.effects}
        change={(effects) => prefer({ effects })}
      />
      <Button
        disabled={!preferences.effects}
        onPress={() => cue('clue')}
        style={[center, { backgroundColor: '#131e31', borderRadius: 12 }]}
      >
        <Label weight="bold" color={preferences.effects ? colors.gold : colors.muted}>
          Preview effect
        </Label>
      </Button>
      <View style={[row, { gap: 10 }]}>
        <View style={{ flex: 1, gap: 3 }}>
          <Label weight="bold">Mission timer alarm</Label>
          <Label size={13} color={colors.muted}>
            {preferences.effects
              ? 'Repeats until you stop it. Keep the app open to hear it.'
              : 'Sound effects are muted. The timer alert will be silent.'}
          </Label>
        </View>
        <Switch accessibilityLabel="Mission timer alarm" value={preferences.timerAlarm}
          onValueChange={(timerAlarm) => prefer({ timerAlarm })} />
      </View>
      <Volume
        label="Music volume"
        color={colors.blue}
        value={preferences.musicVolume}
        change={(musicVolume) => prefer({ musicVolume })}
      />
      <View style={[row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
        <Label weight="bold">HQ radio</Label>
        <Label size={13} color={colors.muted}>
          {preferences.radio === 'Off'
            ? 'Choose a station to play music'
            : preferences.radio === 'Mix'
              ? 'Mix · 4 tracks · Starts by time of day'
              : preferences.radio}
        </Label>
      </View>
      <View style={[row, { flexWrap: 'wrap', gap: 6 }]}>
        {(
          ['Mix', 'Stakeout', 'Lamplight', 'Footprints', 'Blue Hour', 'Pursuit', 'Off'] as const
        ).map((radio) => {
          const selected = preferences.radio === radio;
          return (
            <Button
              key={radio}
              silent
              accessibilityState={{ selected }}
              onPress={() => prefer({ radio })}
              style={[
                center,
                {
                  flexBasis: '30%',
                  flexGrow: 1,
                  borderRadius: 12,
                  backgroundColor: selected ? colors.blue : '#131e31',
                },
              ]}
            >
              <Label weight="bold" size={14} color={selected ? colors.ink : colors.paper}>
                {radio}
              </Label>
            </Button>
          );
        })}
      </View>
      </>}
    </View>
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
  const [seasonOpen, showSeasons] = useState(false);
  const season = currentSeason(preferences.season);
  const plain = !preferences.desk;
  const [tint, , title] = themes[season];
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
        <Officer size={80} motion={motion} happy={false} season={season} />
        <View style={{ flex: 1, gap: 3 }}>
          <Label weight="heavy" size={21}>
            Make HQ yours
          </Label>
          <Label color={colors.muted} size={14}>
            Choose your backgrounds, sounds and how Bean talks to you.
          </Label>
        </View>
      </View>
      <View style={card}>
        <Label weight="heavy" color={colors.blue}>Backgrounds</Label>
        {([
          ['desk', 'HQ', themes[season][1]?.() ?? require('@/assets/images/seasons/office.webp')],
          ['jailBackground', 'Jail', departmentArt.jail.square],
          ['academyBackground', 'Academy', departmentArt.academy.square],
        ] as const).map(([key, label, image]) => (
          <View key={key} style={[row, { gap: 12 }]}>
            <Image source={image} contentFit="cover" style={{ width: 64, height: 46, borderRadius: 10 }} />
            <Label weight="bold" style={{ flex: 1 }}>{label}</Label>
            <Switch
              accessibilityLabel={label + ' background'}
              value={preferences[key]}
              onValueChange={(value) => prefer({ [key]: value })}
            />
          </View>
        ))}
      </View>
      <View style={card}>
        <Label weight="heavy" color={colors.blue}>Bean & visitors · Humor</Label>
        <Segments
          items={['Off', 'Balanced', 'High'] as const}
          current={preferences.humor === 'Moderate' ? 'Balanced' : preferences.humor}
          onChange={(humor) => prefer({ humor: humor === 'Balanced' ? 'Moderate' : humor })}
        />
        <Label size={14} color={colors.muted}>
          {preferences.humor === 'Off'
            ? 'Direct · “What would you like to work on?”'
            : preferences.humor === 'High'
              ? 'Extra banter · “One tiny win? I’ll wake the brass band.”'
              : 'A little playful · “What’s our first case today?”'}
        </Label>
        <Label weight="heavy">Bean’s guidance</Label>
        <Segments
          items={['Quick', 'Balanced', 'Guided'] as const}
          current={preferences.guidance}
          onChange={(guidance) => prefer({ guidance })}
        />
        <Label size={14} color={colors.muted}>
          {preferences.guidance === 'Quick'
            ? 'One direct answer. Ask to dig deeper.'
            : preferences.guidance === 'Balanced'
              ? 'A short answer, with a question when it helps.'
              : 'Explore clues together with up to two follow-ups.'}
        </Label>
        <View style={[row, { minHeight: 44 }]}>
          <Label style={{ flex: 1 }}>Show starters and related records</Label>
          <Switch
            accessibilityLabel="Show starters and related records"
            value={suggestions}
            onValueChange={setSuggestions}
          />
        </View>
      </View>
      <View style={card}>
        <MinimalOptions />
        <DailyOptions />
        <View style={row}>
          <Label style={{ flex: 1 }}>HQ visitors</Label>
          <Switch
            accessibilityLabel="HQ visitors"
            value={preferences.visitors}
            onValueChange={(visitors) => prefer({ visitors })}
          />
        </View>
      </View>
      <View style={card}>
        <Label weight="heavy" color={colors.blue}>
          Sound & music
        </Label>
        <SoundControls />
      </View>
      <View style={card}>
        <Label weight="heavy" color={colors.blue}>
          Appearance & accessibility
        </Label>
        <Button
          accessibilityLabel="Seasonal touches"
          accessibilityHint="Choose a holiday theme for HQ"
          accessibilityState={{ expanded: seasonOpen }}
          style={[row, { gap: 10, padding: 10, borderRadius: 16, backgroundColor: '#142135' }]}
          onPress={() => showSeasons(!seasonOpen)}
        >
          <Officer size={50} season={season} motion={false} happy />
          <View style={{ flex: 1, gap: 2 }}>
            <Label weight="heavy">Seasonal touches</Label>
            <Label size={14} weight="bold" color={tint}>
              {preferences.season === 'Automatic' ? 'Automatic · ' : ''}
              {season === 'Off' ? 'Classic HQ' : season}
            </Label>
          </View>
          <Icon name={seasonOpen ? 'up' : 'down'} size={18} color={colors.blue} />
        </Button>
        {seasonOpen && (
          <>
            <View style={[center, { height: 144 }]}>
              {!plain && <SeasonScene season={season} motion={motion} height={144} />}
              <Officer size={114} season={season} motion={motion} happy />
            </View>
            <Label weight="heavy" color={tint} style={{ textAlign: 'center' }}>
              {plain ? 'Uniform only · HQ background off' : title}
            </Label>
              <View style={[row, { minHeight: 44 }]}>
                <Label style={{ flex: 1 }}>Show scenery</Label>
                <Switch
                  accessibilityLabel="Show scenery"
                  value={preferences.desk}
                  onValueChange={(desk) => prefer({ desk })}
                />
              </View>
            <View style={[row, { flexWrap: 'wrap', gap: 7 }]}>
              {seasons.map((choice) => {
                const selected = preferences.season === choice;
                const accent = themes[choice][0];
                return (
                  <Button
                    key={choice}
                    accessibilityLabel={choice === 'Off' ? 'Classic HQ' : choice}
                    accessibilityState={{ selected }}
                    style={[row, {
                      flexBasis: '46%', flexGrow: 1, gap: 7, paddingHorizontal: 10,
                      paddingVertical: 7, borderRadius: 13, borderWidth: 1,
                      backgroundColor: selected ? accent + '22' : '#152339',
                      borderColor: selected ? accent : '#334962',
                    }]}
                    onPress={() => prefer({ season: choice })}
                  >
                    {selected ? <Icon name="check" size={16} color={accent} /> : (
                      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: accent }} />
                    )}
                    <Label style={{ flexShrink: 1 }} size={14} weight="bold" color={selected ? accent : colors.paper}>
                      {choice === 'Off' ? 'Classic HQ' : choice}
                    </Label>
                  </Button>
                );
              })}
            </View>
            <Label size={13} color={colors.muted}>
              Automatic follows local dates for Christmas, New Year, Valentine’s Day and Halloween.
              Pick any theme year-round.
            </Label>
          </>
        )}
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
