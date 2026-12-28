import { useEffect, useState } from 'react';
import { SoundControls } from './settings/personal';
import { DepartmentPreview } from './hq/headquarters';
import { ContextPicker, ComposerPanel } from './hq/composer';
import { Dispatch, DispatchTabs } from './dispatch/dispatch';
import { router } from 'expo-router';
import {
  useWindowDimensions,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/art/symbols';
import { SeasonScene } from '@/components/art/season-scene';

import { Button, Label, ListLink, row, center } from '@/components/ui';
import { colors, column } from '@/constants/precinct';
import { useSession } from './session';
import { useOpenChat } from './chat/chat-screen';
import { AccountMenu } from './auth/menu-entry';
import { VisitorAccess } from './settings/visitor-access';
import { MissionCard } from './missions/mission-card';
import { MissionEditor } from './missions/mission-editor';

export function Panels() {
  const openChat = useOpenChat();
  const {
    panel: currentPanel,
    changeView,
    planner,
    detective,
    modeLabel,
    preferences,
    preferencesReady,
    prefer,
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
  const panel = picker ? 'Chat style' : currentPanel;
  const [immersive, focus] = useState(false);
  const [sound, showSound] = useState(false);
  const mission = panel === 'Mission';
  // Keep the detective’s preferred view when reopening a running mission.
  const fullscreen = mission && immersive;
  const editing = panel === 'Mission editor';
  function close() {
    cue('exit');
    if (mission && sound) return showSound(false);
    if (picker) return setChoosingStyle(false);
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
              : panel;
  const full = dispatch || panel === 'Context';
  // Keep the mission flow anchored as people switch between the list, editor and timer.
  const sheet = width < 600 && !fullscreen && (dispatch || mission || editing);
  return (
    <Modal transparent animationType={motion ? 'fade' : 'none'} onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          justifyContent: sheet ? 'flex-end' : 'center',
          paddingTop: fullscreen ? 0 : top + 12,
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
              height: full
                ? sheet
                  ? Math.min(height * 0.9, height - top - 12)
                  : Math.min(730, height * 0.9, height - top - bottom - 24)
                : undefined,
              maxHeight: '100%',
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
              <Icon
                name={
                  panel === 'Dev tools'
                    ? 'calendar'
                    : dispatch || editing || panel === 'Mission'
                      ? 'missions'
                      : panel === 'Context'
                        ? 'clip'
                        : panel === 'Jail'
                          ? 'jail'
                          : panel === 'Academy'
                            ? 'academy'
                            : menu
                              ? 'hq'
                              : panel === 'Demo & AI'
                                ? 'info'
                                : 'ask'
                }
                color={colors.blue}
              />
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
                  ? 'Return to mission'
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
                          Back to mission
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
                    <Button style={[row, center]} onPress={() => setPanel('Missions')}>
                      <Icon name="missions" color={colors.blue} size={18} />
                      <Label color={colors.blue} weight="bold">
                        All missions
                      </Label>
                    </Button>
                  </View>
                </View>
              ) : panel === 'Jail' || panel === 'Academy' ? (
                <DepartmentPreview kind={panel === 'Jail' ? 'jail' : 'academy'} />
              ) : composer ? (
                <ComposerPanel />
              ) : DevTools && panel === 'Dev tools' ? (
                <DevTools />
              ) : menu ? (
                <>
                  <Button
                    accessibilityLabel="Profile"
                    onPress={() => {
                      close();
                      router.push('/profile');
                    }}
                    style={[row, { backgroundColor: '#ffedce', padding: 14, borderRadius: 16, gap: 12, marginBottom: 8 }]}
                  >
                    <View style={[center, { backgroundColor: colors.ink, width: 54, height: 54, borderRadius: 27 }]}>
                      <Icon name="hq" size={34} color={colors.gold} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Label color="#804516" size={12} weight="heavy">{width < 370 ? 'Profile' : 'Profile · ' + modeLabel}</Label>
                      <Label color={colors.ink} size={19} weight="heavy">{detective}</Label>
                    </View>
                    <Icon name="right" size={18} color={colors.ink} />
                  </Button>
                  <Label size={14} color={colors.muted} weight="bold">Appearance</Label>
                  <View style={[row, { gap: 4, backgroundColor: colors.ink, borderRadius: 15, padding: 4 }]}>
                    {(['Detective', 'Minimal'] as const).map((mode) => {
                      const selected = mode === 'Minimal' ? preferences.viewMode !== 'Detective' : preferences.viewMode === mode;
                      return (
                        <Button key={mode} accessibilityState={{ selected }}
                          onPress={() => changeView(mode)}
                          style={[center, { flex: 1, borderRadius: 12, backgroundColor: selected ? colors.gold : 'transparent' }]}>
                          <Label size={14} weight="heavy" color={selected ? colors.ink : colors.paper}>{mode}</Label>
                        </Button>
                      );
                    })}
                  </View>
                  <Label size={13} color={colors.muted} style={{ marginBottom: 10 }}>
                    Minimal puts habit names first. Customize it in Settings.
                  </Label>
                  {planner.preferenceError && (
                    <Label color="#ffab92">Couldn’t save the mode on this device.</Label>
                  )}
                  {DevTools && (
                    <ListLink
                      icon={<Icon name="calendar" color={colors.gold} />}
                      title="Dev tools"
                      onPress={() => setPanel('Dev tools')}
                    />
                  )}
                  {visitorAvailable && (
                    <ListLink
                      icon={<Icon name="info" color={colors.blue} />}
                      title="Demo & AI"
                      onPress={() => setPanel('Demo & AI')}
                    />
                  )}
                  <ListLink
                    icon={<Icon name="ask" color={colors.blue} />}
                    title="Chat with Bean"
                    onPress={() => {
                      cue('exit');
                      openChat();
                    }}
                  />
                  <ListLink
                    icon={<Icon name="missions" color={colors.blue} />}
                    title="Dispatch"
                    onPress={() => setPanel('Missions')}
                  />
                  <ListLink
                    icon={<Icon name="settings" />}
                    title="Settings"
                    onPress={() => {
                      close();
                      router.push('/settings');
                    }}
                  />
                  <AccountMenu />
                  {preferencesReady && !preferences.backgroundHintDismissed && (
                    <View style={[row, { overflow: 'hidden', borderRadius: 16, marginTop: 8, backgroundColor: '#101c30' }]}>
                      <SeasonScene season="Off" height={88} motion={false} />
                      <View style={{ position: 'absolute', inset: 0, backgroundColor: '#08152999' }} />
                      <Button
                        accessibilityLabel="Try the new backgrounds"
                        style={{ flex: 1, padding: 12, gap: 3 }}
                        onPress={() => {
                          prefer({ backgroundHintDismissed: true });
                          close();
                          router.push('/settings');
                        }}
                      >
                        <Label color={colors.gold} size={12} weight="heavy">HQ · JAIL · ACADEMY</Label>
                        <Label weight="heavy">Try the new backgrounds ›</Label>
                      </Button>
                      <Button
                        accessibilityLabel="Dismiss background tip"
                        style={[center, { width: 44 }]}
                        onPress={() => prefer({ backgroundHintDismissed: true })}
                      >
                        <Icon name="close" size={18} />
                      </Button>
                    </View>
                  )}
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
