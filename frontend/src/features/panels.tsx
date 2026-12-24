import { DepartmentPreview } from './headquarters';
import { ContextPicker, ComposerPanel } from './composer';
import { CasePortrait } from './cases/identity';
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
import { Original, Conversation, Reply, ReportHistory } from './reports';
import { Button, Label, ListLink, Segments, row, center } from '@/components/ui';
import { colors, column } from '@/constants/precinct';
import { sections, useSession } from './session';
import { VisitorAccess } from './visitor-access';
import { Action, wrap, MissionEditor } from './missions/mission-editor';
import { LeadCard, Reveal } from './cases/lead-card';
import { MissionCard, MissionLibrary, MissionOutcome } from './missions/mission-card';

function Dispatch() {
  const { panel, setPanel, data, expanded } = useSession();
  if (!data) return <Label>Reconnect to load reports.</Label>;
  if (!panel) return null;
  return (
    <View style={{ gap: 16 }}>
      {panel === 'Missions' && <MissionOutcome />}
      {panel === 'Missions' &&
        data.leads.map((lead) => (
          <LeadCard key={lead.id} lead={lead} onOpen={() => setPanel(undefined)} />
        ))}
      {panel === 'Missions' && <MissionLibrary compact={!expanded} />}
      {panel === 'Police Report' && <ReportHistory compact={!expanded} />}
      {panel === 'Case History' && <CaseHistory compact={!expanded} />}
    </View>
  );
}
function CaseHistory({ compact }: { compact: boolean }) {
  const {
    caseLog,
    roster,
    missions,
    setPanel,
    connected,
    data,
    historyFilter,
    filterHistory,
    selectedEvent,
    selectEvent,
  } = useSession();
  const events = caseLog.filter(
    (e) => historyFilter === 'All' || (historyFilter === 'Missions' ? e.mission : !e.mission),
  );
  const day = (at?: string) =>
    at
      ? new Date(at).toLocaleDateString(undefined, {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : 'Earlier sample events';
  return (
    <View style={{ gap: 10 }}>
      <View style={wrap}>
        {(['All', 'Cases', 'Missions'] as const).map((v) => (
          <Action
            title={v}
            key={v}
            primary={historyFilter === v}
            onPress={() => filterHistory(v)}
          />
        ))}
      </View>
      <Label size={13} color={colors.muted}>
        {connected
          ? 'Latest 50 events plus session activity'
          : 'Demo · This session and sample events'}
      </Label>
      {!events.length && <Label>No events here yet. Completed attempts will appear here.</Label>}
      {compact && events.length > 5 && <Label size={13} color={colors.muted}>Showing the 5 most recent events.</Label>}
      {(compact ? events.slice(0, 5) : events).map((event, i) => {
        const person = roster.find((m) => m.id === event.memberId);
        const mission = missions.find((m) => m.id === event.missionId);
        const report = data?.reports.find((r) => r.id === event.reportId);
        const open = selectedEvent === event.id;
        return (
          <View key={event.id} style={{ gap: 8 }}>
            {(!i || day(events[i - 1].at) !== day(event.at)) && (
              <Label size={14} style={{ marginTop: 12 }} weight="heavy" color={colors.gold}>
                {day(event.at)}
              </Label>
            )}
            <Button
              style={[row, { paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.line }]}
              accessibilityState={{ expanded: open }}
              onPress={() => selectEvent(open ? undefined : event.id)}
            >
              {person ? (
                <CasePortrait member={person} size={46} />
              ) : (
                <Icon name={event.mission ? 'missions' : 'history'} color={colors.blue} />
              )}
              <View style={{ flex: 1, gap: 4 }}>
                <Label weight="heavy">
                  {person?.name ?? (event.memberId ? 'Archived character' : 'Personal mission')}
                </Label>
                <Label color={colors.muted} size={14}>
                  {event.summary}
                </Label>
              </View>
              <Icon name={open ? 'up' : 'down'} size={17} />
            </Button>
            {open && (
              <>
                {mission ? (
                  <MissionCard mission={mission} showMember={false} />
                ) : event.missionId ? (
                  <Label>Attempt unavailable.</Label>
                ) : null}
                {report ? (
                  <Original report={report} />
                ) : event.reportId ? (
                  <Label>Source outside the loaded archive.</Label>
                ) : null}
                {person && (
                  <Action
                    title={'Open ' + person.name}
                    onPress={() => {
                      setPanel(undefined);
                      router.push({
                        pathname: '/character',
                        params: {
                          id: person.id,
                          tab: event.mission ? 'missions' : 'overview',
                          fromHistory: '1',
                        },
                      });
                    }}
                  />
                )}
              </>
            )}
          </View>
        );
      })}
    </View>
  );
}
export function Panels() {
  const {
    panel,
    setPanel,
    expanded,
    setExpanded,
    picking,
    setPicking,
    setDiscard,
    motion,
    visitorAvailable,
    reveal,
  } = useSession();
  const { bottom, top } = useSafeAreaInsets();
  const editing = panel === 'Mission editor';
  const close = () =>
    editing ? (picking ? setPicking(false) : setDiscard(true)) : setPanel(undefined);
  const { width, height } = useWindowDimensions();
  const wide = width >= 680;
  if (!panel) return null;
  const composer = panel === 'Ask Bean' || panel === 'Review send';
  const menu = panel === 'Menu',
    reaction = panel === 'Reaction' || panel === 'Discovery';
  const dispatch = panel === 'Missions' || panel === 'Case History' || panel === 'Police Report';
  const title =
    panel === 'Conversation'
      ? 'Officer Bean'
      : dispatch
        ? 'Dispatch'
        : reaction
          ? 'Officer Bean'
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
          justifyContent: wide ? 'center' : 'flex-end',
          paddingTop: top + 12,
          paddingBottom: wide ? 12 : 0,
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
              maxWidth: wide ? (full ? 590 : 440) : '100%',
              borderRadius: wide ? 26 : 0,
              height: full ? Math.min(height - top - 24, wide ? 710 : height * 0.9) : undefined,
              borderTopLeftRadius: 26,
              borderTopRightRadius: 26,
              maxHeight: compact ? '85%' : '100%',
              paddingHorizontal: 18,
              paddingTop: 14,
              paddingBottom: bottom + 16,
            },
          ]}
        >
          <View style={[row, { justifyContent: 'space-between', marginBottom: 12 }]}>
            <View style={[row, { flex: 1 }]}>
              <Icon
                name={
                  dispatch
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
                color={
                  panel === 'Jail' ? colors.gold : panel === 'Academy' ? '#76e2bc' : colors.blue
                }
              />
              <Label weight="heavy" size={21} style={{ flex: 1 }}>
                {title}
              </Label>
            </View>
            {dispatch && (
              <Button
                style={[row, { paddingHorizontal: 10, gap: 4 }]}
                onPress={() => setExpanded(!expanded)}
              >
                <Icon name={expanded ? 'down' : 'up'} color={colors.blue} size={17} />
                <Label size={14} weight="bold" color={colors.blue}>
                  {expanded ? 'Compact' : 'Expand'}
                </Label>
              </Button>
            )}
            <Button
              style={[center, { width: 44, backgroundColor: '#293d59', borderRadius: 22 }]}
              onPress={close}
              accessibilityLabel="Close"
            >
              <Icon name="close" />
            </Button>
          </View>
          {dispatch && (
            <View style={{ marginBottom: 12 }}>
              <Segments items={sections} current={panel} onChange={setPanel} />
            </View>
          )}
          {panel === 'Context' || (editing && picking) ? (
            <ContextPicker />
          ) : (
            <ScrollView key={panel} keyboardShouldPersistTaps="handled">
              {panel === 'Conversation' ? (
                <Conversation />
              ) : editing ? (
                <MissionEditor />
              ) : panel === 'Jail' || panel === 'Academy' ? (
                <DepartmentPreview kind={panel === 'Jail' ? 'jail' : 'academy'} />
              ) : composer ? (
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
              ) : reaction ? (
                <Reply />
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
