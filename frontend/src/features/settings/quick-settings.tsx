import { useState } from 'react';
import { Switch } from 'react-native';
import { View } from '@/components/themed';
import { Slider } from '@expo/ui/community/slider';
import { Image } from 'expo-image';
import { Officer } from '@/components/art/officer';
import { SeasonScene, themes } from '@/components/art/season-scene';
import { Icon } from '@/components/art/symbols';
import { Button, Label, ListLink, center, departmentArt, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { currentSeason, seasons } from '@/services/preferences';
import { useSession } from '../session';
import { BeanOptions, DailyOptions, MinimalOptions, ModePicker } from './daily-options';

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

function AppearanceControls() {
  const { appearance, preferences, prefer, motion } = useSession();
  const [seasonOpen, showSeasons] = useState(false);
  const season = currentSeason(preferences.season);
  const plain = !appearance.backgrounds || !preferences.desk;
  const [seasonColor, , title] = themes[season];
  const tint = appearance.minimal ? colors.blue : seasonColor;
  const card = { padding: 12, gap: 10, borderRadius: 16, backgroundColor: '#152339' };
  return (
    <View style={{ gap: 10 }}>
      <View style={card}>
        <ModePicker />
        {appearance.minimal && <MinimalOptions />}
      </View>
      {appearance.backgrounds && <View style={card}>
        <Label weight="heavy" color={colors.blue}>Backgrounds</Label>
        {([
          ['desk', 'HQ', themes[season][1]?.() ?? require('@/assets/images/seasons/office.webp')],
          ['jailBackground', appearance.minimal ? 'Bad habits' : 'Jail', departmentArt.jail.square],
          ['academyBackground', appearance.minimal ? 'Good habits' : 'Academy', departmentArt.academy.square],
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
      </View>}
      <View style={card}>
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
            <View style={[row, { flexWrap: 'wrap', gap: 7 }]}>
              {seasons.map((choice) => {
                const selected = preferences.season === choice;
                const accent = selected ? tint : themes[choice][0];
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
      </View>
    </View>
  );
}

function AccessibilityControls() {
  const { motion, preferences, still, setStill } = useSession();
  return (
    <View style={{ gap: 8, paddingBottom: 6 }}>
      <View style={[center, { height: 112 }]}>
        <Officer size={104} motion={motion} happy season={currentSeason(preferences.season)} />
      </View>
      <View style={[row, { minHeight: 44 }]}>
        <Label style={{ flex: 1 }}>Reduce motion</Label>
        <Switch accessibilityLabel="Reduce motion" value={still} onValueChange={setStill} />
      </View>
      <Label color={colors.muted} size={14}>
        Your device’s reduced motion setting always takes priority.
      </Label>
    </View>
  );
}

const shortcuts = [
  { title: 'Appearance', icon: 'scenery', Controls: AppearanceControls },
  { title: 'Sound & music', icon: 'sound', Controls: SoundControls },
  { title: 'Accessibility', icon: 'accessibility', Controls: AccessibilityControls },
] as const;
const dailySettings = [
  { title: 'Today & focus', icon: 'today', Controls: DailyOptions },
  { title: 'Bean & HQ', icon: 'hq', Controls: BeanOptions },
] as const;
export const quickSettings = [...dailySettings, ...shortcuts] as const;
export type QuickSetting = (typeof quickSettings)[number]['title'];

export function SettingsShortcuts({ daily = false }: { daily?: boolean }) {
  const { setPanel } = useSession();
  return (daily ? dailySettings : shortcuts).map(({ title, icon }) => (
    <ListLink key={title} title={title} icon={<Icon name={icon} color={colors.blue} />}
      onPress={() => setPanel(title)} />
  ));
}
