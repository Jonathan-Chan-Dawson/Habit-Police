import { ComposerPanel } from './composer';
import { AnswerCard } from './conversation';
import { CasePortrait } from './cases/identity';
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
import { LeadCard, Reveal } from './cases/lead-card';
import { MissionCard, MissionOutcome, resultLabel } from './cases/mission-card';

function Dispatch() {
  const jailMissions = useActiveJailMissions();
  const { panel, setPanel, data, active, connected, caseLog, outcome } = useSession();
  const done = data?.missions.filter((m) => !m.active && m.id !== outcome?.id) ?? [];
  if (!data) return <Label>Reconnect to load reports.</Label>;
  if (!panel) return null;
  return (
    <View style={{ gap: 16 }}>
      {panel === 'Missions' && <MissionOutcome />}
      {panel === 'Missions' &&
        data.leads.map((lead) => (
          <LeadCard key={lead.id} lead={lead} onOpen={() => setPanel(undefined)} />
        ))}
      {panel === 'Missions' &&
        (active.length || (!connected && jailMissions.length) ? (
          <View style={{ gap: 12 }}>
            {[...active]
              .sort(
                (a, b) =>
                  Number(b.memberId === outcome?.memberId) -
                    Number(a.memberId === outcome?.memberId) ||
                  Number(!!b.startedAt) - Number(!!a.startedAt),
              )
              .map((m) => (
                <MissionCard key={m.id} mission={m} />
              ))}
            {!connected &&
              jailMissions.map((m) => {
                const suspect = data.members.find((member) => member.id === m.caseId);
                return (
                  <ListLink
                    key={m.id}
                    title={`${m.title} · ${suspect?.name ?? 'Jail case'}`}
                    icon={<Icon name="jail" color={colors.gold} />}
                    onPress={() => {
                      setPanel(undefined);
                      router.push({
                        pathname: '/character',
                        params: { id: m.caseId, tab: 'missions' },
                      });
                    }}
                  />
                );
              })}
          </View>
        ) : data.leads.length || done.length || outcome ? null : (
          <View style={[center, { gap: 8, paddingVertical: 30 }]}>
            <Icon name="missions" size={54} color={colors.blue} />
            <Label size={20} weight="heavy">
              No active missions
            </Label>
            <Label color={colors.muted} style={{ textAlign: 'center' }}>
              {connected
                ? 'Review discoveries from your HQ reports to unlock missions.'
                : 'Try “I kept scrolling” at HQ or visit Missions in a Jail case.'}
            </Label>
          </View>
        ))}
      {panel === 'Missions' && !!done.length && (
        <View style={{ gap: 6 }}>
          <Label weight="heavy" size={18}>
            Completed missions
          </Label>
          {done.map((m) => (
            <Button
              key={m.id}
              style={{
                paddingVertical: 10,
                gap: 4,
                borderBottomWidth: 1,
                borderColor: colors.line,
              }}
              onPress={() => {
                setPanel(undefined);
                router.push({
                  pathname: '/character',
                  params: { id: m.memberId, tab: 'missions' },
                });
              }}
            >
              <Label
                weight="heavy"
                color={m.result === 'worked' ? '#76e2bc' : colors.gold}
                size={13}
              >
                {data.members.find((c) => c.id === m.memberId)?.name} · {resultLabel(m.result)}
              </Label>
              <Label>{m.title}</Label>
            </Button>
          ))}
        </View>
      )}
      {panel === 'Police Report' && <ReportHistory />}
      {panel === 'Case History' && (
        <>
          <Label color={colors.muted} size={14}>
            {connected ? 'Case log · Latest events' : 'Demo case log'}
          </Label>
          {caseLog.map((event) => {
            const m = data.members.find((item) => item.id === event.memberId);
            if (!m) return null;
            return (
              <Button
                key={event.id}
                style={[row, { gap: 14 }]}
                onPress={() => {
                  setPanel(undefined);
                  router.push({
                    pathname: '/character',
                    params: { id: m.id, tab: event.mission ? 'missions' : 'overview' },
                  });
                }}
              >
                <View style={{ overflow: 'hidden', borderRadius: 12 }}>
                  <CasePortrait member={m} size={52} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Label weight="heavy">{m.name}</Label>
                  <Label color={colors.muted} size={14}>
                    {event.summary}
                    {event.at
                      ? ' · ' +
                        new Date(event.at).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })
                      : ''}
                  </Label>
                </View>
                <Icon name="right" size={15} color={colors.gold} />
              </Button>
            );
          })}
          {!caseLog.length && <Label>No cases yet.</Label>}
        </>
      )}
    </View>
  );
}
export function Panels() {
  const { panel, setPanel, motion, visitorAvailable, reveal } = useSession();
  const { bottom, top } = useSafeAreaInsets();
  const close = () => setPanel(undefined);
  if (!panel) return null;
  const composer =
    panel === 'Ask Bean' ||
    panel === 'Reference' ||
    panel === 'Add reference' ||
    panel === 'Review send';
  const menu = panel === 'Menu',
    reaction = panel === 'Reaction' || panel === 'Discovery' || panel === 'Answer';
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
              {menu
                ? 'Menu'
                : reaction
                  ? 'Officer Bean'
                  : composer || panel === 'Demo & AI'
                    ? panel
                    : 'Dispatch'}
            </Label>
            <Button style={[center, { width: 44 }]} onPress={close} accessibilityLabel="Close">
              <Icon name="close" />
            </Button>
          </View>
          {!composer && !menu && !reaction && panel !== 'Demo & AI' && (
            <View style={{ marginBottom: 12 }}>
              <Segments items={sections} current={panel} onChange={setPanel} />
            </View>
          )}
          <ScrollView key={panel} keyboardShouldPersistTaps="handled">
            {composer ? (
              <ComposerPanel />
            ) : menu ? (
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
            ) : panel === 'Discovery' && reveal ? (
              <Reveal member={reveal} onOpen={close} />
            ) : panel === 'Answer' ? (
              <AnswerCard />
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
