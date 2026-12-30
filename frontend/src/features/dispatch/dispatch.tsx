import { recordDay, type CaseEvent } from '@/services/precinct';
import { useWindowDimensions } from 'react-native';
import { View } from '@/components/themed';
import { router } from 'expo-router';
import { Icon } from '@/components/art/symbols';
import { Button, Label, row, center, Segments } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { sections, useSession } from '../session';
import { Original, ReportHistory } from './reports';
import { Action } from '../missions/mission-editor';
import { CasePortrait } from '../characters/identity';
import { LeadCard } from '../characters/lead-card';
import { MissionOutcome } from '../missions/mission-outcome';
import { MissionCard } from '../missions/mission-card';
import { MissionLibrary } from '../missions/mission-library';

export function DispatchTabs() {
  const { width, fontScale } = useWindowDimensions();
  const showIcon = width / fontScale >= 440;
  const { panel, setPanel } = useSession();
  return (
    <View
      accessibilityRole="tablist"
      style={[row, { gap: 4, backgroundColor: '#111d30', padding: 4, borderRadius: 18 }]}
    >
      {sections.map((section) => {
        const active = section === panel;
        const title = section === 'Police Report' ? 'Reports' : section === 'Case History' ? 'History' : section;
        const tint = colors.blue;
        return (
          <Button
            key={section}
            accessibilityRole="tab"
            accessibilityLabel={title}
            accessibilityHint={section === 'Missions' ? 'Optional challenges' : section === 'Police Report'
              ? 'Reports filed with Bean' : 'Past missions and case events'}
            accessibilityState={{ selected: active }}
            onPress={() => setPanel(section)}
            style={[
              center,
              {
                flex: 1,
                paddingVertical: 5,
                flexDirection: 'row',
                gap: 6,
                borderRadius: 14,
                backgroundColor: active ? tint + '22' : 'transparent',
              },
            ]}
          >
            {showIcon && (
              <Icon name={section === 'Missions' ? 'target' : section === 'Police Report' ? 'missions' : 'history'}
                color={active ? tint : colors.muted} size={17} />
            )}
            <Label
              size={13}
              weight={active ? 'heavy' : 'bold'}
              color={active ? tint : colors.muted}
              style={{ textAlign: 'center' }}
            >
              {title}
            </Label>
          </Button>
        );
      })}
    </View>
  );
}

export function Dispatch() {
  const { panel, setPanel, data } = useSession();
  if (!data) return <Label>Reconnect to load reports.</Label>;
  if (!panel) return null;
  return (
    <View style={{ gap: 16 }}>
      {panel === 'Missions' && <><MissionOutcome /><MissionLibrary /></>}
      {panel === 'Missions' &&
        data.leads
          .filter((l) => !l.tracking)
          .map((lead) => <LeadCard key={lead.id} lead={lead} onOpen={() => setPanel(undefined)} />)}

      {panel === 'Police Report' && <ReportHistory />}
      {panel === 'Case History' && <CaseHistory />}
    </View>
  );
}
function CaseHistory() {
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
  const day = (e: CaseEvent) =>
    e.day || e.at
      ? recordDay(e.day, e.at).toLocaleDateString(undefined, {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : 'Earlier sample events';
  return (
    <View style={{ gap: 10 }}>
      <Segments
        items={['All', 'Cases', 'Missions'] as const}
        current={historyFilter}
        onChange={filterHistory}
      />
      {!events.length && (
        <View style={[center, { padding: 20, gap: 9 }]}>
          <Icon name="history" color="#83e5ce" size={30} />
          <Label weight="heavy">No history yet</Label>
          <Label color={colors.muted} size={14}>
            Case updates and finished missions appear here.
          </Label>
        </View>
      )}
      {events.map((event, i) => {
        const person = roster.find((m) => m.id === event.memberId);
        const mission = missions.find((m) => m.id === event.missionId);
        const report = data?.reports.find((r) => r.id === event.reportId);
        const open = selectedEvent === event.id;
        const tint =
          event.stage === 'Jailbreak'
            ? '#ff98a9'
            : person?.kind === 'academy'
              ? '#83e5ce'
              : event.mission
                ? colors.blue
                : colors.gold;
        return (
          <View key={event.id} style={{ gap: 8 }}>
            {(!i || day(events[i - 1]) !== day(event)) && (
              <View style={[row, { marginTop: 6 }]}>
                <Icon name="calendar" color="#83e5ce" size={16} />
                <Label size={13} weight="heavy" color="#83e5ce">
                  {day(event)}
                </Label>
                <View style={{ height: 1, backgroundColor: colors.line, flex: 1 }} />
              </View>
            )}
            <Button
              style={[
                row,
                {
                  padding: 10,
                  gap: 10,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: open ? tint + '80' : colors.line,
                  backgroundColor: open ? tint + '14' : '#142238',
                },
              ]}
              accessibilityState={{ expanded: open }}
              onPress={() => selectEvent(open ? undefined : event.id)}
            >
              {person ? (
                <View style={{ borderRadius: 12, overflow: 'hidden' }}>
                  <CasePortrait member={person} size={40} />
                </View>
              ) : (
                <Icon name={event.mission ? 'missions' : 'history'} color={colors.blue} />
              )}
              <View style={{ flex: 1, gap: 3 }}>
                <View style={[row, { gap: 4 }]}>
                  <Label weight="heavy" size={15} style={{ flex: 1 }}>
                    {person?.name ?? (event.memberId ? 'Archived character' : 'Personal mission')}
                  </Label>
                  {!!event.at && (
                    <Label color={colors.muted} size={12}>
                      {new Date(event.at).toLocaleTimeString(undefined, {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </Label>
                  )}
                </View>
                <View style={[row, { gap: 4 }]}>
                  <Label color={tint} size={14} style={{ flex: 1 }}>
                    {event.summary}
                  </Label>
                  <Icon name={open ? 'up' : 'down'} color={colors.muted} size={15} />
                </View>
              </View>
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
      {!!events.length && (
        <Label size={12} color={colors.muted}>
          {connected
            ? 'Saved events and session activity'
            : 'Demo · Session and sample events'}
        </Label>
      )}
    </View>
  );
}
