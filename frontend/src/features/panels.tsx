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

import { Button, Label, ListLink, row, center } from '@/components/ui';
import { colors, column } from '@/constants/precinct';
import { useSession } from './session';
import { VisitorAccess } from './settings/visitor-access';
import { MissionCard } from './missions/mission-card';
import { MissionEditor } from './missions/mission-editor';

export function Panels() {
  const {
    panel: currentPanel,
    choosingStyle: picker,
    setChoosingStyle,
    cue,
    setPanel,
    expanded,
    setExpanded,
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
  const wide = width >= 680;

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
      : dispatch
        ? 'Dispatch'
        : panel === 'Review send'
          ? 'Review report'
          : panel === 'Context'
            ? 'Attach context'
            : panel;
  const compact = dispatch && !expanded;
  const full = editing || (dispatch && !compact) || panel === 'Context';
  return (
    <Modal transparent animationType={motion ? 'fade' : 'none'} onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          justifyContent: wide || picker ? 'center' : 'flex-end',
          paddingTop: fullscreen ? 0 : top + 12,
          paddingBottom: fullscreen ? 0 : picker ? bottom + 12 : wide ? 12 : 0,
          paddingHorizontal: picker ? 14 : 0,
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
              maxWidth: picker ? 410 : wide ? (full || panel === 'Mission' ? 590 : 440) : '100%',
              borderRadius: wide || picker ? 26 : 0,
              height:
                full && !editing
                  ? Math.min(height - top - 24, wide ? 710 : height * 0.9)
                  : undefined,
              borderTopLeftRadius: 26,
              borderTopRightRadius: 26,
              maxHeight: compact ? '85%' : '100%',
              paddingHorizontal: picker ? 12 : 18,
              paddingTop: 14,
              paddingBottom: picker ? 12 : bottom + 16,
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
                marginBottom: picker ? 6 : 12,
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
            {dispatch && (
              <Button
                style={[row, { paddingHorizontal: 10, gap: 4 }]}
                onPress={() => {
                  cue(expanded ? 'exit' : 'header');
                  setExpanded(!expanded);
                }}
              >
                <Icon name={expanded ? 'down' : 'up'} color={colors.blue} size={17} />
                <Label size={14} weight="bold" color={colors.blue}>
                  {expanded ? 'Compact' : 'Expand'}
                </Label>
              </Button>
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
                  <View style={{ display: sound ? 'none' : 'flex', gap: 10 }}>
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
                    icon={<Icon name="profile" color={colors.gold} />}
                    title="Profile"
                    onPress={() => {
                      close();
                      router.push('/profile');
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
