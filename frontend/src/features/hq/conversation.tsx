import { LeadCard } from '../characters/lead-card';
import { useEffect, useState } from 'react';
import { TextInput, ScrollView, View } from 'react-native';
import { Icon } from '@/components/art/symbols';
import { Officer } from '@/components/art/officer';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { explain, newKey } from '@/services/connected';
import { CasePortrait } from '../characters/identity';
import { planFor, operationName, tomorrowMorning } from '@/services/attempt';
import { missionDraft, observations, sensitive, support, suggestion } from '@/services/guidance';
import { Composer, modes } from './composer';
import { Action, wrap, fieldStyle } from '../missions/mission-editor';
import { resultLabel } from '../missions/mission-card';
import { useSession } from '../session';

// Actions sent to the model guide the exchange but are never user observations.
const directions = new Map([
  ['Skip this question. Use what you know.', 'Question skipped'],
  ['Ask me one helpful follow-up question about this.', 'Investigate further'],
  ['Turn this into one practical mission.', 'Plan a mission'],
  ['Plan a mission based on this report.', 'Plan from report'],
  ['Ask me a follow-up about this report.', 'Investigate report'],
  ['Give me another approach to this goal.', 'Another approach'],
]);
const isDirection = (note: string) =>
  directions.has(note) || note.startsWith('Help me explore this question:');

