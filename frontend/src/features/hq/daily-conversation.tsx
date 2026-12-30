import { useState } from 'react';
import { ScrollView, View } from '@/components/themed';
import { Officer } from '@/components/art/officer';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { memberRef, planFor } from '@/services/attempt';
import type { Member } from '@/services/precinct';
import type { Journal } from '../agenda/model';
import { CoachHint } from '../agenda/coach-hint';
import { openCalendar } from '../agenda/calendar-link';
import { assignmentsOn } from '../agenda/schedule';
import { parseTasks } from '../agenda/parse-tasks';
import { TaskPreview } from '../agenda/task-preview';
import { Action } from '../missions/mission-editor';
import { useSession } from '../session';
import { parseCheckIns } from './parse-check-ins';
import { CheckInReview } from './check-in-review';

// Only handle explicit, locally actionable requests. Attachments, safety
// checks, other styles and open-ended questions stay with the usual guide.
export function dailyRequest(text: string, day: string, roster: Member[], journal: Journal, offline: boolean) {
  const note = text.toLowerCase().replaceAll('’', "'").trim();
  if (!note) return;
  if (/\b(stuck|overwhelmed|so behind|frustrated|i need to vent|hard day|help me start)\b/.test(note)) return { kind: 'stuck' } as const;
  if (/\b(i (?:have|got)|i've got|give me) (?:only )?(?:five|5) min|^what(?:'s| is) next/.test(note)) return { kind: 'next' } as const;
  if (/\b(?:rescue mission|make (?:me )?a mission|give me a mission)\b/.test(note)) return { kind: 'rescue' } as const;
  const entries = parseCheckIns(text, day, roster, journal);
  if (entries.length) return { kind: 'entries', entries } as const;
  const tasks = parseTasks(text, day);
  if (tasks.length) return { kind: 'tasks', tasks } as const;
  if (offline && /^(?:hey|hi|hello|good morning|good evening|thanks|thank you)\b/.test(note)) return { kind: 'hello' } as const;
}

type Request = NonNullable<ReturnType<typeof dailyRequest>>;
export function DailyConversation({ request, text, height }: { request: Request; text: string; height?: number }) {
  const { shift, setPanel, setDraft, setIntent, missions, roster, editPlan, planner, openMission } = useSession();
  const [mode, choose] = useState<'listen' | 'next' | 'rescue'>();
  const [smaller, shrink] = useState(false);
  function close() {
    setDraft('');
    setPanel(undefined);
  }
  function seeToday(item?: string) {
    close();
    openCalendar('today', item);
  }
  const kind = mode ?? request.kind;
  const subject = roster.find(m => !m.archived && m.kind === 'academy' &&
    (text.toLowerCase().includes(m.habit.toLowerCase()) || /study/i.test(text) && /study/i.test(m.habit)));
  const step = /essay|write|writing/i.test(text)
    ? smaller ? 'Open the document.' : 'Write the first sentence.'
    : /study|exam|homework/i.test(text) ? smaller ? 'Open your notes.' : 'Read one paragraph and write one question.'
    : smaller ? 'Put one thing you need within reach.' : 'Write down the first step and get started.';
  return (
    <ScrollView style={{ maxHeight: height }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 18 }}>
      <View style={{ alignSelf: 'flex-end', maxWidth: '93%', padding: 12, borderRadius: 16, backgroundColor: '#2b4262' }}>
        <Label size={15}>{text}</Label>
      </View>
      {request.kind === 'entries' ? <CheckInReview text={text} drafts={request.entries} onClose={close} />
        : request.kind === 'tasks' ? <TaskPreview tasks={request.tasks} onClose={close} />
        : (
          <>
            <View style={[row, { gap: 10 }]}>
              <Officer motion={false} happy={kind === 'hello'} size={56} />
              <Label style={{ flex: 1 }} weight="bold" size={17}>
                {kind === 'listen' ? 'I’m listening. What part has been hardest?'
                  : kind === 'stuck' ? 'That sounds frustrating. Want to talk it through or take one small step?'
                  : kind === 'next' ? 'Let’s pick one thing from today.'
                  : kind === 'rescue' ? 'Try a short mission. You can change it before starting.'
                  : /thank/i.test(text) ? 'Anytime, Detective. I’m here when you need me.' : 'Hey, Detective! How’s your day going?'}
              </Label>
            </View>
            {kind === 'next' ? planner.focus ? (
              <Action title={'Open timer · ' + planner.focus.title} icon="clock"
                onPress={() => { setDraft(''); openMission('focus:' + planner.focus!.id); }} />
            ) : (
              <CoachHint inChat rows={shift.dailyRows} assignments={assignmentsOn(missions, shift.day, shift.day)}
                reveal={seeToday} dismiss={close} openDate={() => seeToday()} />
            ) : kind === 'rescue' ? (
              <View style={{ padding: 14, borderRadius: 16, backgroundColor: '#223551', gap: 10 }}>
                <Label weight="bold" color={colors.gold}>{smaller ? '1 minute' : '5 minutes'}{subject ? ' · ' + subject.habit : ''}</Label>
                <Label weight="heavy" size={18}>{step}</Label>
                <Action primary title="Review mission" icon="target" onPress={() => {
                  setDraft('');
                  editPlan({ ...planFor(step, subject ? [memberRef(subject)] : []), minutes: smaller ? 1 : 5 });
                }} />
                <Action title={smaller ? 'Try 5 min' : 'Make smaller'} onPress={() => shrink(!smaller)} />
              </View>
            ) : kind === 'listen' ? (
              <Action title="Keep talking" onPress={() => { setIntent('Listen'); close(); }} />
            ) : (
              <View style={row}>
                <View style={{ flex: 1 }}><Action title="Just listen" onPress={() => choose('listen')} /></View>
                <View style={{ flex: 1 }}><Action primary title="Help me start" onPress={() => choose('next')} /></View>
              </View>
            )}
            {kind === 'next' && !planner.focus && <Button style={center} onPress={() => choose('rescue')}>
              <Label color={colors.blue} weight="bold">Try a smaller mission</Label>
            </Button>}
          </>
        )}
    </ScrollView>
  );
}
