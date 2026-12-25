import {recordDay,type CaseEvent} from '@/services/precinct';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/art/symbols';
import { Button, Label, row, center, Segments } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { sections, useSession } from '../session';
import { Original, ReportHistory } from './reports';
import { Action } from '../missions/mission-editor';
import { CasePortrait } from '../characters/identity';
import { LeadCard } from '../characters/lead-card';
import { MissionCard, MissionLibrary, MissionOutcome } from '../missions/mission-card';

export function DispatchTabs() {
  const { panel, setPanel } = useSession();
  return (
    <View accessibilityRole="tablist" style={[row, { gap: 4, backgroundColor: '#111d30', padding: 4, borderRadius: 18 }]}>
      {sections.map((section) => {
        const active = section === panel;
        const tint =
          section === 'Missions' ? '#8cc4ff' : section === 'Police Report' ? '#ffd178' : '#83e5ce';
        return (
          <Button
            key={section}
            accessibilityRole="tab"
            accessibilityLabel={section}
            accessibilityState={{ selected: active }}
            onPress={() => setPanel(section)}
            style={[
              center,
              {
                flex: 1,
                paddingVertical: 6,
                gap: 3,
                borderRadius: 14,
                backgroundColor: active ? tint + '22' : 'transparent',
              },
            ]}
          >
            <Svg width={31} height={29} viewBox="0 0 36 34">
              {section === 'Missions' ? (
                <>
                  <Path
                    d="M18 2L32 7v9q0 11-14 16Q4 27 4 16V7Z"
                    fill="#3868a8"
                    stroke={tint}
                    strokeWidth={2}
                  />
                  <Path d="M18 7l3 6 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z" fill="#ffd178" />
                </>
              ) : section === 'Police Report' ? (
                <>
                  <Rect x="6" y="4" width="24" height="28" rx="4" fill="#bb783e" />
                  <Rect x="8" y="6" width="20" height="23" rx="2" fill="#ffefcf" />
                  <Rect x="12" y="2" width="12" height="7" rx="2" fill="#ffbd50" />
                  <Path
                    d="M12 14h12m-12 5h12m-12 5h7"
                    stroke="#765038"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </>
              ) : (
                <>
                  <Path d="M2 11V8q0-3 3-3h9l4 4h13q3 0 3 3v15H2z" fill="#389e92" />
                  <Path d="M1 12h34l-3 17H4z" fill={tint} />
                  <Circle cx={20} cy={21} r={9} fill="#153c4a" stroke="#f6edcb" strokeWidth={2} />
                  <Path d="M20 16v5l4 2" stroke="#fff3d5" strokeWidth={2} strokeLinecap="round" />
                </>
              )}
            </Svg>
            <Label
              size={13}
              weight={active ? 'heavy' : 'bold'}
              color={active ? tint : colors.muted}
              style={{ textAlign: 'center' }}
            >
              {section}
            </Label>
          </Button>
        );
      })}
    </View>
  );
}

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
  const day = (e:CaseEvent) =>
    e.day || e.at
      ? recordDay(e.day,e.at).toLocaleDateString(undefined, {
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
          <Label weight="heavy">Quiet on this beat</Label>
          <Label color={colors.muted} size={14}>
            Case updates and finished missions appear here.
          </Label>
        </View>
      )}
      {(expanded ? events : events.slice(0, 5)).map((event, i) => {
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
                  paddingVertical: 5,
                  paddingHorizontal: 6,
                  borderRadius: 14,
                  backgroundColor: open ? tint + '12' : 'transparent',
                },
              ]}
              accessibilityState={{ expanded: open }}
              onPress={() => selectEvent(open ? undefined : event.id)}
            >
              {person ? (
                <View style={{ borderRadius: 12, overflow: 'hidden' }}>
                  <CasePortrait member={person} size={44} />
                </View>
              ) : (
                <Icon name={event.mission ? 'missions' : 'history'} color={colors.blue} />
              )}
              <View style={{ flex: 1, gap: 4 }}>
                <Label weight="heavy">
                  {person?.name ?? (event.memberId ? 'Archived character' : 'Personal mission')}
                </Label>
                <Label color={tint} size={14}>
                  {event.summary}
                </Label>
              </View>
              {!!event.at && (
                <Label color={colors.muted} size={12}>
                  {new Date(event.at).toLocaleTimeString(undefined, {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </Label>
              )}
              <Icon name={open ? 'up' : 'down'} color={colors.muted} size={15} />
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
          {!expanded && events.length > 5
            ? connected
              ? 'Latest 5 · Expand for more'
              : 'Demo · Latest 5 · May include sample events'
            : connected
              ? 'Latest 50 events plus session activity'
              : 'Demo · Session and sample events'}
        </Label>
      )}
    </View>
  );
}
