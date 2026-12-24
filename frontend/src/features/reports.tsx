import { memberRef } from './composer';
import { addReference, type Mission, type Report } from '@/services/precinct';
import { Icon } from '@/components/art/symbols';
import { useState } from 'react';
import { Action, wrap, fieldStyle } from './missions/mission-editor';
import { observations, sensitive, support, suggestion } from '@/services/guidance';
import { tally, planFor } from '@/services/attempt';
import { router } from 'expo-router';
import { View, TextInput } from 'react-native';
import { Button, Label, center, row } from '@/components/ui';
import { Officer } from '@/components/art/officer';
import { MoodFace } from '@/components/mood';
import { colors, palette } from '@/constants/precinct';
import { LeadCard } from './cases/lead-card';
import { Recovery, resultLabel } from './missions/mission-card';
import { UpdateCard } from './cases/update-card';
import { useSession } from './session';

export function Reply() {
  const { reply, motion, setPanel, modeLabel, data, roster, connected } = useSession();
  if (!reply) return null;
  const original = data?.reports.find((r) => r.id === reply.id);
  const possible =
    !connected && original && !original.visitor
      ? roster.find(
          (m) =>
            m.kind === 'jail' &&
            ['Closed', 'Contained', 'Jailbreak'].includes(m.stage) &&
            observations(original.text).includes(m.habit),
        )
      : undefined;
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
          {possible?.kind === 'jail' && <Recovery suspect={possible} reportId={reply.id} />}
          {reply.leads.slice(0, 1).map((lead) => (
            <LeadCard key={lead.id} lead={lead} onOpen={() => setPanel(undefined)} />
          ))}
          {reply.updates.map((update) => (
            <View key={update.member.id + update.event} style={{ gap: 6 }}>
              <UpdateCard update={update} motion={motion} />
              {update.event === 'jailbreak' && update.member.kind === 'jail' && (
                <Recovery notification suspect={update.member} />
              )}
            </View>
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

export function Original({ report: r }: { report: Report }) {
  const { setPanel, setReferences, pending, uncertain } = useSession();
  return (
    <View style={{ backgroundColor: colors.paper, padding: 15, borderRadius: 16, gap: 10 }}>
      <View style={row}>
        <MoodFace value={r.mood} />
        <Label color={colors.ink} size={14} style={{ flex: 1 }}>
          Mood {r.mood}/5 · {new Date(r.createdAt).toLocaleString()}
        </Label>
      </View>
      <Label weight="bold" color={colors.ink}>
        {r.text}
      </Label>
      <View style={{ borderLeftWidth: 3, borderColor: colors.blue, paddingLeft: 12, gap: 3 }}>
        <Label size={13} color="#29539d" weight="bold">
          {r.visitor ? 'xKiro · Reply only' : 'Officer Bean'}
        </Label>
        <Label size={15} color={colors.ink}>
          {r.reply}
        </Label>
      </View>
      {!r.visitor && !r.flagged && (
        <Button
          disabled={!!pending || !!uncertain}
          onPress={() => {
            setReferences((old) =>
              addReference(old, {
                kind: 'report',
                id: r.id,
                title: new Date(r.createdAt).toLocaleString(),
                preview: r.text,
              }),
            );
            setPanel(undefined);
            router.navigate('/');
          }}
        >
          <Label weight="heavy" color="#29539d">
            Reference in HQ →
          </Label>
        </Button>
      )}
    </View>
  );
}
function StrategyGroup({ title, attempts }: {
  title: string;
  attempts: Mission[];
}) {
  const [expanded, setExpanded] = useState(false);
  const { roster, editPlan } = useSession();
  return (
    <View style={{ gap: 5 }}>
      <Button
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((value) => !value)}
        style={row}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Label weight="bold" color={colors.gold}>{title.toUpperCase()} · {attempts.length}</Label>
        </View>
        <Label color={colors.gold}>{expanded ? '⌃' : '⌄'}</Label>
      </Button>
      {expanded && (
        <View style={{ paddingLeft: 12, gap: 10 }}>
          {attempts.length ? attempts.map((attempt) => (
            <View key={attempt.id} style={{ padding: 14, gap: 8, borderRadius: 16, backgroundColor: palette.hq.panel }}>
              <Label weight="heavy" color={colors.gold} size={13}>{title.toUpperCase()}</Label>
              <Label weight="bold" size={18}>{attempt.title}</Label>
              {!!attempt.local?.note && <Label color={colors.muted} size={14}>{attempt.local.note}</Label>}
              <Action title="Review a replay" onPress={() => editPlan({
                ...(attempt.local?.plan ?? planFor(attempt.title, roster.filter((m) => m.id === attempt.memberId).map(memberRef))),
                minutes: attempt.minutes,
                id: undefined,
                revision: 0,
                daily: false,
                when: '',
              })} />
            </View>
          )) : <Label color={colors.muted} size={13}>No attempts in this group yet.</Label>}
        </View>
      )}
    </View>
  );
}

export function ReportHistory({ compact = false }: { compact?: boolean }) {
  const {
    data,
    modeLabel,
    connected,
    missions,
    orders,
    setOrders,
    setPanel,
    reviews,
  } = useSession();
  const [archive, expand] = useState(true);
  const [selected, select] = useState<string>();
  const [forget, confirm] = useState<string>();
  const reports = [...new Map(data?.reports.map((r) => [r.id, r])).values()];
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - 6);
  const recent = reports.filter((r) => !r.visitor && new Date(r.createdAt) >= cutoff);
  const days = new Set(recent.map((r) => new Date(r.createdAt).toDateString()));
  const { done } = tally(missions);
  const corrections = Object.values(reviews).filter((v) => v.correction);
  if (compact) {
    return (
      <View style={{ gap: 10, paddingBottom: 12 }}>
        <Label weight="heavy" size={19}>Recent reports</Label>
        <Label color={colors.muted} size={13}>{modeLabel} · {reports.length} entries</Label>
        {!reports.length && <Label color={colors.muted}>No reports yet. Send a check-in from HQ.</Label>}
        {reports.slice(0, 3).map((report) => (
          <View key={report.id} style={{ gap: 8 }}>
            <Button
              accessibilityState={{ expanded: selected === report.id }}
              style={[row, { paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.line }]}
              onPress={() => select(selected === report.id ? undefined : report.id)}
            >
              <MoodFace value={report.mood} />
              <View style={{ flex: 1, gap: 3 }}>
                <Label weight="bold" size={13} color={colors.gold}>{new Date(report.createdAt).toLocaleString()}</Label>
                <Label size={14} numberOfLines={2}>{report.text}</Label>
              </View>
              <Icon name={selected === report.id ? 'up' : 'down'} size={17} />
            </Button>
            {selected === report.id && <Original report={report} />}
          </View>
        ))}
        {reports.length > 3 && <Label size={13} color={colors.muted}>Expand to see all reports and summaries.</Label>}
      </View>
    );
  }
  return (
    <View style={{ gap: 14, paddingBottom: 18 }}>
      <Label color={colors.muted} size={13}>
        {modeLabel}
        {connected ? ' · Latest 50 reports' : ''}
      </Label>
      <View style={{ borderRadius: 18, backgroundColor: '#263d5c', padding: 16, gap: 10 }}>
        <View style={row}>
          <Icon name="search" color={colors.gold} size={18} />
          <Label color={colors.gold} weight="heavy" size={13}>
            FIELD NOTES · LAST 7 DAYS
          </Label>
        </View>
        <Label weight="heavy" size={22}>
          {recent.length
            ? recent.length +
              ' ' +
              (recent.length === 1 ? 'report' : 'reports') +
              ' across ' +
              days.size +
              (days.size === 1 ? ' day' : ' days')
            : done.length
              ? 'No check-ins this week'
              : 'One check-in gives us a starting point.'}
        </Label>
        {recent.length ? (
          <View style={[row, { gap: 5 }]}>
            {Array.from({ length: 7 }, (_, i) => {
              const d = new Date(cutoff);
              d.setDate(d.getDate() + i);
              return (
                <View key={i} style={{ flex: 1, gap: 6 }}>
                  <View
                    style={{
                      height: 6,
                      backgroundColor: days.has(d.toDateString()) ? colors.blue : colors.line,
                      borderRadius: 6,
                    }}
                  />
                  <Label style={{ textAlign: 'center' }} size={12}>
                    {d.toLocaleDateString(undefined, { weekday: 'narrow' })}
                  </Label>
                </View>
              );
            })}
          </View>
        ) : (
          <Action
            title="Go to HQ"
            onPress={() => {
              setPanel(undefined);
              router.navigate('/');
            }}
          />
        )}
      </View>
      {!!done.length && (
        <>
          <Label weight="heavy" size={18}>
            Helpful strategies
          </Label>
          <Label size={14} color={colors.muted}>Open a result to see the attempts and review a replay.</Label>
          <StrategyGroup title="Didn’t help" attempts={done.filter((m) => m.result === 'didnt')} />
          <StrategyGroup title="Partly" attempts={done.filter((m) => m.result === 'partly')} />
          <StrategyGroup title="It worked" attempts={done.filter((m) => m.result === 'worked')} />
          <StrategyGroup title="Unrated" attempts={done.filter((m) => !m.result)} />
        </>
      )}
      {!!(corrections.length || Object.keys(orders).length) && (
        <Label weight="heavy" size={18}>
          Bean remembers · This session
        </Label>
      )}
      {corrections.map((v, i) => (
        <Label key={i}>Correction · {v.correction}</Label>
      ))}
      {Object.entries(orders).map(([id, value]) => (
        <View
          key={id}
          style={{ borderLeftWidth: 3, borderColor: colors.gold, paddingLeft: 12, gap: 6 }}
        >
          <Label color={colors.gold} weight="heavy" size={14}>
            Standing order
          </Label>
          <Label>{value}</Label>
          {forget === id ? (
            <>
              <Label>Remove this order? The attempt stays on file.</Label>
              <View style={wrap}>
                <Action
                  title="Remove order"
                  onPress={() => {
                    setOrders((old) => {
                      const next = { ...old };
                      delete next[id];
                      return next;
                    });
                    confirm(undefined);
                  }}
                />
                <Action title="Keep" onPress={() => confirm(undefined)} />
              </View>
            </>
          ) : (
            <Action title="Forget" onPress={() => confirm(id)} />
          )}
        </View>
      ))}
      {!!reports.length && (
        <Button
          style={[row, { borderTopWidth: 1, borderColor: colors.line, paddingVertical: 12 }]}
          accessibilityState={{ expanded: archive }}
          onPress={() => expand(!archive)}
        >
          <Icon name="history" color={colors.blue} />
          <Label weight="heavy" style={{ flex: 1 }}>
            Original entries · {reports.length}
          </Label>
          <Icon name={archive ? 'up' : 'down'} />
        </Button>
      )}
      {archive &&
        reports.map((r) => <Original key={r.id} report={r} />)}
    </View>
  );
} // An explicit, read-only local turn. Never pass attachments to report submission or visitor AI.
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
  const previous = missions.find(
    (m) => !m.active && m.result && person && m.memberId === person.id,
  );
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
