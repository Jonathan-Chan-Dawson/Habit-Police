import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Icon } from '@/components/art/symbols';
import { Officer } from '@/components/art/officer';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { planFor } from '@/services/attempt';
import { missionDraft, observations, sensitive, support, suggestion } from '@/services/guidance';
import { modes } from './composer';
import { Action, wrap, fieldStyle } from '../missions/mission-editor';
import { resultLabel } from '../missions/mission-card';
import { useSession } from '../session';

// Keep a single short thread in memory. Reopening an answered chat never replays the request.
export function Conversation() {
  const {
    panel,
    askBean,
    cue,
    intent,
    draft,
    setDraft,
    thread,
    setThread,
    saveChat,
    savedChat,
    chatError,
    mood,
    preferences,
    references,
    roster,
    missions,
    data,
    orders,
    setReferences,
    setPanel,
    setIntent,
    editPlan,
  } = useSession();
  const [confirmSave, confirm] = useState(false);
  const [local, setLocal] = useState(false);
  const [showHistory, show] = useState(false);
  const [error, fail] = useState(false);
  const [approved, approve] = useState<string>();
  const [request, send] = useState(() => (panel === 'Bean chat' ? '' : draft.trim()));
  const last = thread[thread.length - 1];
  const previous = thread.slice(0, -1);
  const people = references.filter((r) => r.kind === 'suspect' || r.kind === 'recruit');
  // Only the summaries shown in the confirmation can leave the device. No identifiers.
  const context = references.map((r) => {
    if (r.kind === 'report') return ('Report: ' + r.preview).slice(0, 1200);
    if (r.kind === 'mission') return ('Mission: ' + r.title + ' · ' + r.preview).slice(0, 1200);
    const member = roster.find((m) => m.id === r.id);
    const stage =
      member?.kind === 'jail' ? member.stage : member?.source === 'server' ? member.rank : '';
    const recent = missions.find((m) => m.memberId === r.id && m.result);
    const tried = missions.find((m) => m.memberId === r.id && m.result === 'worked');
    return [
      r.title,
      r.preview,
      stage,
      recent &&
        recent !== tried &&
        'Recent attempt: ' + recent.title + ' (' + resultLabel(recent.result) + ')',
      tried && 'Worked before: ' + tried.title,
      tried && orders[tried.id] && 'Standing order: ' + orders[tried.id],
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 1200);
  });
  const selection = JSON.stringify(context);
  const review = !!context.length && approved !== selection && !!request;
  const guarded =
    sensitive(request) ||
    context.some(sensitive) ||
    references.some(
      (r) => r.kind === 'report' && data?.reports.some((x) => x.id === r.id && x.flagged),
    );
  const waiting = !!request && !review && !guarded && !error;
  // A stable value keeps unrelated session renders from repeating a paid request.
  const payload = JSON.stringify({
    text: request,
    mode: intent,
    answers: [],
    context,
    style:
      preferences.guidance +
      ' guidance, ' +
      preferences.humor +
      ' humor' +
      (mood === undefined ? '' : ', current mood ' + mood + '/5 (0 awful, 5 great)'),
    history: thread.map(({ note, answer }) => ({
      note,
      reply: (answer.goal && !answer.question
        ? 'Mission (' + answer.minutes + ' min): ' + answer.goal + ' · ' + answer.reply
        : answer.reply
      ).slice(0, 700),
      question: answer.question,
    })),
  });
  useEffect(() => {
    if (!waiting || !askBean || local) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      askBean(JSON.parse(payload), controller.signal).then(
        (answer) => {
          if (controller.signal.aborted) return;
          cue('reply');
          setThread((old) => [...old, { mode: intent, note: request, answer }].slice(-6));
          setDraft('');
          send('');
          show(false);
        },
        () => {
          if (!controller.signal.aborted) fail(true);
        },
      );
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [askBean, cue, intent, local, payload, request, setDraft, setThread, waiting]);
  if (!request && !last && panel === 'Bean chat')
    return (
      <View style={{ gap: 14 }}>
        <View style={row}>
          <Officer motion={false} happy size={62} />
          <Label weight="bold" style={{ flex: 1 }}>
            I’m all ears, Detective. What’s on your mind?
          </Label>
        </View>
        <Label color={colors.muted} size={14}>
          {askBean ? 'Live AI' : 'Local guide'} · No report filed
        </Label>
        <TextInput
          accessibilityLabel="Talk to Bean"
          placeholder="Talk to Bean…"
          placeholderTextColor={colors.muted}
          multiline
          maxLength={5000}
          value={draft}
          onChangeText={setDraft}
          style={[fieldStyle, { height: 94 }]}
        />
        <Action
          title={references.length ? 'Review context' : 'Send message'}
          primary
          disabled={!draft.trim()}
          onPress={() => send(draft.trim())}
        />
      </View>
    );
  if (!askBean || local || !intent) return <LocalConversation />;
  if (guarded) return <Label>{support}</Label>;
  if (review)
    return (
      <View style={{ gap: 12 }}>
        <Label weight="heavy">Share with Bean?</Label>
        <Label color={colors.muted} size={14}>
          Live AI will use these details and recent chat turns. No report will be filed.
        </Label>
        {context.map((value, i) => (
          <Label key={i} size={14}>
            {value}
          </Label>
        ))}
        {context.length > 8 ? (
          <Action title="Choose up to 8 records" onPress={() => setPanel('Context')} />
        ) : (
          <Action title="Share and ask" primary onPress={() => approve(selection)} />
        )}
        <Action title="Edit attachments" onPress={() => setPanel('Context')} />
      </View>
    );
  function reply(text: string) {
    if (!text.trim() || waiting) return;
    setDraft(text);
    fail(false);
    send(text.trim());
  }
  const answer = last?.answer;
  const question =
    intent !== 'Listen' && !(intent === 'Mission' && answer?.goal) && answer?.question;
  const task = intent !== 'Listen' && !question && answer?.goal;
  const choices = intent !== 'Listen' && !task ? answer?.choices?.filter(Boolean) : [];
  return (
    <View style={{ gap: 12 }}>
      <View style={[row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
        <Label weight="bold" color={colors.blue} size={13}>
          {modes[intent].title} · Live AI
        </Label>
        <Label color={colors.muted} size={13}>
          Last 6 turns · No report
        </Label>
      </View>
      {!!previous.length && (
        <Button onPress={() => show(!showHistory)} style={[row, center]}>
          <Icon name={showHistory ? 'up' : 'history'} size={16} color={colors.blue} />
          <Label size={14} color={colors.blue}>
            {showHistory ? 'Hide earlier messages' : 'Earlier messages · ' + previous.length}
          </Label>
        </Button>
      )}
      {showHistory &&
        previous.map(({ note, answer: a }, i) => (
          <View key={i} style={{ gap: 5 }}>
            <Label color={colors.muted}>{note}</Label>
            <Label>
              {a.reply} {a.question} {a.goal}
            </Label>
          </View>
        ))}
      <View
        style={{
          alignSelf: 'flex-end',
          maxWidth: '90%',
          backgroundColor: '#314f71',
          borderRadius: 18,
          borderBottomRightRadius: 4,
          padding: 12,
        }}
      >
        <Label numberOfLines={5}>{request || last?.note}</Label>
      </View>
      <View style={[row, { alignItems: 'flex-start' }]}>
        <Officer
          size={52}
          motion={false}
          thinking={waiting}
          happy={!error && intent !== 'Listen'}
        />
        <View
          style={{
            flex: 1,
            padding: 13,
            borderRadius: 18,
            borderTopLeftRadius: 4,
            backgroundColor: '#293c59',
            gap: 8,
          }}
        >
          <Label accessibilityLiveRegion="polite">
            {waiting
              ? 'Checking the clues…'
              : error
                ? 'Bean couldn’t connect. Your message is still here.'
                : answer?.reply}
          </Label>
          {!request && !!question && <Label weight="heavy">{question}</Label>}
        </View>
      </View>
      {error ? (
        <>
          <Action primary title="Retry live AI" onPress={() => fail(false)} />
          <Action title="Use local guide" onPress={() => setLocal(true)} />
        </>
      ) : (
        !waiting &&
        answer && (
          <>
            {!!task && (
              <View style={{ gap: 8, padding: 13, borderRadius: 16, backgroundColor: colors.ink }}>
                <Label color={colors.gold} weight="heavy" size={13}>
                  MISSION · {answer.minutes ? answer.minutes + ' min' : 'Untimed'}
                </Label>
                <Label>{task}</Label>
                {!!answer.steps?.length && (
                  <Label size={13} color={colors.muted}>
                    {answer.steps.length} steps · Edit before saving
                  </Label>
                )}
                <Action
                  primary
                  title="Review mission"
                  onPress={() =>
                    editPlan({ ...planFor(task, people, answer.steps), minutes: answer.minutes })
                  }
                />
              </View>
            )}
            {!draft && (!!question || !!choices?.length) && (
              <View style={wrap}>
                {choices &&
                  choices.map((c, i) => <Action key={i} title={c} onPress={() => reply(c)} />)}
                <Action
                  title="Skip"
                  onPress={() => reply('Skip this question. Use what you know.')}
                />
              </View>
            )}
            <View style={row}>
              <TextInput
                accessibilityLabel="Reply to Bean"
                placeholder="Reply to Bean…"
                placeholderTextColor={colors.muted}
                value={draft}
                onChangeText={setDraft}
                maxLength={5000}
                multiline
                style={[fieldStyle, { flex: 1, height: 56, maxHeight: 104 }]}
              />
              <Button
                accessibilityLabel="Send reply"
                disabled={!draft.trim()}
                onPress={() => reply(draft)}
                style={[
                  center,
                  {
                    width: 44,
                    borderRadius: 22,
                    backgroundColor: colors.blue,
                    opacity: draft.trim() ? 1 : 0.45,
                  },
                ]}
              >
                <Icon name="send" color={colors.ink} />
              </Button>
            </View>
            {!draft && (
              <View style={wrap}>
                {!question && (
                  <Action
                    title="Dig deeper"
                    onPress={() => {
                      setIntent('Investigate');
                      reply('Ask me one helpful follow-up question about this.');
                    }}
                  />
                )}
                {!task && (
                  <Action
                    title="Make a mission"
                    onPress={() => {
                      setIntent('Mission');
                      reply('Turn this into one practical mission.');
                    }}
                  />
                )}
                <Action title="Correct" onPress={() => setDraft('What I meant was ')} />
              </View>
            )}
            {!!chatError && <Label color={colors.gold}>{chatError}</Label>}
            {confirmSave && (
              <View style={{ gap: 8, backgroundColor: colors.ink, padding: 12, borderRadius: 16 }}>
                <Label weight="heavy">Keep a copy on this device?</Label>
                <Label size={14} color={colors.muted}>
                  The last six exchanges may include personal details. Anyone using this profile can
                  read them. Saving replaces the previous copy.
                </Label>
                <View style={wrap}>
                  <Action
                    title="Save copy"
                    primary
                    onPress={() => {
                      confirm(false);
                      void saveChat(thread);
                    }}
                  />
                  <Action title="Cancel" onPress={() => confirm(false)} />
                </View>
              </View>
            )}
            <View style={[row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
              <Button
                style={row}
                onPress={() => {
                  setThread([]);
                  setReferences([]);
                  setPanel(undefined);
                }}
              >
                <Label color={colors.muted} size={14}>
                  New chat
                </Label>
              </Button>
              <Button disabled={thread === savedChat} onPress={() => confirm(!confirmSave)}>
                <Label color={colors.blue} size={14}>
                  {thread === savedChat ? 'Saved' : 'Save chat'}
                </Label>
              </Button>
              {!draft && (
                <Button
                  style={row}
                  onPress={() => {
                    setDraft(
                      thread
                        .map((t) => t.note)
                        .filter(
                          (n) =>
                            ![
                              'Skip this question. Use what you know.',
                              'Ask me one helpful follow-up question about this.',
                              'Turn this into one practical mission.',
                              'Plan a mission based on this report.',
                              'Ask me a follow-up about this report.',
                            ].includes(n),
                        )
                        .join('\n')
                        .slice(0, 5000),
                    );
                    setIntent(undefined);
                    setReferences([]);
                    setPanel(undefined);
                  }}
                >
                  <Icon name="missions" size={16} color={colors.gold} />
                  <Label size={14} color={colors.gold} weight="bold">
                    Draft report
                  </Label>
                </Button>
              )}
            </View>
          </>
        )
      )}
    </View>
  );
}

function LocalConversation() {
  const {
    cue,
    draft,
    mood,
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
    cue('exit');
    setIntent(undefined);
    setPanel(undefined);
  };
  const report = data?.reports.find(
    (r) => !r.visitor && references.some((x) => x.kind === 'report' && x.id === r.id),
  );
  const text = [draft, ...answers].join(' ');
  const listening = intent === 'Listen';

  const guided = preferences.guidance === 'Guided' || deeper;
  const pattern = /again|keep|instead|always|pattern/i.test(draft);
  const adaptive = intent === 'General' && preferences.guidance === 'Balanced' && pattern;
  const questions = listening ? 0 : guided ? 2 : intent === 'Investigate' || adaptive ? 1 : 0;
  const asking = answers.length < questions;
  const guarded = sensitive(text) || report?.flagged || sensitive(report?.text ?? '');
  if (guarded)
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
  const clues = [answers[0] || correction, ...facts].filter(Boolean);
  const proposal = intent === 'Mission' && !selected ? missionDraft(draft) : undefined;
  const win = intent !== 'Mission' && facts.includes('Study') && facts.length === 1;
  const choices = answers.length
    ? ['One minute', 'Five minutes', 'No timer']
    : /phone|scroll|social media/i.test(draft)
      ? ['Notification', 'Boredom', 'Avoiding work', 'Low energy']
      : ['Too big', 'Unclear', 'Distractions', 'Low energy'];
  const clue = answers[0] || correction || report?.text || draft;
  const goal =
    selected?.title ??
    proposal?.objective ??
    (intent === 'Mission' && !person && !report
      ? draft.trim().slice(0, 400)
      : suggestion(clue, previous, person?.tip));
  const minutes =
    answers[1] === 'No timer'
      ? 0
      : answers[1] === 'Five minutes'
        ? 5
        : answers[1] === 'One minute'
          ? 1
          : (proposal?.minutes ?? 0);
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
        <Officer motion={false} happy={win && !listening} size={58} />
        <View style={{ flex: 1, padding: 14, borderRadius: 16, backgroundColor: '#293c59' }}>
          <Label weight="bold">
            {listening
              ? mood !== undefined && mood < 2
                ? 'That sounds heavy. I’m here.'
                : 'I’m listening. We can leave it here.'
              : asking
                ? answers.length
                  ? 'How much time feels doable?'
                  : pattern
                    ? 'What tends to happen just before that?'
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
          {intent === 'Investigate' && clues.length > 0 && (
            <View style={{ gap: 5 }}>
              <Label color={colors.blue} weight="bold">
                Clues so far
              </Label>
              <Label>{clues.join(' · ')}</Label>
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
                <Action
                  title="Skip"
                  onPress={() =>
                    answer([...answers, ...Array<string>(questions - answers.length).fill('')])
                  }
                />
              </View>
            </>
          ) : (
            <>
              {previous && !selected && (
                <Label size={14} color={colors.muted}>
                  Earlier attempt · {previous.title} · {resultLabel(previous.result)}
                </Label>
              )}
              {proposal && (
                <Label size={14} color={colors.muted}>
                  From your draft · {minutes ? minutes + ' min' : 'No timer'}
                  {proposal.steps.length ? ' · ' + proposal.steps.length + ' steps' : ''} · Editable
                </Label>
              )}
              {win && !answers.length ? (
                <Action title="Make a mission" onPress={() => setIntent('Mission')} />
              ) : (
                <Action
                  title="Review mission"
                  primary
                  onPress={() =>
                    editPlan({
                      ...planFor(goal, people, proposal?.steps),
                      minutes,
                    })
                  }
                />
              )}
              {answers.length < 2 && (
                <Action
                  title="Explore further"
                  onPress={() => {
                    explore(true);
                  }}
                />
              )}
              {!!answers.length && (
                <Action
                  title="Change answers"
                  onPress={() => {
                    answer([]);
                  }}
                />
              )}
            </>
          )}
        </>
      )}
      {!asking && (
        <View style={wrap}>
          {listening && <Action title="Make a mission" onPress={() => setIntent('Mission')} />}
          {listening && <Action title="Dig deeper" onPress={() => setIntent('Investigate')} />}
          <Action title="Edit note" onPress={() => setPanel(undefined)} />
        </View>
      )}
      <Action title={asking ? 'Stop' : 'Back to HQ'} onPress={stop} />
    </View>
  );
}
