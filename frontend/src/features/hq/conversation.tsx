import { ThinkingNotes } from './thinking';
import {reportLabel} from '@/services/precinct';
import { LeadCard, DiscoveryOffer } from '../characters/lead-card';
import { useEffect, useRef, useState } from 'react';
import { TextInput, ScrollView, View } from 'react-native';
import { Icon } from '@/components/art/symbols';
import { Officer } from '@/components/art/officer';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { explain, newKey } from '@/services/connected';
import { planFor, tomorrowMorning } from '@/services/attempt';
import { missionDraft, observations, sensitive, support, suggestion } from '@/services/guidance';
import { Composer, modes } from './composer';
import { Action, wrap, fieldStyle } from '../missions/mission-editor';
import { MissionBrief, resultLabel } from '../missions/mission-card';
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
    cases,
    reply: receipt,
    encounters: { signal },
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
  const exchange = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const showSteps = useRef(false);
  const [more, setMore] = useState(false);
  const [approval, renew] = useState(newKey);
  const [focusRequest, focusReply] = useState(0);
  const [confirmSave, confirm] = useState(false);
  const [local, setLocal] = useState(false);
  const [expandClues, setExpandClues] = useState(false);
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
    history: thread.map(({ note, answer, draftSteps }) => ({
      note,
      reply: (answer.goal && !answer.question
        ? 'Mission (' +
          answer.minutes +
          ' min): ' +
          answer.goal +
          ' · ' +
          (draftSteps ?? answer.steps ?? []).join(' / ') +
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
          // Some providers return Markdown despite the plain-text reply contract.
          answer = { ...answer, reply: answer.reply.replace(/\*\*([^*]+)\*\*/g, '$1') };
          const lead = answer.discovery;
          // A suggestion is not a write. Keep premature confirmation out of chat history too.
          if (
            lead &&
            /\b(?:case opened|opened (?:a |the )?case|(?:added|enlisted|recruited|filed|saved|booked|arrested)\b)/i.test(
              answer.reply,
            )
          ) {
            answer = {
              ...answer,
              reply:
                lead.kind === 'suspect'
                  ? 'I see a pattern. Shall we open a case for ' + lead.name + '?'
                  : lead.name + ' could be good backup. Ready to invite them?',
            };
          }
          const spotted =
            lead &&
            cases?.createCharacter &&
            !patternLead &&
            (intent === 'Investigate' || intent === 'General') &&
            !isDirection(request) &&
            !data?.members.some((m) => m.habit.toLowerCase() === lead.habit.toLowerCase());
          cue(spotted ? (lead.kind === 'suspect' ? 'clue' : 'worked') : 'reply');
          if (!allowQuestion || intent === 'Listen')
            answer = { ...answer, question: '', choices: [] };
          // Some providers echo the question at the end of the acknowledgment.
          if (answer.question && answer.reply.endsWith('?')) {
            const lead = answer.reply.replace(/[^.!?]*\?$/, '').trim();
            if (lead) answer = { ...answer, reply: lead };
          }
          if (!isDirection(request) && !sensitive(request)) signal('chat');
          setThread((old) => [...old, { mode: intent, note: request, answer }].slice(-6));
          setDraft('');
          setMore(false);
          confirm(false);
          renew(newKey());
          setExpandClues(false);
          focusReply(0);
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
  }, [
    askBean,
    signal,
    cue,
    intent,
    local,
    payload,
    request,
    setDraft,
    setThread,
    waiting,
    allowQuestion,
    cases,
    patternLead,
    data?.members,
  ]);
  // The blue shortcut opens a conversation without submitting an existing HQ draft.
  if (panel === 'Bean chat' && !last && !request && !local) {
    return (
      <View style={{ height, gap: 10 }}>
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
          }}
        >
          <Officer size={Math.min(220, (height ?? 520) * 0.38)} happy motion={motion} />
          <Label weight="heavy" size={19} style={{ textAlign: 'center' }}>
            {intent === 'Investigate'
              ? 'What keeps happening, Detective?'
              : 'What’s on your mind, Detective?'}
          </Label>
          <Label size={13} color={colors.muted}>
            {askBean ? 'AI chat · Nothing filed' : 'Local guide · Nothing filed'}
          </Label>
        </ScrollView>
        <Composer onReply={askBean ? reply : () => setPanel('Conversation')} />
      </View>
    );
  }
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
    if (!text.trim() || waiting || busy || uncertain) return;

    setDraft(text);
    fail('');
    send(text.trim());
  }
  const answer = last?.answer;
  const candidate = answer?.discovery;
  const offer =
    candidate &&
    cases?.createCharacter &&
    !patternLead &&
    !draft &&
    !request &&
    (intent === 'General' || intent === 'Investigate') &&
    last.mode === intent &&
    !isDirection(last.note) &&
    !data?.members.some((m) => m.habit.toLowerCase() === candidate.habit.toLowerCase())
      ? candidate
      : undefined;
  const compactOffer = !!offer && !showHistory && (height ?? 700) < 610;
  const visibleNote = request || last?.note || '';
  const reportText = thread
    .map((t) => t.note)
    .filter((note) => !isDirection(note))
    .join('\n')
    .slice(0, 5000);
  // Only suggest a draft. The user still reviews the exact text and taps Send report.
  const suggestReport =
    intent === 'General' &&
    last?.mode === 'General' &&
    !/[?]/.test(last.note) &&
    /\bI (?:just |finally )?(?:practiced|did|finished|completed|studied|resisted|went|read|skipped|spent|stayed|kept|worked|managed|made progress)\b/i.test(
      last.note,
    );
  function reviewReport(text: string) {
    setDraft(text);
    setIntent(undefined);
    setPanel(undefined);
  }
  const listening = intent === 'Listen';
  const spacious =
    (height ?? 0) > 530 &&
    (waiting ||
      listening ||
      (!offer && !answer?.goal && !answer?.question && !answer?.findings?.length));
  const findings = answer?.findings?.filter((f) =>
    thread.some((t) => !isDirection(t.note) && t.note.includes(f.quote)),
  );
  const question =
    intent !== 'Listen' && !(intent === 'Mission' && answer?.goal) && answer?.question;
  const task = intent !== 'Listen' && !question && answer?.goal;
  const when = last?.mode === 'Mission' ? tomorrowMorning(last.note) : '';
  const proposed = task
    ? {
        ...planFor(task, people, last.draftSteps ?? answer.steps),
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
          JSON.stringify(proposed.steps.map((v) => v.trim()).filter(Boolean)),
    );
  const primary = roster.find((m) => m.id === people[0]?.id);
  const compactQuestion = !!question && !offer && !request && (height ?? 700) < 540;
  const shortAnswers = compactQuestion && !!draft.trim() && !showHistory;
  const choices = question ? [...new Set(answer?.choices?.filter(Boolean))] : [];
  return (
    <View style={{ gap: 8, height }}>
      <ScrollView
        ref={exchange}
        onContentSizeChange={(_, contentHeight) => {
          if (!showSteps.current) return;
          showSteps.current = false;
          // Reveal the action row for short checklists without jumping past longer ones.
          if (contentHeight <= (height ?? 600) + 50)
            exchange.current?.scrollToEnd({ animated: motion });
        }}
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
          {previous.length || offer || compactQuestion ? (
            <Button onPress={() => show(!showHistory)} style={[row, { gap: 5 }]}>
              <Icon name={showHistory ? 'up' : 'history'} size={16} color={colors.blue} />
              <Label color={colors.blue} weight="bold" size={13}>
                {showHistory
                  ? 'Hide earlier'
                  : compactOffer || compactQuestion
                    ? 'See full exchange'
                    : previous.length
                      ? 'Earlier · ' + previous.length
                      : 'Your note'}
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
              {!draft && !waiting && !isDirection(note) && (
                <Button
                  style={[row, { gap: 5, alignSelf: 'flex-start' }]}
                  onPress={() => {
                    setDraft(
                      'Correction to “' +
                        (note.length > 34 ? note.slice(0, 33) + '…' : note) +
                        '” — I meant ',
                    );
                    show(false);
                    focusReply((n) => n + 1);
                  }}
                >
                  <Icon name="pencil" color={colors.blue} size={15} />
                  <Label size={14} color={colors.blue} weight="bold">
                    Clarify this answer
                  </Label>
                </Button>
              )}
              <Label>
                {a.reply} {a.question} {a.goal}
              </Label>
            </View>
          ))}
        {!!visibleNote &&
          !isDirection(visibleNote) &&
          ((!task && !offer && !compactQuestion) || showHistory || !!request) && (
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
            size={spacious ? 154 : compactOffer || compactQuestion ? 48 : 76}
            motion={motion}
            thinking={waiting}
            happy={!question && !error && intent !== 'Listen'}
            reaction={offer ? 'stars' : undefined}
          />
          <View
            style={{
              flex: spacious ? undefined : 1,
              padding: compactOffer || compactQuestion ? 7 : 13,
              borderRadius: 18,
              borderTopLeftRadius: spacious ? 18 : 4,
              backgroundColor: '#293c59',
              gap: 8,
            }}
          >
            {waiting && <ThinkingNotes mode={intent??'General'} />}
            {!waiting && (!compactQuestion || showHistory) && (
              <Label
                numberOfLines={compactOffer ? 3 : undefined}
                size={compactOffer ? 14 : 15}
                accessibilityLiveRegion="polite"
              >
                {error
                    ? error + ' Your draft is still here.'
                    : answer?.reply}
              </Label>
            )}
            {!request && !!question && !offer && <Label weight="heavy">{question}</Label>}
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
              {offer && (
                <DiscoveryOffer
                  compact={compactOffer}
                  offer={offer}
                  onDismiss={() =>
                    setThread((old) =>
                      old.map((turn) =>
                        turn === last
                          ? { ...turn, answer: { ...turn.answer, discovery: null } }
                          : turn,
                      ),
                    )
                  }
                />
              )}
              {!offer && proposed && (
                <View style={{ gap: 10 }}>
                  <MissionBrief
                    plan={proposed}
                    member={primary}
                    onEdit={
                      existing || busy || uncertain
                        ? undefined
                        : (draftSteps) => {
                            // Keep edits separate from the original AI answer. Nothing is approved yet.
                            setThread((old) =>
                              old.map((t) => (t === last ? { ...t, draftSteps } : t)),
                            );
                            renew(newKey());
                          }
                    }
                    onExpand={() => {
                      showSteps.current = true;
                    }}
                  />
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
                      {when ? (
                        <Action
                          primary
                          title="Review schedule"
                          onPress={() => editPlan(proposed)}
                        />
                      ) : running && proposed.minutes > 0 ? (
                        <Action
                          primary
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
                      <View style={[wrap, { justifyContent: 'space-around', gap: 4 }]}>
                        {!when && (
                          <Button style={[row, { gap: 5 }]} onPress={() => editPlan(proposed)}>
                            <Icon name="pencil" size={16} color={colors.blue} />
                            <Label size={14} weight="bold" color={colors.blue}>
                              Edit
                            </Label>
                          </Button>
                        )}
                        <Button
                          disabled={!!busy || !!uncertain}
                          style={[row, { gap: 5 }]}
                          onPress={() => storePlan(proposed, false, approval)}
                        >
                          <Icon name={when ? 'calendar' : 'bookmark'} size={16} color="#78e4c7" />
                          <Label size={14} weight="bold" color="#78e4c7">
                            {when ? 'Schedule' : 'Save for later'}
                          </Label>
                        </Button>
                        {!draft && (
                          <Button
                            disabled={!!busy}
                            style={[row, { gap: 5 }]}
                            onPress={() => {
                              setIntent('Mission');
                              reply('Give me another approach to this goal.');
                            }}
                          >
                            <Icon name="idea" size={17} color={colors.gold} />
                            <Label size={14} weight="bold" color={colors.gold}>
                              Another idea
                            </Label>
                          </Button>
                        )}
                      </View>
                    </>
                  )}
                </View>
              )}
              {!offer && last.mode === 'Investigate' && !question && !!findings?.length && (
                <View
                  style={{ gap: 6, borderLeftWidth: 3, borderColor: colors.gold, paddingLeft: 12 }}
                >
                  {proposed ? (
                    <Button
                      style={[row, { gap: 6 }]}
                      accessibilityState={{ expanded: expandClues }}
                      onPress={() => setExpandClues((v) => !v)}
                    >
                      <Icon name="search" size={16} color={colors.gold} />
                      <Label weight="heavy" color={colors.gold}>
                        Case findings · {findings.length}
                      </Label>
                      <Icon name={expandClues ? 'up' : 'down'} size={15} color={colors.gold} />
                    </Button>
                  ) : (
                    <Label weight="heavy" color={colors.gold}>
                      Case findings · Your words
                    </Label>
                  )}
                  {(!proposed || expandClues) &&
                    findings.map(({ label, quote }) => (
                      <Label key={label} size={14}>
                        {label} · “{quote}”
                      </Label>
                    ))}
                  {(!proposed || expandClues) &&
                    people.map((person) => (
                      <Label key={person.id}>
                        {person.title} · {person.preview}
                      </Label>
                    ))}
                </View>
              )}
              {!offer && !!question && (
                <View style={[shortAnswers && wrap, { gap: 5 }]}>
                  {choices.map((c, i) => (
                    <Button
                      key={c}
                      accessibilityLabel={draft.trim() ? 'Add to answer: ' + c : c}
                      disabled={
                        !!draft.trim() && (draft.includes(c) || draft.length + c.length + 1 > 5000)
                      }
                      style={[
                        row,
                        {
                          paddingHorizontal: shortAnswers ? 8 : 13,
                          ...(shortAnswers ? { flexBasis: '48%', flexGrow: 1 } : {}),
                          backgroundColor: '#263855',
                          borderRadius: 13,
                          gap: 10,
                        },
                      ]}
                      onPress={() => {
                        if (!draft.trim()) return reply(c);
                        // Once the user starts writing, suggestions can only add to the draft.
                        setDraft(draft.trimEnd() + ' ' + c);
                        focusReply((n) => n + 1);
                      }}
                    >
                      {!shortAnswers && (
                        <Label size={14} weight="heavy" color="#c5adff">
                          {String.fromCharCode(65 + i)}
                        </Label>
                      )}
                      <Label style={{ flex: 1 }} size={shortAnswers ? 14 : 15} weight="bold">
                        {c}
                      </Label>
                      <Icon
                        name={draft.trim() ? (draft.includes(c) ? 'check' : 'plus') : 'right'}
                        size={15}
                        color={colors.blue}
                      />
                    </Button>
                  ))}
                  {!draft.trim() && (
                    <View style={wrap}>
                      <Action
                        icon="pencil"
                        title="Other…"
                        onPress={() => focusReply((n) => n + 1)}
                      />
                      <Action
                        title="Skip"
                        onPress={() => reply('Skip this question. Use what you know.')}
                      />
                    </View>
                  )}
                </View>
              )}

              {!draft && !task && !question && intent === 'Investigate' && patternLead && (
                <LeadCard lead={patternLead} />
              )}
              {!offer && !draft && !question && !task && intent !== 'Listen' && (
                <View style={wrap}>
                  <Button
                    style={[
                      row,
                      {
                        gap: 5,
                        paddingHorizontal: 10,
                        borderRadius: 13,
                        backgroundColor: '#c5adff14',
                      },
                    ]}
                    onPress={() => {
                      setIntent('Investigate');
                      reply('Ask me one helpful follow-up question about this.');
                    }}
                  >
                    <Icon name="search" size={16} color="#c5adff" />
                    <Label color="#c5adff" weight="bold" size={14}>
                      Explore further
                    </Label>
                  </Button>
                  <Button
                    style={[
                      row,
                      {
                        gap: 5,
                        paddingHorizontal: 10,
                        borderRadius: 13,
                        backgroundColor: colors.gold + '13',
                      },
                    ]}
                    onPress={() => {
                      if (suggestReport) return reviewReport(last.note);
                      setIntent('Mission');
                      reply('Turn this into one practical mission.');
                    }}
                  >
                    <Icon
                      name={suggestReport ? 'missions' : 'target'}
                      size={16}
                      color={colors.gold}
                    />
                    <Label color={colors.gold} weight="bold" size={14}>
                      {suggestReport ? 'Draft report' : 'Make a mission'}
                    </Label>
                  </Button>
                </View>
              )}
            </>
          )
        )}
      </ScrollView>
      {answer && !waiting && !error && !request && !shortAnswers && (
        <>
          {!!chatError && <Label color={colors.gold}>{chatError}</Label>}
          <View style={[row, { justifyContent: 'space-between', gap: 4 }]}>
            {!draft ? (
              <Button
                style={[
                  row,
                  { gap: 6, paddingHorizontal: 10, backgroundColor: '#c5adff14', borderRadius: 14 },
                ]}
                onPress={() => {
                  setMore(false);
                  confirm(false);
                  focusReply((n) => n + 1);
                  setDraft('What I meant was ');
                }}
              >
                <Icon name="pencil" size={17} color="#c5adff" />
                <Label weight="bold" color="#d3beff" size={14}>
                  Clarify
                </Label>
              </Button>
            ) : (
              <View />
            )}
            <Button
              style={[row, { gap: 6, paddingHorizontal: 8 }]}
              accessibilityState={{ expanded: more }}
              onPress={() => {
                confirm(false);
                setMore(!more);
              }}
            >
              <Icon name="ask" size={17} color={colors.blue} />
              <Label weight="bold" size={14} color={colors.blue}>
                Manage chat
              </Label>
              <Icon name={more ? 'down' : 'up'} size={16} color={colors.blue} />
            </Button>
          </View>
          {more && (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={{
                flexGrow: 0,
                maxHeight: Math.max(88, (height ?? 600) * 0.42),
                borderRadius: 16,
                backgroundColor: colors.ink,
              }}
            >
              {confirmSave && (
                <View
                  style={{ gap: 8, backgroundColor: colors.ink, padding: 12, borderRadius: 16 }}
                >
                  <Label weight="heavy">Keep a copy on this device?</Label>
                  <Label size={14} color={colors.muted}>
                    The last six exchanges may include personal details. Anyone using this profile
                    can read them. Saving replaces the previous copy.
                  </Label>
                  <View style={wrap}>
                    <Action
                      title="Save copy"
                      primary
                      onPress={() => {
                        confirm(false);
                        setMore(false);
                        void saveChat(thread);
                      }}
                    />
                    <Action title="Cancel" onPress={() => confirm(false)} />
                  </View>
                </View>
              )}

              {!confirmSave && (
                <View style={[row, { gap: 3, padding: 6 }]}>
                  <Button
                    style={[center, { flex: 1, gap: 4, minHeight: 56 }]}
                    onPress={() => {
                      setThread([]);
                      setReferences([]);
                      setPanel(undefined);
                    }}
                  >
                    <Icon name="plus" size={19} color="#79e3ca" />
                    <Label weight="bold" size={13} color="#79e3ca">
                      New chat
                    </Label>
                  </Button>
                  <Button
                    style={[center, { flex: 1, gap: 4, minHeight: 56 }]}
                    disabled={thread === savedChat}
                    onPress={() => confirm(true)}
                  >
                    <Icon
                      name={thread === savedChat ? 'check' : 'history'}
                      size={19}
                      color={colors.blue}
                    />
                    <Label weight="bold" size={13} color={colors.blue}>
                      {thread === savedChat ? 'Saved' : 'Save chat'}
                    </Label>
                  </Button>
                  {!draft && !!reportText && (
                    <Button
                      style={[center, { flex: 1.2, gap: 4, minHeight: 56 }]}
                      onPress={() => reviewReport(reportText)}
                    >
                      <Icon name="missions" size={19} color={colors.gold} />
                      <Label weight="bold" size={13} color={colors.gold}>
                        Review & file
                      </Label>
                    </Button>
                  )}
                </View>
              )}
            </ScrollView>
          )}
        </>
      )}
      {!waiting && !error && (
        <Composer onReply={reply} focusAnswer={focusRequest} answering={!!question} />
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
    setIntent('General');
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
              Report · {reportLabel(report)} ·{' '}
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
                placeholder="Other…"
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
