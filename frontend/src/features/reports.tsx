import { useState } from 'react';
import { Action, wrap, fieldStyle } from './missions/mission-editor';
import { observations, sensitive, support, suggestion } from '@/services/guidance';
import { linked, planFor } from '@/services/attempt';
import { router } from 'expo-router';
import { View, TextInput } from 'react-native';
import { Button, Label, center, row } from '@/components/ui';
import { Officer } from '@/components/art/officer';
import { MoodFace } from '@/components/mood';
import { colors, palette } from '@/constants/precinct';
import { LeadCard } from './cases/lead-card';
import { resultLabel } from './missions/mission-card';
import { UpdateCard } from './cases/update-card';
import { useSession } from './session';

export function Reply() {
  const { reply, motion, setPanel, modeLabel, data } = useSession();
  if (!reply) return null;
  const evidence = reply.habits.filter(
    (h) =>
      !reply.leads.some((l) => l.id === h.leadId) &&
      !reply.updates.some((u) => u.member.leadId === h.leadId),
  );
  const celebrate =
    !!reply.leads.length ||
    reply.updates.some((u) => u.event !== 'jailbreak') ||
    reply.missionsDone.some((m) => m.result === 'worked');
  return (
    <View style={{ gap: 15 }}>
      <View style={[row, { gap: 12, alignItems: 'flex-start' }]}>
        {!reply.flagged && <Officer motion={motion} happy={celebrate} size={76} />}
        <View
          style={{
            flex: 1,
            gap: 5,
            backgroundColor: '#293c59',
            borderRadius: 18,
            borderTopLeftRadius: 4,
            padding: 14,
          }}
        >
          <Label weight="bold" color={colors.blue} size={12}>
            {modeLabel}
          </Label>
          <Label style={{ lineHeight: 24 }} size={17} weight="bold">
            {reply.reply}
          </Label>
        </View>
      </View>
      {!reply.flagged && (
        <>
          {reply.leads.map((lead) => (
            <LeadCard key={lead.id} lead={lead} onOpen={() => setPanel(undefined)} />
          ))}
          {reply.updates.map((update) => (
            <UpdateCard key={update.member.id + update.event} update={update} motion={motion} />
          ))}
          {reply.missionsDone.map((m) => (
            <View key={m.id} style={{ backgroundColor: '#0003', borderRadius: 16, padding: 14 }}>
              <Label size={12} weight="heavy" color={colors.gold}>
                MISSION LOGGED · {resultLabel(m.result).toUpperCase()}
              </Label>
              <Label size={15}>{m.title}</Label>
            </View>
          ))}
          {!!evidence.length && (
            <View style={{ gap: 10 }}>
              <Label size={13} weight="bold" color={colors.muted}>
                Evidence filed
              </Label>
              {evidence.map((h) => {
                const member = data?.members.find((m) => m.leadId === h.leadId);
                const accent = palette[h.kind === 'bad' ? 'jail' : 'academy'].accent;
                return (
                  <View
                    key={h.leadId}
                    style={{ borderLeftWidth: 3, borderColor: accent, paddingLeft: 12, gap: 2 }}
                  >
                    <Label size={15} weight="heavy" color={accent}>
                      {h.label}
                    </Label>
                    <Label size={14} color={colors.muted}>
                      “{h.quote}”
                    </Label>
                    {member && (
                      <Button
                        onPress={() => {
                          setPanel(undefined);
                          router.push({ pathname: '/character', params: { id: member.id } });
                        }}
                      >
                        <Label color={accent} weight="bold">
                          {member.name} ›
                        </Label>
                      </Button>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </>
      )}
      {reply.flagged || reply.leads.length > 0 ? null : (
        <Button
          style={[center, { backgroundColor: palette.hq.accent, minHeight: 52, borderRadius: 16 }]}
          onPress={() => setPanel(reply.missionsDone.length ? 'Missions' : 'Police Report')}
        >
          <Label color={colors.ink} weight="heavy">
            {reply.missionsDone.length ? 'Review missions' : 'View Police Report'}
          </Label>
        </Button>
      )}
    </View>
  );
}

export function ReportHistory() {
  const { data, modeLabel, connected } = useSession();
  return (
    <View style={{ gap: 14 }}>
      <Label color={colors.muted} weight="bold" size={13}>
        {modeLabel}
      </Label>
      {connected && data?.reports.length === 50 && (
        <Label size={13} color={colors.muted}>
          Showing the latest 50 reports
        </Label>
      )}
      {!data?.reports.length && <Label>No reports yet. Send one from HQ.</Label>}
      {data?.reports.map((r) => (
        <View
          key={r.id}
          style={{ backgroundColor: colors.paper, padding: 15, borderRadius: 16, gap: 10 }}
        >
          <View style={row}>
            <MoodFace value={r.mood} />
            <Label size={13} color={colors.ink}>
              Mood {r.mood}/5
            </Label>
            <Label size={13} style={{ flex: 1, textAlign: 'right' }} color={colors.ink}>
              {new Date(r.createdAt).toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </Label>
          </View>
          <Label weight="bold" color={colors.ink}>
            {r.text}
          </Label>
          <View style={{ borderLeftWidth: 3, borderColor: colors.blue, paddingLeft: 12, gap: 3 }}>
            <Label size={13} color="#29539d" weight="bold">
              Officer Bean{connected ? '' : r.visitor ? ' · xKiro AI' : ' · Demo'}
            </Label>
            <Label size={15} color={colors.ink}>
              {r.reply}
            </Label>
          </View>
        </View>
      ))}
    </View>
  );
}

// An explicit, read-only local turn. Never pass attachments to report submission or visitor AI.
export function Conversation() {
  const {
    draft,
    intent,
    references,
    roster,
    missions,
    reviews,
    preferences,
    setPanel,
    setIntent,
    editPlan,
    data,
  } = useSession();
  const [answers, answer] = useState<string[]>([]);
  const [input, type] = useState('');
  const [deeper, explore] = useState(false);
  const stop = () => {
    setIntent(undefined);
    setPanel(undefined);
  };
  const report = data?.reports.find(
    (r) => !r.visitor && references.some((x) => x.kind === 'report' && x.id === r.id),
  );
  const text = [draft, ...answers].join(' ');
  if (sensitive(text) || report?.flagged || sensitive(report?.text ?? ''))
    return (
      <View style={{ gap: 16 }}>
        <Label>{support}</Label>
        <Action title="Close conversation" onPress={stop} />
      </View>
    );
  const people = references.filter((r) => r.kind === 'suspect' || r.kind === 'recruit');
  const person = roster.find((m) => m.id === people[0]?.id);
  const previous = missions.find((m) => !m.active && m.result && person && linked(m, person.id));
  const correction = Object.entries(reviews).find(
    ([key, v]) => v.correction && JSON.parse(key)[0] === person?.id,
  )?.[1].correction;
  const selected = missions.find((m) =>
    references.some((x) => x.kind === 'mission' && x.id === m.id),
  );
  const facts = observations(report?.text ?? draft);
  const win = facts.includes('Study') && facts.length === 1;
  const listening = intent === 'Listen';
  const backup = intent === 'Backup';
  const guided = preferences.guidance === 'Guided' || deeper;
  const questions = backup || listening ? 0 : guided ? 2 : intent === 'Investigate' ? 1 : 0;
  const asking = answers.length < questions;
  const choices = answers.length
    ? ['One minute', 'Five minutes', 'No timer']
    : ['Too big', 'Unclear', 'Distractions', 'Low energy'];
  const clue = answers[0] || correction || draft;
  const goal = backup
    ? 'Put one thing you need within reach.'
    : (selected?.title ?? suggestion(clue, previous, person?.tip));
  const minutes =
    answers[1] === 'No timer'
      ? 0
      : answers[1] === 'Five minutes'
        ? 5
        : answers[1] === 'One minute' || backup
          ? 1
          : 2;
  const submit = (value: string) => {
    answer([...answers, value]);
    type('');
  };
  return (
    <View style={{ gap: 12, paddingBottom: 12 }}>
      <Label size={13} weight="heavy" color={colors.gold}>
        LOCAL GUIDE · NO REPORT FILED
      </Label>
      <View style={[row, { alignItems: 'flex-start' }]}>
        <Officer motion={false} happy={win && !listening} size={64} />
        <View
          style={{ flex: 1, backgroundColor: '#293c59', borderRadius: 16, padding: 14, gap: 8 }}
        >
          <Label weight="bold" size={17}>
            {listening
              ? 'I’m listening. We can leave it here.'
              : asking
                ? answers.length
                  ? 'How much time feels doable?'
                  : 'What got in the way?'
                : win && !answers.length
                  ? 'You made time to study. That counts.'
                  : goal}
          </Label>
        </View>
      </View>
      {!listening && (
        <>
          {!!person && preferences.humor !== 'Off' && (
            <Label size={14} color={colors.muted}>
              {person.name} · {person.kind === 'jail' ? 'Alibi' : 'Field tip'}{' '}
              {person.kind === 'jail' ? person.quote : person.tip}
            </Label>
          )}
          {!!report && (
            <Label>
              Report · {new Date(report.createdAt).toLocaleString()} ·{' '}
              {facts.join(' + ') || 'No clear action'}
            </Label>
          )}
          {intent === 'Investigate' && (
            <View style={{ gap: 5 }}>
              <Label color={colors.blue} weight="bold">
                Possible sequence · check the fit
              </Label>
              <Label>
                {answers[0] || correction || 'Unknown trigger'} →{' '}
                {facts.join(' + ') || 'Action unknown'} → Outcome unknown
              </Label>
            </View>
          )}
          {asking ? (
            <>
              <View style={wrap}>
                {choices.map((c) => (
                  <Action key={c} title={c} onPress={() => submit(c)} />
                ))}
              </View>
              <TextInput
                value={input}
                onChangeText={type}
                maxLength={200}
                style={fieldStyle}
                accessibilityLabel="Your answer"
                placeholder="In your own words"
                placeholderTextColor={colors.muted}
              />
              <View style={wrap}>
                {!!input.trim() && (
                  <Action title="Answer" primary onPress={() => submit(input.trim())} />
                )}
                <Action title="Skip" onPress={() => submit('')} />
              </View>
            </>
          ) : (
            <>
              {previous && !backup && !selected && (
                <Label size={14} color={colors.muted}>
                  Earlier attempt · {previous.title} · {resultLabel(previous.result)}
                </Label>
              )}
              {(!win || !!answers.length) && (
                <Action
                  title="Review mission"
                  primary
                  onPress={() => editPlan({ ...planFor(goal, people), minutes })}
                />
              )}
              {answers.length < 2 && !backup && (
                <Action title="Explore further" onPress={() => explore(true)} />
              )}
              {!!answers.length && <Action title="Change answers" onPress={() => answer([])} />}
            </>
          )}
        </>
      )}
      <Action title={asking ? 'Stop' : 'Back to HQ'} onPress={stop} />
    </View>
  );
}