// Keep a single short thread in memory. Reopening an answered chat never replays the request.
export function Conversation({ height }: { height?: number }) {
  const {
    panel,
    motion,
    askBean,
    reply: receipt,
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
    storePlan,
    openMission,
    running,
    busy,
    uncertain,
    caseFailure,
  } = useSession();
  const [more, setMore] = useState(false);
  const [details, expand] = useState(false);
  const [approval, renew] = useState(newKey);
  const [custom, customize] = useState(false);
  const [confirmSave, confirm] = useState(false);
  const [local, setLocal] = useState(false);
  const [showHistory, show] = useState(false);
  const [error, fail] = useState('');
  const [approved, approve] = useState<string>();
  const [request, send] = useState(() => (panel === 'Bean chat' ? '' : draft.trim()));
  const last = thread[thread.length - 1];
  // Only offer an explicit confirmation for the filed report attached to this conversation.
  const patternLead =
    receipt &&
    !receipt.flagged &&
    references.some((r) => r.kind === 'report' && r.id === receipt.id)
      ? data?.leads.find((l) => receipt.habits.some((h) => h.leadId === l.id))
      : undefined;
  const previous = thread.slice(0, -1);
  const followups = thread.slice(-2).filter((t) => !!t.answer.question).length;
  const allowQuestion =
    request.startsWith('Ask me one helpful') ||
    (!request.startsWith('Skip this question') &&
      preferences.guidance !== 'Quick' &&
      (!last?.answer.question || (preferences.guidance === 'Guided' && followups < 2)));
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
      (allowQuestion ? ' guidance, ' : ' guidance, no questions, ') +
      preferences.humor +
      ' humor' +
      (mood === undefined ? '' : ', current mood ' + mood + '/5 (0 awful, 5 great)'),
    history: thread.map(({ note, answer }) => ({
      note,
      reply: (answer.goal && !answer.question
        ? 'Mission (' +
          answer.minutes +
          ' min): ' +
          answer.goal +
          ' · ' +
          (answer.steps ?? []).join(' / ') +
          ' · ' +
          answer.reply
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
          if (!allowQuestion || intent === 'Listen')
            answer = { ...answer, question: '', choices: [] };
          // Some providers echo the question at the end of the acknowledgment.
          if (answer.question && answer.reply.endsWith('?')) {
            const lead = answer.reply.replace(/[^.!?]*\?$/, '').trim();
            if (lead) answer = { ...answer, reply: lead };
          }
          setThread((old) => [...old, { mode: intent, note: request, answer }].slice(-6));
          setDraft('');
          expand(false);
          setMore(false);
          renew(newKey());
          customize(false);
          send('');
          show(false);
        },
        (reason) => {
          if (!controller.signal.aborted) fail(explain(reason, 'ask'));
        },
      );
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [askBean, cue, intent, local, payload, request, setDraft, setThread, waiting, allowQuestion]);
  if (!askBean || local || !intent) return <LocalConversation />;
  if (guarded)
    return (
      <>
        <Label>{support}</Label>
        <Composer focused />
      </>
    );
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
    fail('');
    send(text.trim());
  }
  const answer = last?.answer;
  const visibleNote = request || last?.note || '';
  const reportText = thread
    .map((t) => t.note)
    .filter((note) => !isDirection(note))
    .join('\n')
    .slice(0, 5000);
  const listening = intent === 'Listen';
  const spacious =
    (height ?? 0) > 530 &&
    (waiting || listening || (!answer?.goal && !answer?.question && !answer?.findings?.length));
  const findings = answer?.findings?.filter((f) =>
    thread.some((t) => !isDirection(t.note) && t.note.includes(f.quote)),
  );
  const question =
    intent !== 'Listen' && !(intent === 'Mission' && answer?.goal) && answer?.question;
  const task = intent !== 'Listen' && !question && answer?.goal;
  const when = last?.mode === 'Mission' ? tomorrowMorning(last.note) : '';
  const proposed = task
    ? {
        ...planFor(task, people, answer.steps),
        name: operationName(task),
        when,
        minutes:
          /\b\d+[- ]seconds?\b/i.test(task) && !/\b\d+[- ]min/i.test(task) ? 0 : answer.minutes,
      }
    : undefined;
  const existing =
    proposed &&
    missions.find(
      (m) =>
        (m.active || m.id === last?.acceptedId) &&
        m.title === proposed.objective &&
        (m.plan?.when ?? m.local?.plan.when ?? '') === when &&
        m.minutes === proposed.minutes &&
        m.memberId === (people[0]?.id ?? '') &&
        JSON.stringify(m.plan?.steps ?? m.local?.plan.steps ?? []) ===
          JSON.stringify(proposed.steps),
    );
  const primary = roster.find((m) => m.id === people[0]?.id);
  const choices = question ? [...new Set(answer?.choices?.filter(Boolean))] : [];
  return (
    <View style={{ gap: 8, height }}>
      <ScrollView
        key={thread.length + ':' + Boolean(request)}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        contentContainerStyle={{
          gap: 10,
          paddingBottom: 8,
          flexGrow: 1,
          justifyContent: showHistory ? undefined : 'center',
        }}
      >
        <View style={[row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
          {previous.length ? (
            <Button onPress={() => show(!showHistory)} style={[row, { gap: 5 }]}>
              <Icon name={showHistory ? 'up' : 'history'} size={16} color={colors.blue} />
              <Label color={colors.blue} weight="bold" size={13}>
                {showHistory ? 'Hide earlier' : 'Earlier · ' + previous.length}
              </Label>
            </Button>
          ) : (
            <Label weight="bold" color={colors.blue} size={13}>
              {modes[intent].title}
            </Label>
          )}
          <Label color={colors.muted} size={13}>
            AI chat · Nothing filed
          </Label>
        </View>
        {showHistory &&
          previous.map(({ note, answer: a }, i) => (
            <View key={i} style={{ gap: 5 }}>
              <Label color={colors.muted}>{directions.get(note) ?? note}</Label>
              <Label>
                {a.reply} {a.question} {a.goal}
              </Label>
            </View>
          ))}
        {!!visibleNote && !isDirection(visibleNote) && (!task || showHistory || !!request) && (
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
            <Label numberOfLines={showHistory ? undefined : 3}>{visibleNote}</Label>
          </View>
        )}
        <View
          style={spacious ? { alignItems: 'center', gap: 12 } : [row, { alignItems: 'flex-start' }]}
        >
          <Officer
            size={spacious ? 154 : 76}
            motion={motion}
            thinking={waiting}
            happy={!question && !error && intent !== 'Listen'}
          />
          <View
            style={{
              flex: spacious ? undefined : 1,
              padding: 13,
              borderRadius: 18,
              borderTopLeftRadius: spacious ? 18 : 4,
              backgroundColor: '#293c59',
              gap: 8,
            }}
          >
            <Label size={15} accessibilityLiveRegion="polite">
              {waiting
                ? 'Checking the clues…'
                : error
                  ? error + ' Your draft is still here.'
                  : answer?.reply}
            </Label>
            {!request && !!question && <Label weight="heavy">{question}</Label>}
          </View>
        </View>
        {error ? (
          <>
            <Action primary title="Retry live AI" onPress={() => fail('')} />
            <Action title="Use local guide" onPress={() => setLocal(true)} />
          </>
        ) : (
          !waiting &&
          answer && (
            <>
              {last.mode === 'Investigate' && !question && !!findings?.length && (
                <View
                  style={{ gap: 6, borderLeftWidth: 3, borderColor: colors.gold, paddingLeft: 12 }}
                >
                  <Label weight="heavy" color={colors.gold}>
                    Case findings · Your words
                  </Label>
                  {findings.map(({ label, quote }) => (
                    <Label key={label} size={14}>
                      {label} · “{quote}”
                    </Label>
                  ))}
                  {people.map((person) => (
                    <Label key={person.id}>
                      {person.title} · {person.preview}
                    </Label>
                  ))}
                </View>
              )}
              {proposed && (
                <View
                  style={{
                    gap: 8,
                    padding: 11,
                    borderRadius: 18,
                    backgroundColor: '#25334b',
                    borderColor: '#806a40',
                    borderWidth: 1,
                  }}
                >
                  <View style={row}>
                    {primary ? (
                      <CasePortrait member={primary} size={42} />
                    ) : (
                      <Icon name="target" color={colors.gold} size={27} />
                    )}
                    <View style={{ flex: 1 }}>
                      <Label weight="heavy" color={colors.gold} size={17}>
                        {proposed.name}
                      </Label>
                      <Label color={colors.muted} size={13}>
                        {primary?.name ?? 'Personal'} ·{' '}
                        {proposed.minutes ? proposed.minutes + ' min' : 'Untimed'}
                      </Label>
                    </View>
                  </View>
                  {!!when && (
                    <Label color={colors.blue} size={14}>
                      Tomorrow · 9 AM local
                    </Label>
                  )}
                  <Label weight="bold" size={16}>
                    {proposed.objective}
                  </Label>
                  {caseFailure?.id === 'approve' && (
                    <Label color={colors.gold}>{caseFailure.text}</Label>
                  )}
                  {existing ? (
                    <Action
                      primary
                      title={existing.active ? 'Open saved mission' : 'View recorded mission'}
                      onPress={() => openMission(existing.id)}
                    />
                  ) : (
                    <>
                      <View style={wrap}>
                        {when ? (
                          <Action
                            primary
                            title="Review schedule"
                            onPress={() => editPlan(proposed)}
                          />
                        ) : running && !!proposed.minutes ? (
                          <Action
                            title="View running timer"
                            onPress={() => openMission(running.id)}
                          />
                        ) : (
                          <Action
                            primary
                            title="Start mission"
                            disabled={!!busy || !!uncertain}
                            onPress={() => storePlan(proposed, true, approval)}
                          />
                        )}
                        {!when && <Action title="Edit" onPress={() => editPlan(proposed)} />}
                        <Action
                          title={when ? 'Schedule' : 'Later'}
                          disabled={!!busy || !!uncertain}
                          onPress={() => storePlan(proposed, false, approval)}
                        />
                      </View>
                      {!draft && (
                        <Button
                          style={[row, center]}
                          disabled={!!busy}
                          onPress={() => {
                            setIntent('Mission');
                            reply('Give me another approach to this goal.');
                          }}
                        >
                          <Label weight="bold" color={colors.blue}>
                            Another idea
                          </Label>
                        </Button>
                      )}
                    </>
                  )}
                  {!!proposed.steps.length && (
                    <Button
                      accessibilityState={{ expanded: details }}
                      style={row}
                      onPress={() => expand(!details)}
                    >
                      <Icon name={details ? 'up' : 'down'} size={15} color={colors.blue} />
                      <Label weight="bold" color={colors.blue}>
                        {proposed.steps.length} steps
                      </Label>
                    </Button>
                  )}
                  {details &&
                    proposed.steps.map((text, i) => (
                      <Label key={i} size={14}>
                        {i + 1}. {text}
                      </Label>
                    ))}
                </View>
              )}
              {!draft && !custom && (!!question || !!choices?.length) && (
                <View style={{ gap: 5 }}>
                  {choices.map((c, i) => (
                    <Button
                      key={c}
                      style={[
                        row,
                        {
                          paddingHorizontal: 13,
                          backgroundColor: '#263855',
                          borderRadius: 13,
                          gap: 10,
                        },
                      ]}
                      onPress={() => reply(c)}
                    >
                      <Label size={14} weight="heavy" color="#c5adff">
                        {String.fromCharCode(65 + i)}
                      </Label>
                      <Label style={{ flex: 1 }} size={15} weight="bold">
                        {c}
                      </Label>
                      <Icon name="right" size={15} color={colors.blue} />
                    </Button>
                  ))}
                  <View style={wrap}>
                    <Action title="Something else" onPress={() => customize(true)} />
                    <Action
                      title="Skip"
                      onPress={() => reply('Skip this question. Use what you know.')}
                    />
                  </View>
                </View>
              )}

              {!draft && !task && !question && intent === 'Investigate' && patternLead && (
                <LeadCard lead={patternLead} />
              )}
              {!draft && !question && (
                <View style={wrap}>
                  {!task && !question && intent !== 'Listen' && (
                    <Action
                      title="Explore further"
                      onPress={() => {
                        setIntent('Investigate');
                        reply('Ask me one helpful follow-up question about this.');
                      }}
                    />
                  )}
                  {!task && intent !== 'Listen' && (
                    <Action
                      title="Make a mission"
                      onPress={() => {
                        setIntent('Mission');
                        reply('Turn this into one practical mission.');
                      }}
                    />
                  )}
                  <Action
                    title="Let me clarify"
                    onPress={() => {
                      customize(true);
                      setDraft('What I meant was ');
                    }}
                  />
                </View>
              )}
              {!!chatError && <Label color={colors.gold}>{chatError}</Label>}
              <Button
                style={[row, { alignSelf: 'center' }]}
                accessibilityState={{ expanded: more }}
                onPress={() => setMore(!more)}
              >
                <Icon name={more ? 'up' : 'down'} size={15} color={colors.muted} />
                <Label size={14} color={colors.muted}>
                  Chat options
                </Label>
              </Button>
              {more && (
                <>
                  {confirmSave && (
                    <View
                      style={{ gap: 8, backgroundColor: colors.ink, padding: 12, borderRadius: 16 }}
                    >
                      <Label weight="heavy">Keep a copy on this device?</Label>
                      <Label size={14} color={colors.muted}>
                        The last six exchanges may include personal details. Anyone using this
                        profile can read them. Saving replaces the previous copy.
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
                    {!draft && !!reportText && (
                      <Button
                        style={row}
                        onPress={() => {
                          setDraft(reportText);
                          setIntent(undefined);
                          setReferences([]);
                          setPanel(undefined);
                        }}
                      >
                        <Icon name="missions" size={16} color={colors.gold} />
                        <Label size={14} color={colors.gold} weight="bold">
                          Review & file
                        </Label>
                      </Button>
                    )}
                  </View>
                </>
              )}
            </>
          )
        )}
      </ScrollView>
      {!waiting && !error && <Composer onReply={reply} focusAnswer={custom} />}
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
  const asking = answers.length < questions && (deeper || preferences.guidance !== 'Quick');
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
  const submitInput = () => {
    const value = input.trim();
    if (value) submit(value);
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
                returnKeyType="send"
                onSubmitEditing={submitInput}
                maxLength={200}
                style={fieldStyle}
                accessibilityLabel="Your answer"
                placeholder="In your own words"
                placeholderTextColor={colors.muted}
              />
              <View style={wrap}>
                {!!input.trim() && <Action title="Answer" primary onPress={submitInput} />}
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
      {!asking && <Action title="Back to HQ" onPress={stop} />}
    </View>
  );
}
