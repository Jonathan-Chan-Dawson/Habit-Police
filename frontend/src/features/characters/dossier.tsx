import { Icon } from '@/components/art/symbols';
import { groupClues } from './evidence';
import { AskAbout, memberRef } from '@/features/hq/composer';
import { useEffect, useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';
import { Identity, usePhase } from './identity';
import { Button, Label, Screen, Segments, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { useSession } from '@/features/session';
import { explain } from '@/services/connected';
import type { Dossier, EvidenceRow, Member, Suspect } from '@/services/precinct';
import { Recovery, MissionLibrary } from '../missions/mission-card';
import { linked, planFor } from '@/services/attempt';

function useDossier(id: string) {
  const { cases, data } = useSession();
  const [dossier, setDossier] = useState<Dossier>();
  const [failure, setFailure] = useState('');
  const [attempt, retry] = useState(0);
  // A new report or mission result replaces these lists, which means the file may have changed.
  const { reports, missions } = data ?? {};
  useEffect(() => {
    let current = true;
    cases?.dossier(id).then(
      (value) => {
        if (!current) return;
        setDossier(value);
        setFailure('');
      },
      (error) => current && setFailure(explain(error, 'case')),
    );
    return () => {
      current = false;
    };
  }, [cases, id, reports, missions, attempt]);
  return { dossier, failure, reload: () => retry((n) => n + 1) };
}

const day = (value: string) =>
  new Date(value + 'T12:00:00').toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

function Status({ failure, reload }: { failure: string; reload: () => void }) {
  if (!failure)
    return <ActivityIndicator accessibilityLabel="Opening the file" color={colors.blue} />;
  return (
    <View style={{ gap: 8 }}>
      <Label accessibilityRole="alert" color={colors.gold}>
        {failure}
      </Label>
      <Button onPress={reload}>
        <Label weight="bold" color={colors.blue}>
          Try again
        </Label>
      </Button>
    </View>
  );
}

function Source({ item }: { item: EvidenceRow }) {
  const { data } = useSession();
  const [open, expand] = useState(false);
  const report = data?.reports.find((r) => r.id === item.reportId);
  return (
    <View style={{ gap: 5, paddingLeft: 12, borderLeftWidth: 2, borderColor: '#627798' }}>
      <Label color={colors.muted} size={13}>
        {/^\d{4}-/.test(item.day) ? day(item.day) : item.day}
        {item.zone ? ' · ' + item.zone : ''}
      </Label>
      <Label>“{item.quote}”</Label>
      {report ? (
        <>
          <Button style={{ alignSelf: 'flex-start' }} onPress={() => expand(!open)}>
            <Label color={colors.blue} weight="bold">
              {open ? 'Hide report' : 'Open report'}
            </Label>
          </Button>
          {open && <Label selectable>{report.text}</Label>}
        </>
      ) : (
        <Label size={12} color={colors.muted}>
          {item.id.startsWith('sample-') ? 'Sample entry' : 'Original report unavailable'}
        </Label>
      )}
    </View>
  );
}

export function Evidence({ rows, member }: { rows: EvidenceRow[]; member: Member }) {
  const { reviews, setReviews, memoryLabel } = useSession();
  const [timeline, setTimeline] = useState('Clues');
  const [expanded, toggle] = useState('');
  const [editing, edit] = useState('');
  const [note, write] = useState('');
  const [query, search] = useState('');
  const groups = groupClues(rows);
  const input = {
    padding: 12,
    borderRadius: 12,
    color: colors.paper,
    backgroundColor: colors.ink,
    fontSize: 16,
    minHeight: 46,
  };
  if (!rows.length)
    return (
      <Label color={colors.muted}>
        No entries yet. Your first report can give us a starting point.
      </Label>
    );
  return (
    <View style={{ gap: 14 }}>
      <Segments
        items={['Clues', 'Timeline']}
        current={timeline}
        onChange={setTimeline}
        area={member.kind}
      />
      {timeline === 'Timeline' ? (
        <>
          {rows.length >= 10 && (
            <TextInput
              accessibilityLabel="Search evidence"
              placeholderTextColor={colors.muted}
              placeholder="Search original words"
              value={query}
              onChangeText={search}
              style={input}
            />
          )}
          {rows
            .filter((e) => e.quote.toLowerCase().includes(query.toLowerCase()))
            .map((e) => (
              <Source key={e.id} item={e} />
            ))}
        </>
      ) : (
        <>
          {groups.map((group) => {
            const key = JSON.stringify([
              member.id,
              group.key,
              group.entries.map((e) => e.reportId),
            ]);
            const review = reviews[key];
            const open = expanded === key || rows.length === 1;
            function save(status: string) {
              setReviews((old) => ({
                ...old,
                [key]: { status, correction: status === 'Corrected' ? note.trim() : undefined },
              }));
              edit('');
              write('');
            }
            return (
              <View
                key={key}
                style={{
                  gap: 9,
                  padding: 14,
                  backgroundColor: palette[member.kind].panel,
                  borderRadius: 18,
                }}
              >
                <Button
                  accessibilityState={{ expanded: open }}
                  style={row}
                  onPress={() => toggle(open ? '' : key)}
                >
                  <View style={{ flex: 1, gap: 4 }}>
                    <Label weight="heavy" size={17}>
                      {group.title}
                    </Label>
                    <Label color={palette[member.kind].accent} weight="bold" size={14}>
                      {group.reports} report{group.reports === 1 ? '' : 's'} · {group.days} day
                      {group.days === 1 ? '' : 's'}
                    </Label>
                  </View>
                  {rows.length > 1 && <Icon name={open ? 'up' : 'down'} color={colors.muted} />}
                </Button>
                {review && (
                  <Label color={colors.blue} size={14}>
                    {review.status} · {memoryLabel}
                    {review.correction ? ' · ' + review.correction : ''}
                  </Label>
                )}
                {open && (
                  <>
                    {group.entries.map((e) => (
                      <Source key={e.id} item={e} />
                    ))}
                    <Label size={14} weight="bold">
                      Does this grouping fit? · {memoryLabel}
                    </Label>
                    {editing === key ? (
                      <>
                        <TextInput
                          style={input}
                          accessibilityLabel="Your correction"
                          value={note}
                          onChangeText={write}
                          maxLength={300}
                          multiline
                        />
                        <View style={row}>
                          <Button disabled={!note.trim()} onPress={() => save('Corrected')}>
                            <Label color={colors.blue}>Save correction</Label>
                          </Button>
                          <Button onPress={() => edit('')}>
                            <Label>Cancel</Label>
                          </Button>
                        </View>
                      </>
                    ) : (
                      <View style={[row, { flexWrap: 'wrap', gap: 5 }]}>
                        {['Confirm', 'Correct', 'Unsure', 'Dismiss'].map((action, i) => (
                          <Button
                            key={action}
                            style={[
                              center,
                              {
                                paddingHorizontal: 8,
                                backgroundColor: colors.ink,
                                borderRadius: 12,
                                flexGrow: 1,
                              },
                            ]}
                            onPress={() => {
                              if (i === 1) {
                                edit(key);
                                write(review?.correction ?? '');
                              } else save(['Confirmed', '', 'Unsure', 'Dismissed'][i]);
                            }}
                          >
                            <Label size={14} color={colors.blue} weight="bold">
                              {action}
                            </Label>
                          </Button>
                        ))}
                      </View>
                    )}
                  </>
                )}
              </View>
            );
          })}
          {rows.some((e) => !e.reportId) && (
            <Label color={colors.muted}>Entries missing a source appear only in Timeline.</Label>
          )}
        </>
      )}
    </View>
  );
}

export function Finding({
  member,
  rows,
  view,
}: {
  member: Member;
  rows: EvidenceRow[];
  view: () => void;
}) {
  const { reviews } = useSession();
  const top = groupClues(rows).find(
    (g) =>
      !['Dismissed', 'Unsure'].includes(
        reviews[JSON.stringify([member.id, g.key, g.entries.map((e) => e.reportId)])]?.status,
      ),
  );
  const correction =
    top &&
    reviews[JSON.stringify([member.id, top.key, top.entries.map((e) => e.reportId)])]?.correction;
  const snooze =
    member.id === 'snooze' &&
    top?.title === 'Slow mornings' &&
    rows.some((e) => e.clue === 'Alarm across the room');
  return (
    <View style={{ gap: 9 }}>
      <Label weight="heavy" color={colors.gold} size={19}>
        What stands out
      </Label>
      <Label size={17} style={{ lineHeight: 24 }}>
        {correction
          ? 'Your correction · ' + correction
          : snooze
            ? 'Two mornings were hard starts. On Sunday, moving the alarm seemed to help.'
            : top
              ? top.reports > 1
                ? top.title === 'Reported sightings'
                  ? 'You reported this habit ' + top.reports + ' times across ' + top.days + (top.days === 1 ? ' day.' : ' days.')
                  : '“' + top.title + '” came up in ' + top.reports + ' reports.'
                : '“' + top.entries[0].quote + '”'
              : 'What usually happens just before this?'}
      </Label>
      {top && (
        <Button style={[row, { justifyContent: 'flex-start' }]} onPress={view}>
          <Icon name="history" size={18} color={colors.blue} />
          <Label weight="bold" color={colors.blue}>
            See source entries
          </Label>
        </Button>
      )}
      {snooze && <Label weight="bold">Was the alarm within reach?</Label>}
    </View>
  );
}

const steps = [
  ['Detected', 'You chose to open a file for this habit.'],
  ['Investigating', 'Review the evidence and look for possible triggers.'],
  ['Testing', 'Try a strategy and record how it went.'],
  ['Contained', 'The case has met the containment criteria.'],
  ['Closed', 'Earlier evidence and strategies remain on file.'],
] as const;
export function CaseTrail({ suspect }: { suspect: Suspect }) {
  const { cue, connected } = useSession();
  const phase = usePhase(suspect);
  const current = phase === 'Jailbreak' ? 1 : steps.findIndex(([name]) => name === phase);
  const [focus, inspect] = useState<number>();
  return (
    <View style={{ gap: 5 }}>
      <View style={{ flexDirection: 'row' }}>
        {steps.map(([name], i) => (
          <Button
            key={name}
            accessibilityLabel={
              name + ', ' + (i < current ? 'completed' : i === current ? 'current' : 'upcoming')
            }
            onPress={() => {
              cue('tick');
              inspect(focus === i ? undefined : i);
            }}
            style={{ flex: 1, alignItems: 'center', gap: 5 }}
          >
            <View
              style={{
                height: 3,
                backgroundColor: i < current ? colors.gold : '#495065',
                position: 'absolute',
                left: i === 0 ? '50%' : 0,
                right: i === 4 ? '50%' : 0,
                top: 11,
              }}
            />
            <View
              style={[
                center,
                {
                  borderRadius: 12,
                  width: 24,
                  height: 24,
                  backgroundColor: i <= current ? colors.gold : '#42495c',
                  borderWidth: focus === i ? 2 : 0,
                  borderColor: colors.paper,
                },
              ]}
            >
              <Label size={12} weight="heavy" color={i <= current ? colors.ink : colors.paper}>
                {i < current ? '✓' : i + 1}
              </Label>
            </View>
            <Label size={11} color={i === current ? colors.gold : colors.muted} weight="bold">
              {['Found', 'Investigate', 'Test', 'Contain', 'Close'][i]}
            </Label>
          </Button>
        ))}
      </View>
      {focus === undefined && connected ? (
        <Label size={14} color={colors.muted}>
          Clean days come from missions marked “It worked” for this suspect. Reports alone don’t count.
        </Label>
      ) : focus !== undefined && (
        <Label size={14} color={colors.muted}>
          {connected && focus >= 2
            ? 'After the last sighting, rate a mission for this suspect “It worked” to earn one clean day per date. Unrelated reports don’t count.'
            : steps[focus][0] + ' · ' + steps[focus][1]}
        </Label>
      )}
    </View>
  );
}
const tabs = ['Overview', 'Evidence', 'Missions'] as const;
/** A real suspect's file, built only from what the server knows. */
export function LiveCaseFile({
  suspect,
  missions,
  evidence,
}: {
  suspect: Suspect;
  missions?: boolean;
  evidence?: boolean;
}) {
  const [tab, setTab] = useState<(typeof tabs)[number]>(
    missions ? 'Missions' : evidence ? 'Evidence' : 'Overview',
  );
  const { dossier, failure, reload } = useDossier(suspect.id);
  const theme = palette.jail;
  const { active, editPlan } = useSession();
  const mission = active.find((m) => linked(m, suspect.id));
  return (
    <Screen title="Case file" area="jail" back>
      <Identity member={suspect} compact />
      <View style={[row, { justifyContent: 'space-between' }]}>
        <Button
          style={[row, { gap: 6, minHeight: 44, paddingHorizontal: 6 }]}
          onPress={() =>
            editPlan({
              ...planFor(suspect.habit + ' — did I avoid it today?', [memberRef(suspect)]),
              name: 'Daily check-in',
              effort: 'Easy',
            })
          }
        >
          <Icon name="check" color={theme.accent} size={17} />
          <Label weight="bold" color={theme.accent}>Quick check-in</Label>
        </Button>
        <AskAbout member={suspect} tab={tab} compact />
      </View>
      {!!dossier && !!failure && <Status failure={failure} reload={reload} />}
      <Segments items={tabs} current={tab} onChange={setTab} area="jail" />
      {!dossier ? (
        <Status failure={failure} reload={reload} />
      ) : tab === 'Overview' ? (
        <View style={{ gap: 12 }}>
          <Recovery suspect={suspect} compact />
          <CaseTrail suspect={suspect} />
          <Finding member={suspect} rows={dossier.evidence} view={() => setTab('Evidence')} />
          {!!dossier.triggers.length && (
            <Label weight="heavy" color={theme.accent}>
              Possible triggers
            </Label>
          )}
          {dossier.triggers.map((trigger) => (
            <Label key={trigger}>• {trigger}</Label>
          ))}
          {mission && <Label weight="bold">{mission.title}</Label>}
          <Button
            style={[center, { backgroundColor: theme.accent, borderRadius: 14 }]}
            onPress={() => setTab('Missions')}
          >
            <Label color={colors.ink} weight="heavy">
              {mission
                ? mission.startedAt
                  ? 'Resume mission'
                  : 'View mission'
                : 'Review strategies'}
            </Label>
          </Button>
        </View>
      ) : tab === 'Evidence' ? (
        <View style={{ gap: 14 }}>
          <Evidence rows={dossier.evidence} member={suspect} />
        </View>
      ) : (
        <MissionLibrary member={suspect} />
      )}
    </Screen>
  );
}

export function RecruitFile({ member, training }: { member: Member; training: boolean }) {
  const { dossier, failure, reload } = useDossier(member.id);
  if (!dossier) return <Status failure={failure} reload={reload} />;
  return (
    <View style={{ gap: 16 }}>
      {!!failure && <Status failure={failure} reload={reload} />}
      {training ? (
        <MissionLibrary member={member} />
      ) : (
        <Evidence rows={dossier.evidence} member={member} />
      )}
    </View>
  );
}
