import { router } from 'expo-router';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/art/symbols';
import { Reply, ReportHistory } from './reports';
import { Button, Label, ListLink, Segments, row, center } from '@/components/ui';
import { colors, column } from '@/constants/precinct';
import { sections, useSession } from './session';
import { VisitorAccess } from './visitor-access';
import { useActiveJailMissions } from './jail/mission-state';
import { LeadCard } from './cases/lead-card';
import { MissionCard, MissionOutcome } from './cases/mission-card';

function Dispatch() {
  const jailMissions = useActiveJailMissions();
  const { panel, setPanel, data, active, connected } = useSession();
  if (!data) return <Label>Reconnect to load reports.</Label>;
  if (!panel || panel === 'Menu' || panel === 'Reaction' || panel === 'Demo & AI') return null;
  return (
    <View style={{ gap: 16 }}>
      <Segments items={sections} current={panel} onChange={setPanel} />
      {panel === 'Missions' && <MissionOutcome />}
      {panel === 'Missions' &&
        data.leads.map((lead) => (
          <LeadCard key={lead.id} lead={lead} onOpen={() => setPanel(undefined)} />
        ))}
      {panel === 'Missions' &&
        (active.length || (!connected && jailMissions.length) ? (
          <View style={{ gap: 12 }}>
            {active.map((m) => <MissionCard key={m.id} mission={m} />)}
            {!connected && jailMissions.map((m) => {
              const suspect = data.members.find((member) => member.id === m.caseId);
              return <ListLink key={m.id} title={`${m.title} · ${suspect?.name ?? 'Jail case'}`} icon={<Icon name="jail" color={colors.gold} />} onPress={() => { setPanel(undefined); router.push({ pathname: '/character', params: { id: m.caseId } }); }} />;
            })}
          </View>
        ) : (
          <View style={[center, { gap: 8, paddingVertical: 30 }]}>
            <Icon name="missions" size={54} color={colors.blue} />
            <Label size={20} weight="heavy">
              No active missions
            </Label>
            <Label color={colors.muted} style={{ textAlign: 'center' }}>
              Open a case or add a recruit to get your first mission.
            </Label>
          </View>
        ))}
      {panel === 'Police Report' && <ReportHistory />}
      {panel === 'Case History' && (
        <>
          <Label color={colors.muted} size={14}>
            {connected ? 'Case log' : 'Demo case log'} · Newest first
          </Label>
          {data.history.map((event) => {
            const m = data.members.find((item) => item.id === event.memberId);
            if (!m) return null;
            return (
              <ListLink
                key={event.id}
                title={m.name + ' · ' + event.summary}
                icon={
                  m.kind === 'jail' ? (
                    <Icon name="jail" color={colors.gold} />
                  ) : (
                    <Icon name="academy" color={colors.blue} />
                  )
                }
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
  const { panel, setPanel, motion, visitorAvailable } = useSession();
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
              {menu ? 'Menu' : reaction ? 'Officer Bean' : panel === 'Demo & AI' ? panel : 'Dispatch'}
            </Label>
            <Button style={[center, { width: 44 }]} onPress={close} accessibilityLabel="Close">
              <Icon name="close" />
            </Button>
          </View>
          <ScrollView key={panel} keyboardShouldPersistTaps="handled">
            {menu ? (
              <>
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
            ) : reaction ? (
              <Reply />
            ) : (
              <Dispatch />
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
