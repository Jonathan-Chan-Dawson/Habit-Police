import { router } from 'expo-router';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/art/symbols';
import { Officer } from '@/components/art/officer';
import { Button, Label, ListLink, Segments, row, center } from '@/components/ui';
import { colors, column, palette } from '@/constants/precinct';
import { sections, useSession } from './session';

function Dispatch() {
  const { panel, setPanel, data, active } = useSession();
  if (!panel || panel === 'Menu' || panel === 'Reaction' || !data) return null;
  const cases = data.members.filter((m) => m.kind === 'jail');
  return (
    <View style={{ gap: 16 }}>
      <Segments items={sections} current={panel} onChange={setPanel} />
      {panel === 'Missions' &&
        (active.length ? (
          active.map((m) => <Label key={m.id}>{m.title}</Label>)
        ) : (
          <View style={[center, { gap: 8, paddingVertical: 30 }]}>
            <Icon name="missions" size={54} color={colors.blue} />
            <Label size={20} weight="heavy">
              No active missions
            </Label>
            <Label color={colors.muted}>Your assignments will appear here.</Label>
          </View>
        ))}
      {panel === 'Police Report' &&
        (data.reports.length ? (
          data.reports.map((r) => (
            <View key={r.id} style={{ gap: 4 }}>
              <Label color={colors.blue} size={13}>
                {new Date(r.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Label>
              <Label>{r.text}</Label>
            </View>
          ))
        ) : (
          <Label>No reports yet. Send one from HQ.</Label>
        ))}
      {panel === 'Case History' && (
        <>
          <Label color={colors.muted} size={14}>
            Demo case log · Newest first
          </Label>
          {data.history.map((event) => {
            const m = cases.find((item) => item.id === event.suspectId);
            if (!m) return null;
            return (
              <ListLink
                key={event.id}
                title={m.name + ' · ' + event.summary}
                icon={<Icon name="jail" color={colors.gold} />}
                onPress={() => {
                  setPanel(undefined);
                  router.push({ pathname: '/character', params: { id: m.id } });
                }}
              />
            );
          })}
          {!data.history.length && <Label>No cases yet.</Label>}
        </>
      )}
    </View>
  );
}
export function Panels() {
  const { panel, setPanel, motion } = useSession();
  const { bottom, top } = useSafeAreaInsets();
  const close = () => setPanel(undefined);
  if (!panel) return null;
  const menu = panel === 'Menu',
    reaction = panel === 'Reaction';
  return (
    <Modal transparent animationType={motion ? 'fade' : 'none'} onRequestClose={close}>
      <View
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          paddingTop: top + 20,
          backgroundColor: '#070d19ae',
        }}
      >
        <Pressable
          accessibilityLabel="Dismiss"
          onPress={close}
          style={{ position: 'absolute', inset: 0 }}
        />
        <View
          style={[
            column,
            {
              backgroundColor: '#1d2c44',
              borderTopLeftRadius: 26,
              borderTopRightRadius: 26,
              maxHeight: '100%',
              padding: 20,
              paddingBottom: bottom + 22,
            },
          ]}
        >
          <View style={[row, { justifyContent: 'space-between', marginBottom: 12 }]}>
            <Label weight="heavy" size={21}>
              {menu ? 'Menu' : reaction ? 'Officer Bean' : 'Dispatch'}
            </Label>
            <Button style={[center, { width: 44 }]} onPress={close} accessibilityLabel="Close">
              <Icon name="close" />
            </Button>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            {menu ? (
              <>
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
            ) : reaction ? (
              <View style={{ gap: 16 }}>
                <View style={row}>
                  <Officer motion={motion} happy size={96} />
                  <View style={{ flex: 1, gap: 6 }}>
                    <Label weight="heavy" size={20}>
                      Got it, Detective!
                    </Label>
                    <Label color={colors.muted}>It’s in your Police Report for this session.</Label>
                  </View>
                </View>
                <Button
                  style={[
                    center,
                    { backgroundColor: palette.hq.accent, minHeight: 54, borderRadius: 16 },
                  ]}
                  onPress={close}
                >
                  <Label weight="heavy" color={colors.ink}>
                    Just log it
                  </Label>
                </Button>
              </View>
            ) : (
              <Dispatch />
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
