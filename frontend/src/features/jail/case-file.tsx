import { Evidence, Finding, CaseTrail } from '../cases/dossier';
import { AskAbout } from '@/features/composer';
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Button, Label, Screen, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import type { Suspect } from '@/services/precinct';
import { CelebrationModal, type Celebration } from '@/features/academy/celebration-modal';
import { useSession } from '@/features/session';
import { Portrait } from '@/components/art/portrait';
import {
  chooseJailPortrait,
  completeJailMission,
  ensureJailPortrait,
  getJailPortrait,
  jailPortraitChoices,
  seedJailMissionCount,
  startJailMission,
  useJailMissionProgress,
} from './mission-state';

type Tab = 'Overview' | 'Evidence' | 'Missions';
type PastMission = {
  title: string;
  date: string;
  note: string;
  difficulty: number;
  better: string;
};
const tabs: Tab[] = ['Overview', 'Evidence', 'Missions'];
const demoCases: Record<
  string,
  {
    explanation: string;
    triggers: string[];
    evidence: { date: string; text: string }[];
    mission: { title: string; description: string; steps: string[] };
    past: PastMission[];
  }
> = {
  later: {
    explanation:
      'Procrastination can make a task feel bigger the longer it waits. This case tracks moments when getting started feels difficult.',
    triggers: [
      'A task feels unclear or too large',
      'Low energy after school',
      'Phone within reach',
    ],
    evidence: [
      { date: 'Today · 3:20 PM', text: 'I kept putting off starting my history notes.' },
      {
        date: 'Yesterday · 8:10 PM',
        text: 'I opened the assignment, then switched to another app.',
      },
      { date: 'Tuesday · 6:45 PM', text: 'I felt overwhelmed and avoided my homework.' },
      { date: 'Monday · 4:15 PM', text: 'I started after breaking the task into smaller steps.' },
      { date: 'Sunday · 7:30 PM', text: 'I planned to study but ended up watching videos.' },
    ],
    mission: {
      title: 'Operation: First Move',
      description: 'Make the task easier to begin. You only need to do the first small step.',
      steps: [
        'Put your phone out of reach',
        'Open the assignment',
        'Work on one question for two minutes',
      ],
    },
    past: [
      {
        title: 'Two-minute start',
        date: 'Yesterday',
        note: 'Opened the assignment and completed one question.',
        difficulty: 2,
        better: 'A little',
      },
      {
        title: 'Clear the desk',
        date: 'Monday',
        note: 'Moved distractions aside, then studied for ten minutes.',
        difficulty: 3,
        better: 'Yes',
      },
      {
        title: 'Start with one sentence',
        date: 'Saturday',
        note: 'Wrote an opening sentence before checking messages.',
        difficulty: 2,
        better: 'Yes',
      },
      {
        title: 'Study sprint',
        date: 'Friday',
        note: 'Worked for ten minutes with my phone in another room.',
        difficulty: 4,
        better: 'Not yet',
      },
    ],
  },
  snooze: {
    explanation:
      'Oversleeping can happen when waking up feels harder than staying in bed. This case helps notice what makes mornings difficult.',
    triggers: [
      'Going to bed later than planned',
      'Alarm close enough to reach from bed',
      'Feeling tired on waking',
    ],
    evidence: [
      { date: 'Today · 7:35 AM', text: 'I snoozed twice and rushed to get ready.' },
      { date: 'Yesterday · 10:50 PM', text: 'I stayed up watching one more episode.' },
      { date: 'Tuesday · 7:20 AM', text: 'I turned off my alarm without getting out of bed.' },
      { date: 'Monday · 11:40 PM', text: 'I went to sleep later than I wanted.' },
      {
        date: 'Sunday · 8:10 AM',
        text: 'Getting up felt easier after I put my alarm across the room.',
      },
    ],
    mission: {
      title: 'Operation: Stand Up',
      description: 'Make the first step of your morning a little easier.',
      steps: [
        'Set the alarm across the room',
        'Put water beside the alarm',
        'Stand up before deciding whether to snooze',
      ],
    },
    past: [
      {
        title: 'Alarm across the room',
        date: 'Yesterday',
        note: 'Got out of bed to turn it off, then stayed up.',
        difficulty: 3,
        better: 'A little',
      },
      {
        title: 'Morning water',
        date: 'Monday',
        note: 'Drank water after turning off the alarm.',
        difficulty: 2,
        better: 'Yes',
      },
      {
        title: 'Wind-down reminder',
        date: 'Saturday',
        note: 'Started getting ready for bed when the reminder rang.',
        difficulty: 3,
        better: 'A little',
      },
    ],
  },
  cloud: {
    explanation:
      'Daydreaming can pull attention away from what you meant to do. This case looks for when your focus tends to drift.',
    triggers: [
      'A long or repetitive task',
      'Lots of noise around you',
      'A new thought you don’t want to forget',
    ],
    evidence: [
      { date: 'Today · 1:05 PM', text: 'I lost track of what I was doing during homework.' },
      {
        date: 'Yesterday · 4:40 PM',
        text: 'I wrote down a distracting thought and got back to reading.',
      },
      { date: 'Friday · 3:15 PM', text: 'I daydreamed through most of my study session.' },
      { date: 'Thursday · 5:00 PM', text: 'The room was noisy and I kept losing focus.' },
      { date: 'Wednesday · 6:25 PM', text: 'A short break helped me return to the task.' },
    ],
    mission: {
      title: 'Operation: Thought Parking',
      description: 'Capture distractions briefly, then return to the task.',
      steps: [
        'Keep a scrap of paper nearby',
        'Write down one distracting thought',
        'Return to your task for five minutes',
      ],
    },
    past: [
      {
        title: 'Thought parking',
        date: 'Yesterday',
        note: 'Wrote down two ideas and returned to reading.',
        difficulty: 1,
        better: 'Yes',
      },
      {
        title: 'Five-minute focus',
        date: 'Monday',
        note: 'Read for five minutes, then took a short break.',
        difficulty: 2,
        better: 'A little',
      },
      {
        title: 'Quiet corner',
        date: 'Saturday',
        note: 'Moved to a quieter spot to finish my worksheet.',
        difficulty: 3,
        better: 'Yes',
      },
      {
        title: 'One page at a time',
        date: 'Friday',
        note: 'Covered the rest of the chapter and focused on one page.',
        difficulty: 2,
        better: 'Yes',
      },
      {
        title: 'Write it down',
        date: 'Thursday',
        note: 'Parked a distracting thought on paper and returned to work.',
        difficulty: 1,
        better: 'A little',
      },
      {
        title: 'Short reset',
        date: 'Wednesday',
        note: 'Stretched for a minute, then finished my reading.',
        difficulty: 2,
        better: 'Yes',
      },
    ],
  },
};
const fallback = {
  explanation:
    'This case tracks a behavior you want to understand and change, one small experiment at a time.',
  triggers: [
    'Notice what happened just before',
    'Check your energy and attention',
    'Look for places or people that may affect it',
  ],
  evidence: [
    { date: 'Today · 9:00 AM', text: 'I noticed this habit came up again.' },
    { date: 'Yesterday · 6:30 PM', text: 'I want to understand what tends to happen beforehand.' },
    { date: 'Monday · 2:15 PM', text: 'I tried one small change and checked in afterward.' },
  ],
  mission: {
    title: 'Operation: Observe',
    description: 'Notice the moment this pattern starts, without judging yourself.',
    steps: ['Pause for a moment', 'Name what was happening', 'Choose one small next action'],
  },
  past: [] as PastMission[],
};

