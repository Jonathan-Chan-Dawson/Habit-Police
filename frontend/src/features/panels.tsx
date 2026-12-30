import { useEffect, useState } from 'react';
import { quickSettings, SettingsShortcuts, SoundControls } from './settings/quick-settings';
import { ModePicker, ThemePicker } from './settings/daily-options';
import { ContextPicker, ComposerPanel } from './hq/composer';
import { Dispatch, DispatchTabs } from './dispatch/dispatch';
import { router, usePathname } from 'expo-router';
import { useWindowDimensions, KeyboardAvoidingView, Platform, Modal } from 'react-native';
import { Pressable, ScrollView, View } from '@/components/themed';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/art/symbols';

import { Button, Label, ListLink, row, center } from '@/components/ui';
import { colors, column } from '@/constants/precinct';
import { useSession } from './session';
import { AccountMenu } from './auth/menu-entry';
import { VisitorAccess } from './settings/visitor-access';
import { changeFocus, readFocus } from './agenda/focus';
import { MissionCard } from './missions/mission-card';
import { MissionEditor } from './missions/mission-editor';

export function Panels() {
  const {
    panel: currentPanel,
    planner,
    confirmChange,
    detective,
    modeLabel,
    appearance,
    choosingStyle: picker,
    setChoosingStyle,
    cue,
    setPanel,
    picking,
    setPicking,
    editor,
    setEditor,
    setDiscard,
    motion,
    visitorAvailable,
    playtest,
    setTestDays,
    selected,
  } = useSession();
  // Keep the local-only component out of release bundles.
  const tools =
    __DEV__ && process.env.EXPO_PUBLIC_PLAYTEST === '1' && playtest
      ? // eslint-disable-next-line @typescript-eslint/no-require-imports
        (require('./settings/dev-tools') as typeof import('./settings/dev-tools'))
      : null;
  const DevTools = tools?.DevTools;
  // Restore the server's test day even when the first screen after reload is Academy.
  useEffect(() => tools?.syncClock({ offset: 0 }, setTestDays), [tools, setTestDays]);
  const { bottom, top } = useSafeAreaInsets();
  const path = usePathname();
  const panel = picker ? 'Chat style' : currentPanel;
  const [immersive, focus] = useState(false);
  const [sound, showSound] = useState(false);
  const mission = panel === 'Mission';
  const timer = mission && planner.focus && selected?.id === 'focus:' + planner.focus.id ? planner.focus : undefined;
  const quick = quickSettings.find(item => item.title === panel);
  const fromMenu = !!quick && path !== '/settings';
  // Keep the detective’s preferred view when reopening a running mission.
  const fullscreen = mission && immersive;
  const editing = panel === 'Mission editor';
  function close() {
    cue('exit');
    if (mission && sound) return showSound(false);
    if (picker) return setChoosingStyle(false);
    if (timer && readFocus(timer).status === 'running') {
      const paused = changeFocus(timer, 'pause');
      planner.setFocus(current => current === timer ? paused : current);
      confirmChange(timer.title + ' · Timer paused');
    }
    if (!editing) return setPanel(undefined);
    if (picking) return setPicking(false);
    if (
      editor &&
      !editor.id &&
      !editor.objective.trim() &&
      !editor.people.length &&
      !editor.steps.length &&
      !editor.name &&
      !editor.resource &&
      !editor.when &&
      !editor.minutes &&
      editor.effort === 'Standard' &&
      editor.purpose === 'Personal'
    ) {
      setEditor(undefined);
      setPanel('Missions');
      return;
    }
    setDiscard(true);
  }
  const { width, height } = useWindowDimensions();
  const gutter = width < 370 ? 6 : 12;

  if (
    !panel ||
    panel === 'Discovery' ||
    panel === 'Officer Hotline' ||
    panel === 'Conversation' ||
    panel === 'Bean chat' ||
    panel === 'Reaction'
  )
    return null;
  const composer = picker || panel === 'Review send';
  const menu = panel === 'Menu';
  const dispatch = panel === 'Missions' || panel === 'Case History' || panel === 'Police Report';
  const title =
    mission && sound
      ? 'Sound & music'
      : editing && picking
        ? 'Choose your team'
        : dispatch
          ? 'Dispatch'
          : panel === 'Review send'
            ? 'Review report'
            : panel === 'Context'
              ? 'Attach context'
              : timer ? 'Focus timer' : panel;
  const full = dispatch || panel === 'Context';
  // Keep the mission flow anchored as people switch between the list, editor and timer.
  const sheet = width < 600 && !fullscreen && (dispatch || mission || editing);
  return (
    // Switching appearance changes motion. Never restart an open menu's entrance.
    <Modal transparent animationType={!menu && !quick && motion ? 'fade' : 'none'}
      onRequestClose={fromMenu ? () => setPanel('Menu') : close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          justifyContent: sheet ? 'flex-end' : menu ? 'flex-start' : 'center',
          paddingTop: fullscreen ? 0 : top + 12 + (menu ? Math.max(0, (height - top - bottom - 730) / 2) : 0),
          paddingBottom: fullscreen || sheet ? 0 : bottom + 12,
          paddingHorizontal: fullscreen || sheet ? 0 : gutter,
          backgroundColor: '#060d1bc9',
        }}
      >
        <Pressable
          accessible={false}
          focusable={false}
          accessibilityLabel="Dismiss"
          onPress={close}
          style={{ position: 'absolute', inset: 0 }}
        />
        <View
          style={[
            column,
            {
              backgroundColor: '#1d2c44',
              borderWidth: 1,
              borderColor: '#344962',
              maxWidth: sheet ? '100%' : picker ? 410 : full || mission || editing ? 590 : 440,
              borderRadius: 24,
              ...(sheet && {
                borderBottomLeftRadius: 0,
                borderBottomRightRadius: 0,
                borderBottomWidth: 0,
              }),
              maxHeight: full
                ? sheet
                  ? Math.min(height * 0.9, height - top - 12)
                  : Math.min(730, height * 0.9, height - top - bottom - 24)
                : '100%',
              paddingHorizontal: width < 370 ? 10 : width < 480 ? 14 : 18,
              paddingTop: 10,
              paddingBottom: fullscreen || sheet ? bottom + 14 : 14,
              ...(fullscreen
                ? {
                    height: '100%',
                    maxWidth: '100%',
                    paddingTop: top + 12,
                    borderRadius: 0,
                    borderTopLeftRadius: 0,
                    borderTopRightRadius: 0,
                    backgroundColor: '#152338',
                  }
                : {}),
            },
          ]}
        >
          <View
            style={[
              row,
              {
                justifyContent: 'space-between',
                marginBottom: picker || dispatch ? 6 : 12,
                paddingLeft: picker ? 8 : 0,
              },
            ]}
          >
            <View style={[row, { flex: 1 }]}>
              {fromMenu ? (
                <Button accessibilityLabel="Back to menu" onPress={() => setPanel('Menu')} style={[center, { width: 44 }]}>
                  <Icon name="back" color={colors.blue} />
                </Button>
              ) : (
                <Icon name={quick?.icon ?? (
                  mission && sound ? 'sound'
                    : timer ? 'clock'
                    : panel === 'Dev tools' ? 'calendar'
                    : dispatch || editing || mission ? 'missions'
                    : panel === 'Context' ? 'clip'
                    : menu ? 'hq'
                    : panel === 'Demo & AI' ? 'info' : 'ask'
                )} color={colors.blue} />
              )}
              <Label weight="heavy" size={21} style={{ flex: 1 }}>
                {title}
              </Label>
            </View>

            {mission && !sound && (
              <>
                <Button
                  accessibilityLabel="Mission sound settings"
                  onPress={() => showSound(true)}
                  style={[center, { width: 44 }]}
                >
                  <Icon name="sound" color={colors.blue} size={21} />
                </Button>
                <Button
                  accessibilityLabel={fullscreen ? 'Exit full screen' : 'Full screen'}
                  onPress={() => focus(!immersive)}
                  style={[center, { width: 44 }]}
                >
                  <Icon name={fullscreen ? 'shrink' : 'enlarge'} color={colors.blue} size={20} />
                </Button>
              </>
            )}
            <Button
              style={[center, { width: 44, backgroundColor: '#ff73851c', borderRadius: 22 }]}
              onPress={close}
              accessibilityLabel="Close"
              accessibilityHint={
                sound
                  ? timer ? 'Return to focus timer' : 'Return to mission'
                  : timer ? 'Close and pause a running focus timer'
                  : panel === 'Mission'
                    ? 'Close the workspace without stopping the mission'
                    : undefined
              }
            >
              <Icon name="close" color="#ff9aa9" />
            </Button>
          </View>
          {dispatch && (
            <View style={{ marginBottom: 12 }}>
              <DispatchTabs />
            </View>
          )}
          {panel === 'Context' || (editing && picking) ? (
            <ContextPicker />
          ) : editing ? (
            <MissionEditor />
          ) : (
            <ScrollView
              key={panel}
              showsVerticalScrollIndicator={!dispatch}
              keyboardShouldPersistTaps="handled"
            >
              {panel === 'Mission' ? (
                <View style={{ gap: 10, width: '100%', maxWidth: 550, alignSelf: 'center' }}>
                  {sound && (
                    <>
                      <SoundControls />
                      <Button
                        style={[center, { backgroundColor: '#2b4161', borderRadius: 15 }]}
                        onPress={() => showSound(false)}
                      >
                        <Label color={colors.blue} weight="heavy">
                          {timer ? 'Back to timer' : 'Back to mission'}
                        </Label>
                      </Button>
                    </>
                  )}
                  <View style={{ display: sound ? 'none' : 'flex', gap: 6 }}>
                    {selected ? (
                      <MissionCard
                        key={selected.id}
                        mission={selected}
                        workspace
                        fullscreen={fullscreen}
                      />
                    ) : (
                      <Label>Mission unavailable</Label>
                    )}
                    {!selected?.id.startsWith('focus:') && <Button style={[row, center]} onPress={() => setPanel('Missions')}>
                      <Icon name="missions" color={colors.blue} size={18} />
                      <Label color={colors.blue} weight="bold">
                        All missions
                      </Label>
                    </Button>}
                  </View>
                </View>
              ) : composer ? (
                <ComposerPanel />
              ) : DevTools && panel === 'Dev tools' ? (
                <DevTools />
              ) : quick ? (
                <quick.Controls />
              ) : menu ? (
                <>
                  <Button
                    accessibilityLabel="Profile"
                    onPress={() => {
                      close();
                      router.push('/profile');
                    }}
                    style={[row, { backgroundColor: appearance.minimal ? colors.ink : '#ffedce', padding: 10, borderRadius: 16, gap: 12, marginBottom: 8 }]}
                  >
                    <View style={[center, { backgroundColor: colors.ink, width: 44, height: 44, borderRadius: 22 }]}>
                      <Icon name="hq" size={29} color={appearance.minimal ? colors.blue : colors.gold} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Label color={appearance.minimal ? colors.muted : '#804516'} size={12} weight="heavy">{width < 370 ? 'Profile' : 'Profile · ' + modeLabel}</Label>
                      <Label color={appearance.minimal ? colors.paper : colors.ink} size={18} weight="heavy">{detective}</Label>
                    </View>
                    <Icon name="right" size={18} color={appearance.minimal ? colors.muted : colors.ink} />
                  </Button>
                  <ModePicker />
                  <View style={{ height: 6 }} />
                  <ThemePicker />
                  {planner.preferenceError && (
                    <Label color="#ffab92">Couldn’t save settings on this device.</Label>
                  )}
                  <SettingsShortcuts />
                  <ListLink title="All settings" icon={<Icon name="settings" color={colors.blue} />}
                    onPress={() => {
                      close();
                      router.push('/settings');
                    }}
                  />
                  {visitorAvailable && (
                    <ListLink icon={<Icon name="info" color={colors.blue} />} title="Demo & AI"
                      onPress={() => setPanel('Demo & AI')} />
                  )}
                  {DevTools && (
                    <ListLink icon={<Icon name="calendar" color={colors.gold} />} title="Dev tools"
                      onPress={() => setPanel('Dev tools')} />
                  )}
                  <AccountMenu />
                </>
              ) : panel === 'Demo & AI' ? (
                <VisitorAccess />
              ) : (
                <Dispatch />
              )}
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
