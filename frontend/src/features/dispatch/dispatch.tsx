import { View } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/art/symbols';
import { Button, Label, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { useSession } from '../session';
import { Original, ReportHistory } from './reports';
import { Action, wrap } from '../missions/mission-editor';
import { CasePortrait } from '../characters/identity';
import { LeadCard } from '../characters/lead-card';
import { MissionCard, MissionLibrary, MissionOutcome } from '../missions/mission-card';

export function Dispatch() {
  const { panel, setPanel, data, expanded } = useSession();
  if (!data) return <Label>Reconnect to load reports.</Label>;
  if (!panel) return null;
  return (
    <View style={{ gap: 16 }}>
      {panel === 'Missions' && <MissionOutcome />}
      {panel === 'Missions' &&
        data.leads
          .filter((l) => !l.tracking)
          .map((lead) => <LeadCard key={lead.id} lead={lead} onOpen={() => setPanel(undefined)} />)}
      {panel === 'Missions' && <MissionLibrary compact={!expanded} />}
      {panel === 'Police Report' && <ReportHistory compact={!expanded} />}
      {panel === 'Case History' && <CaseHistory />}
    </View>
  );
}
function CaseHistory() {
  const {
    expanded,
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
      {!expanded && events.length > 5 && (
        <Label size={13} color={colors.muted}>
          Showing the 5 most recent events.
        </Label>
      )}
      {(expanded ? events : events.slice(0, 5)).map((event, i) => {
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