export function CaseFile({
  suspect,
  missions,
  evidence,
}: {
  suspect: Suspect;
  missions?: boolean;
  evidence?: boolean;
}) {
  const [tab, setTab] = useState<Tab>(missions ? 'Missions' : evidence ? 'Evidence' : 'Overview');
  const [checked, setChecked] = useState<boolean[]>([]);
  const [difficulty, setDifficulty] = useState<number | null>(null);
  const [feeling, setFeeling] = useState<string | null>(null);
  const [missionNote, setMissionNote] = useState('');
  const [showPortraitChoices, setShowPortraitChoices] = useState(false);

  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const { motion } = useSession();
  const theme = palette.jail;
  const details = demoCases[suspect.id] ?? fallback;
  ensureJailPortrait(suspect.id, suspect.portrait);
  seedJailMissionCount(suspect.id, details.past.length);
  const missionProgress = useJailMissionProgress(suspect.id);
  const casePortrait = getJailPortrait(suspect.id, suspect.portrait);
  const [visiblePortrait, setVisiblePortrait] = useState(casePortrait);
  const [localCount, setLocalCount] = useState(missionProgress.count);
  const [localTodayCompleted, setLocalTodayCompleted] = useState(missionProgress.completedToday);
  const completedCount = Math.max(missionProgress.count, localCount);
  const todayCompleted = missionProgress.completedToday || localTodayCompleted;
  const caseStage =
    completedCount >= 7 ? 'Closed' : completedCount >= 5 ? 'Contained' : suspect.stage;
  const labels: Record<string, string[]> = {
    snooze: [
      'Slow mornings',
      'Later nights',
      'Slow mornings',
      'Later nights',
      'Alarm across the room',
    ],
    later: [
      'Delaying the start',
      'Switching tasks',
      'Delaying the start',
      'Smaller steps',
      'Switching tasks',
    ],
    cloud: [
      'Attention drift',
      'Writing it down',
      'Attention drift',
      'Background noise',
      'A short break',
    ],
  };
  const rows = demoCases[suspect.id]
    ? details.evidence.map((e, i) => ({
        id: 'sample-' + suspect.id + i,
        reportId: 'sample-report-' + suspect.id + i,
        quote: e.text,
        day: e.date.split(' · ')[0],
        clue: labels[suspect.id]?.[i],
      }))
    : [];

  const stepDone =
    details.mission.steps.length > 0 && details.mission.steps.every((_, i) => checked[i]);
  useEffect(() => {
    if (tab === 'Missions' && !todayCompleted && caseStage !== 'Closed')
      startJailMission(suspect.id, details.mission.title);
  }, [tab, caseStage, details.mission.title, suspect.id, todayCompleted]);
  async function saveMission() {
    if (!stepDone || todayCompleted) return;
    const completedLog: PastMission = {
      title: details.mission.title,
      date: 'Today',
      note: missionNote.trim() || 'Completed all mission steps.',
      difficulty: difficulty ?? 0,
      better: feeling ?? 'Not answered',
    };
    completeJailMission(suspect.id, completedLog);

    const nextCount = completedCount + 1;
    setLocalCount(nextCount);
    setLocalTodayCompleted(true);
    setCelebration(
      nextCount === 7
        ? {
            title: '🔒 Case closed!',
            message: `${suspect.name} has been closed after seven completed demo missions.`,
          }
        : nextCount === 5
          ? {
              title: '🎉 Case contained!',
              message: `${suspect.name} is contained after five completed demo missions.`,
            }
          : {
              title: 'Mission complete!',
              message: `That’s ${nextCount} completed ${nextCount === 1 ? 'mission' : 'missions'} for this case. Nice work, Detective.`,
            },
    );
    setMissionNote('');
    setDifficulty(null);
    setFeeling(null);
    setChecked([]);
  }
  return (
    <Screen
      stickyHeaderIndices={[1]}
      title="Case file"
      area="jail"
      back
      contentContainerStyle={{ gap: 14 }}
    >
      <View
        style={[
          row,
          {
            alignItems: 'flex-start',
            padding: 12,
            borderRadius: 18,
            backgroundColor: theme.panel,
            borderWidth: 1,
            borderColor: colors.line,
          },
        ]}
      >
        <Button
          accessibilityRole="button"
          accessibilityLabel="Choose case character"
          onPress={() => setShowPortraitChoices((open) => !open)}
          style={[
            center,
            {
              width: 82,
              height: 96,
              borderRadius: 12,
              backgroundColor: theme.bg,
              borderWidth: 1,
              borderColor: theme.accent,
              overflow: 'hidden',
            },
          ]}
        >
          <Portrait face={visiblePortrait} size={80} />
        </Button>
        <View style={{ flex: 1, gap: 4 }}>
          <Label size={11} weight="bold" color={theme.accent}>
            CASE {suspect.id.toUpperCase()}
          </Label>
          <Label size={23} weight="heavy">
            {suspect.name}
          </Label>
          <Label color={colors.muted}>{suspect.habit}</Label>
          <AskAbout member={suspect} tab={tab} compact />
        </View>
      </View>

      {showPortraitChoices ? (
        <View style={{ gap: 8, padding: 12, borderRadius: 14, backgroundColor: theme.panel }}>
          <Label size={12} weight="bold" color={theme.accent}>
            Choose a character
          </Label>
          <View style={[row, { justifyContent: 'space-between' }]}>
            {jailPortraitChoices.map((portrait) => (
              <Button
                key={portrait}
                accessibilityLabel={`Choose ${portrait.replace('mugshot-', '')} portrait`}
                accessibilityState={{ selected: visiblePortrait === portrait }}
                onPress={() => {
                  chooseJailPortrait(suspect.id, portrait);
                  setVisiblePortrait(portrait);
                  setShowPortraitChoices(false);
                }}
                style={[
                  center,
                  {
                    width: 62,
                    height: 68,
                    borderRadius: 11,
                    overflow: 'hidden',
                    borderWidth: visiblePortrait === portrait ? 2 : 1,
                    borderColor: visiblePortrait === portrait ? theme.accent : colors.line,
                    backgroundColor: theme.bg,
                  },
                ]}
              >
                <Portrait face={portrait} size={58} />
              </Button>
            ))}
          </View>
        </View>
      ) : null}
      <View
        style={[row, { backgroundColor: theme.bg, borderBottomWidth: 1, borderColor: colors.line }]}
      >
        {tabs.map((item) => (
          <Button
            key={item}
            accessibilityState={{ selected: tab === item }}
            onPress={() => setTab(item)}
            style={[
              center,
              {
                flex: 1,
                paddingVertical: 12,
                borderBottomWidth: tab === item ? 3 : 0,
                borderColor: theme.accent,
              },
            ]}
          >
            <Label weight="bold" color={tab === item ? theme.accent : colors.muted}>
              {item}
            </Label>
          </Button>
        ))}
      </View>

      {tab === 'Overview' && (
        <>
          <CaseTrail suspect={{ ...suspect, stage: caseStage as Suspect['stage'] }} />
          <Finding member={suspect} rows={rows} view={() => setTab('Evidence')} />
          <Button
            onPress={() => setTab('Missions')}
            style={[center, { backgroundColor: theme.accent, borderRadius: 15, minHeight: 50 }]}
          >
            <Label color={colors.ink} weight="heavy">
              View mission
            </Label>
          </Button>
          <Label color={colors.muted} size={14}>
            Demo · {completedCount} completed.{' '}
            {completedCount < 5
              ? 'Contain at 5.'
              : completedCount < 7
                ? 'Close at 7.'
                : 'Case closed.'}
          </Label>
          <Label color={theme.accent} weight="heavy">
            Possible triggers · Sample
          </Label>
          {details.triggers.map((t) => (
            <Label key={t}>• {t}</Label>
          ))}
          <Label color={colors.muted}>“{suspect.quote}”</Label>
        </>
      )}
      {tab === 'Evidence' && <Evidence member={suspect} rows={rows} />}
      {tab === 'Missions' ? (
        <View style={{ gap: 14 }}>
          <View style={[row, { justifyContent: 'space-between', paddingHorizontal: 4 }]}>
            <Label size={14} weight="bold">
              Demo missions completed
            </Label>
            <Label size={15} weight="heavy" color={theme.accent}>
              {completedCount}/7
            </Label>
          </View>
          {caseStage === 'Closed' ? (
            <Label>Case closed</Label>
          ) : todayCompleted ? (
            <View
              style={[
                row,
                {
                  minHeight: 42,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  backgroundColor: theme.panel,
                },
              ]}
            >
              <Label size={15} weight="heavy" color={theme.accent}>
                ✓
              </Label>
              <Label style={{ flex: 1 }} weight="bold">
                {details.mission.title}
              </Label>
              <Label size={11} weight="bold" color={theme.accent}>
                DONE TODAY
              </Label>
            </View>
          ) : (
            <View style={{ gap: 10, padding: 16, backgroundColor: theme.panel, borderRadius: 16 }}>
              <Label size={10} weight="bold" color={theme.accent}>
                MISSION FOR TODAY
              </Label>
              <Label size={20} weight="heavy">
                {details.mission.title}
              </Label>
              <Label>{details.mission.description}</Label>
              <Label size={13} weight="bold">
                Mission steps
              </Label>
              {details.mission.steps.map((step, i) => (
                <Button
                  key={step}
                  accessibilityRole="checkbox"
                  aria-checked={!!checked[i]}
                  onPress={() =>
                    setChecked((items) => {
                      const next = [...items];
                      next[i] = !next[i];
                      return next;
                    })
                  }
                  style={[row, { padding: 11, borderRadius: 11, backgroundColor: theme.bg }]}
                >
                  <Label size={19} color={theme.accent}>
                    {checked[i] ? '☑' : '□'}
                  </Label>
                  <Label style={{ flex: 1 }}>{step}</Label>
                </Button>
              ))}
              <Label size={13} weight="bold">
                How hard was it?
              </Label>
              <View style={[row, { justifyContent: 'space-between' }]}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Button
                    key={n}
                    accessibilityLabel={`Difficulty ${n} of 5`}
                    accessibilityState={{ selected: difficulty === n }}
                    onPress={() => setDifficulty(n)}
                    style={[
                      center,
                      {
                        width: 42,
                        height: 42,
                        borderRadius: 21,
                        backgroundColor: difficulty === n ? theme.accent : theme.bg,
                      },
                    ]}
                  >
                    <Label weight="bold" color={difficulty === n ? colors.ink : colors.paper}>
                      {n}
                    </Label>
                  </Button>
                ))}
              </View>
              <Label size={13} weight="bold">
                Do you feel better?
              </Label>
              <View style={[row, { justifyContent: 'space-between' }]}>
                {['Yes', 'A little', 'Not yet'].map((answer) => (
                  <Button
                    key={answer}
                    accessibilityState={{ selected: feeling === answer }}
                    onPress={() => setFeeling(answer)}
                    style={[
                      center,
                      {
                        flex: 1,
                        minHeight: 42,
                        borderRadius: 12,
                        backgroundColor: feeling === answer ? theme.accent : theme.bg,
                      },
                    ]}
                  >
                    <Label
                      size={12}
                      weight="bold"
                      color={feeling === answer ? colors.ink : colors.paper}
                    >
                      {answer}
                    </Label>
                  </Button>
                ))}
              </View>
              <TextInput
                value={missionNote}
                onChangeText={setMissionNote}
                placeholder="Add a note about how it went…"
                placeholderTextColor={colors.muted}
                multiline
                style={{
                  minHeight: 68,
                  color: colors.paper,
                  padding: 12,
                  borderRadius: 11,
                  backgroundColor: theme.bg,
                  textAlignVertical: 'top',
                }}
              />
              <Button
                onPress={saveMission}
                disabled={!stepDone}
                style={[
                  center,
                  {
                    minHeight: 48,
                    borderRadius: 12,
                    backgroundColor: theme.accent,
                    opacity: !stepDone ? 0.5 : 1,
                  },
                ]}
              >
                <Label weight="heavy" color={colors.ink}>
                  Complete today’s mission
                </Label>
              </Button>
            </View>
          )}
          <View style={{ gap: 10, padding: 16, backgroundColor: theme.panel, borderRadius: 16 }}>
            <Label size={18} weight="heavy">
              Past missions
            </Label>
            {[...missionProgress.logs, ...details.past].length ? (
              [...missionProgress.logs, ...details.past].map((past, i) => (
                <View
                  key={`${past.date}-${past.title}-${i}`}
                  style={{ padding: 12, borderRadius: 12, backgroundColor: theme.bg, gap: 4 }}
                >
                  <View style={[row, { justifyContent: 'space-between' }]}>
                    <Label weight="bold">{past.title}</Label>
                    <Label size={11} color={theme.accent}>
                      {past.date}
                    </Label>
                  </View>
                  <Label>{past.note}</Label>
                  <Label size={11} color={colors.muted}>
                    {past.difficulty ? `Difficulty ${past.difficulty}/5 · ` : ''}Felt: {past.better}
                  </Label>
                </View>
              ))
            ) : (
              <Label color={colors.muted}>No previous mission logs yet.</Label>
            )}
          </View>
        </View>
      ) : null}

      <CelebrationModal
        celebration={celebration}
        motion={motion}
        onClose={() => setCelebration(null)}
      />
    </Screen>
  );
}
