import { VisitorError } from '@/services/visitor';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { scenes } from './opening';
import { CasePortrait } from '../characters/identity';
import { MessageFade, Pondering, ThinkingNotes } from './thinking';
import { reportLabel } from '@/services/precinct';
import { LeadCard, DiscoveryOffer } from '../characters/lead-card';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { TextInput, ScrollView, View } from '@/components/themed';
import { Icon } from '@/components/art/symbols';
import { Officer } from '@/components/art/officer';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { explain, newKey } from '@/services/connected';
import { planFor, tomorrowMorning } from '@/services/attempt';
import {
  missionDraft,
  strategyRecord,
  observations,
  onFile,
  sensitive,
  support,
  suggestion,
} from '@/services/guidance';
import { Composer, ContextPicker, modes } from './composer';
import { Action, wrap, fieldStyle } from '../missions/mission-editor';
import { MissionBrief } from '../missions/mission-brief';
import { resultLabel } from '../missions/mission-outcome';
import { useOpenChat } from '../chat/chat-screen';
import { DailyConversation, dailyRequest } from './daily-conversation';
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
    shift,
    motion,
    askBean,
    visitorActive,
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
    setOrders,
    memoryLabel,
    reviews,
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
  const openChat = useOpenChat();
  const exchange = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const showSteps = useRef(false);
  const briefTop = useRef(0);
  const [preference, editPreference] = useState<string>();
  const [more, setMore] = useState(false);
  const [approval, renew] = useState(newKey);
  const [suggestionEdit, setSuggestionEdit] = useState<{
    before: string;
    after: string;
    choice: string;
  }>();
  const [focusRequest, focusReply] = useState(0);
  const [confirmSave, confirm] = useState(false);
  const [local, setLocal] = useState(false);
  const [expandClues, setExpandClues] = useState(false);
  const [showHistory, show] = useState(false);
  const [error, fail] = useState('');
  const [editingRefs, setEditingRefs] = useState(false);
  const [reviewHistory, toggleHistory] = useState(false);
  const [approved, approve] = useState<string>();
  const [request, send] = useState(() => (panel === 'Bean chat' ? '' : draft.trim()));
  function localRequest(text: string) {
    if (intent !== 'General' || references.length || sensitive(text) || isDirection(text)) return;
    return dailyRequest(text, shift.day, roster, shift.journal, !askBean);
  }
  const [daily, reviewDaily] = useState(() => localRequest(request));
  const last = thread[thread.length - 1];
  const [openedWith] = useState(last);
  // Only offer an explicit confirmation for the filed report attached to this conversation.
  const patternLead =
    receipt &&
    !receipt.flagged &&
    references.some((r) => r.kind === 'report' && r.id === receipt.id)
      ? data?.leads.find((l) => receipt.habits.some((h) => h.leadId === l.id))
      : undefined;
  const previous = request ? thread : thread.slice(0, -1);
  const followups = thread.slice(-2).filter((t) => !!t.answer.question).length;
  const allowQuestion =
    request.startsWith('Ask me one helpful') ||
    request.startsWith('Ask me a follow-up') ||
    (!request.startsWith('Skip this question') &&
      preferences.guidance !== 'Quick' &&
      (!last?.answer.question || (preferences.guidance === 'Guided' && followups < 2)));
  const people = references.filter((r) => r.kind === 'suspect' || r.kind === 'recruit');
  // Only the summaries shown in the confirmation can leave the device. No identifiers.
  // Clamp once so the preview and the AI request use exactly the same text.
  function record(parts: string[]) {
    const full = parts.join(' · ');
    const text = full.slice(0, 1200);
    let remaining = text.length;
    const lines = parts
      .map((part) => {
        const shown = part.slice(0, Math.max(0, remaining));
        remaining -= part.length + 3;
        return shown;
      })
      .filter(Boolean);
    return { text, lines, shortened: full.length > text.length };
  }
  const records = references.map((r) => {
    if (r.kind === 'memory') return record([r.title, r.preview]);
    if (r.kind === 'report') return record(['Report: ' + r.preview]);
    if (r.kind === 'mission') return record(['Mission: ' + r.title, r.preview]);
    const member = roster.find((m) => m.id === r.id);
    const stage =
      member?.kind === 'jail' ? member.stage : member?.source === 'server' ? member.rank : '';
    const attempts = missions.filter((m) => m.memberId === r.id && m.result);
    const tried = attempts.find((m) => m.result === 'worked');
    const adjust = attempts.find((m) => m.result !== 'worked');
    const correction = Object.entries(reviews)
      .reverse()
      .find(
        ([key, value]) => key.startsWith('[' + JSON.stringify(r.id) + ',') && value.correction,
      )?.[1].correction;
    const describe = (m: typeof tried) =>
      m &&
      [m.title, resultLabel(m.result), strategyRecord(m, attempts)].filter(Boolean).join(' · ');
    return record(
      [
        r.title,
        [r.preview, stage].filter(Boolean).join(' · '),
        correction && 'User correction: ' + correction,
        adjust && 'Reconsider: ' + describe(adjust),
        tried && 'Past success: ' + describe(tried),
        tried && orders[tried.id] && 'Standing order: ' + orders[tried.id],
      ].filter((v): v is string => !!v),
    );
  });
  const context = records.map((r) => r.text);
  const selection = JSON.stringify(context);
  const review = !!context.length && approved !== selection && !!request;
  const guarded =
    sensitive(request) ||
    context.some(sensitive) ||
    references.some(
      (r) => r.kind === 'report' && data?.reports.some((x) => x.id === r.id && x.flagged),
    );
  const waiting = !daily && !!request && !editingRefs && !review && !guarded && !error;
  // A stable value keeps unrelated session renders from repeating a paid request.
  const history = thread.map(({ note, answer, draftSteps }) => ({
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
  }));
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
    history,
  });
  // React to the latest roster and audio preferences without restarting the paid request.
  const receive = useEffectEvent((answer: NonNullable<typeof last>['answer']) => {
    // Some providers return Markdown despite the plain-text reply contract.
    const plain = answer.reply.replace(/\*\*([^*]+)\*\*/g, '$1');
    // Keep character introductions and unsupported save claims out of read-only advice.
    const reply = plain
      .replace(/^(?:officer|detective) \w+ here[!.]\s*/i, '')
      .replace(/^(?:officer|detective) \w+ notes?:? /i, 'I notice ')
      .replace(
        /^(?:noted,? )?(?:[\w-]+ )?(?:context|correction|preference) (?:logged|saved|filed)\.\s*/i,
        'I’ll use that in this chat. ',
      );
    answer = { ...answer, reply: reply.trim() || plain };
    if (answer.goal && /\b(?:locked in|mission started|mission activated|mission saved)\b/i.test(answer.reply)) {
      answer = { ...answer, reply: 'Here’s the plan, Detective. You can edit it before you start.' };
    }
    const lead = answer.discovery;
    const filed = lead && onFile(roster, lead);
    // A suggestion is not a write. Keep premature confirmation out of chat history too.
    if (
      lead &&
      /\b(?:let[’']s file|case opened|opened (?:a |the )?case|on (?:the|our|your) (?:team|roster)|joined (?:the|our|your)|(?:added|enlisted|recruited|filed|saved|booked|arrested)\b)/i.test(
        answer.reply,
      )
    ) {
      answer = {
        ...answer,
        reply:
          filed
            ? 'That sounds like ' + filed.name + '. Already on file.'
            : lead.kind === 'suspect'
            ? 'I see a pattern. Shall we open a case for ' + lead.name + '?'
            : lead.name + ' could be good backup. Ready to invite them?',
      };
    }
    const spotted =
      lead &&
      (cases?.createCharacter || visitorActive) &&
      !patternLead &&
      (intent === 'Investigate' || intent === 'General') &&
      !isDirection(request) &&
      !filed;
    cue(spotted ? (lead.kind === 'suspect' ? 'clue' : 'worked') : 'reply');
    if (!allowQuestion || intent === 'Listen') answer = { ...answer, question: '', choices: [] };
    // Some providers echo the question at the end of the acknowledgment.
    if (answer.question && answer.reply.endsWith('?')) {
      const lead = answer.reply.replace(/[^.!?]*\?$/, '').trim();
      if (lead) answer = { ...answer, reply: lead };
    }
    if (!answer.safety_flag && !isDirection(request) && !sensitive(request)) signal('chat');
    setThread((old) => [...old, { mode: intent, note: request, answer }].slice(-6));
    setDraft('');
    setMore(false);
    confirm(false);
    renew(newKey());
    setExpandClues(false);
    setSuggestionEdit(undefined);
    focusReply(0);
    send('');
    show(false);
  });
  useEffect(() => {
    if (!waiting || !askBean || local) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      askBean(JSON.parse(payload), controller.signal).then(
        (answer) => {
          if (!controller.signal.aborted) receive(answer);
        },
        (reason) => {
          if (!controller.signal.aborted) fail(reason instanceof VisitorError ? reason.message : explain(reason, 'ask'));
        },
      );
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [askBean, local, payload, waiting]);
  if (daily) return <DailyConversation request={daily} text={request} height={height} />;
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
          <Button style={[row, { gap: 6, paddingHorizontal: 12 }]} onPress={openChat}>
            <Icon name="ask" size={16} color={colors.blue} />
            <Label size={14} weight="bold" color={colors.blue}>
              Game questions or just chatting? Open chat
            </Label>
          </Button>
        </ScrollView>
        <Composer onReply={reply} />
      </View>
    );
  }
  if (!askBean || local || !intent) return <LocalConversation />;
  if (editingRefs)
    return (
      <View style={{ height }}>
        <ContextPicker
          onDone={() => {
            if (references.length) setEditingRefs(false);
            else {
              setDraft(request);
              setPanel(undefined);
            }
          }}
        />
      </View>
    );
  if (guarded)
    return (
      <>
        <Label>{support}</Label>
        <Composer focused />
      </>
    );
  if (review) {
    const overLimit = context.length > 8;
    const edit = () => setEditingRefs(true);
    const compact = (height ?? 600) < 510;
    return (
      <View style={{ height, gap: 10, justifyContent: 'center' }}>
        <ScrollView
          nestedScrollEnabled
          style={{ flexGrow: 0, flexShrink: 1 }}
          contentContainerStyle={{
            paddingVertical: compact ? 0 : 8,
            gap: compact ? 4 : 10,
          }}
        >
          <View style={[row, { gap: 12 }]}>
            <Officer size={(height ?? 600) < 510 ? 56 : 78} happy motion={motion} />
            <View style={{ flex: 1, gap: 4 }}>
              <Label size={21} weight="heavy">
                Review before sharing
              </Label>
              <Label size={14} color={colors.muted}>
                Live AI will see these details. No report will be filed.
              </Label>
            </View>
          </View>
          <View
            style={{
              backgroundColor: '#253b57',
              borderRadius: 18,
              paddingHorizontal: 14,
              paddingBottom: compact ? 9 : 14,
              paddingTop: 2,
              gap: 2,
            }}
          >
            <View style={[row, { gap: 7 }]}>
              <Icon name="ask" size={16} color={colors.blue} />
              <Label color={colors.blue} weight="heavy" size={15} style={{ flex: 1 }}>
                Your message
              </Label>
              {mood !== undefined && (
                <Label size={13} color={colors.muted}>
                  Mood {mood}/5
                </Label>
              )}
              <Button
                accessibilityLabel="Edit message"
                style={[row, { gap: 5, paddingHorizontal: 5 }]}
                onPress={() => {
                  setDraft(request);
                  setPanel(undefined);
                }}
              >
                <Icon name="pencil" color={colors.blue} size={15} />
                <Label size={14} color={colors.blue} weight="bold">
                  Edit
                </Label>
              </Button>
            </View>
            <Label size={16} weight="bold">
              {request}
            </Label>
          </View>
          <View style={{ gap: compact ? 2 : 8 }}>
            <View style={[row, { gap: 6 }]}>
              <Icon name="clip" size={17} color={colors.gold} />
              <Label weight="bold" size={15} style={{ flex: 1 }}>
                {context.length === 1 ? '1 attachment' : context.length + ' attachments'}
              </Label>
              <Button
                accessibilityLabel="Edit attachments"
                style={[row, { gap: 5, paddingHorizontal: 5 }]}
                onPress={edit}
              >
                <Icon name="pencil" color={colors.blue} size={15} />
                <Label size={14} color={colors.blue} weight="bold">
                  Edit
                </Label>
              </Button>
            </View>
            {references.map((r, i) => {
              const person = roster.find(
                (m) => m.id === r.id && (r.kind === 'suspect' || r.kind === 'recruit'),
              );
              const [heading, summary, ...details] = records[i].lines;
              const report = r.kind === 'report';
              return (
                <View
                  key={r.kind + r.id}
                  style={{
                    backgroundColor: '#ffefd1',
                    borderBottomColor: '#e6ac5b',
                    borderBottomWidth: 3,
                    borderRadius: 16,
                    padding: compact ? 10 : 13,
                    gap: compact ? 5 : 10,
                  }}
                >
                  <View style={row}>
                    {person ? (
                      <View style={{ overflow: 'hidden', borderRadius: 10 }}>
                        <CasePortrait member={person} size={compact ? 40 : 48} />
                      </View>
                    ) : (
                      <Icon
                        name={report ? 'history' : r.kind === 'memory' ? 'bookmark' : 'target'}
                        color="#94531c"
                        size={24}
                      />
                    )}
                    <View style={{ flex: 1, gap: 2 }}>
                      <Label size={16} weight="heavy" color="#172b45">
                        {report ? r.title : heading}
                      </Label>
                      {!!summary && (
                        <Label size={14} color="#475366">
                          {summary}
                        </Label>
                      )}
                    </View>
                  </View>
                  {(report || details.length > 0) && (
                    <View
                      style={{
                        borderTopColor: '#dfc69f',
                        borderTopWidth: 1,
                        paddingTop: 9,
                        gap: 7,
                      }}
                    >
                      {report ? (
                        <Label color="#26384e" size={15}>
                          {heading.slice('Report: '.length)}
                        </Label>
                      ) : (
                        details.map((text, n) => {
                          const split = text.indexOf(': ');
                          return (
                            <View key={n} style={{ gap: 2 }}>
                              {split >= 0 && (
                                <Label size={13} weight="heavy" color="#854310">
                                  {text.slice(0, split)}
                                </Label>
                              )}
                              <Label size={15} color="#26384e">
                                {split >= 0 ? text.slice(split + 2) : text}
                              </Label>
                            </View>
                          );
                        })
                      )}
                    </View>
                  )}
                  {records[i].shortened && (
                    <Label weight="bold" color="#854310" size={13}>
                      Only this excerpt will be shared.
                    </Label>
                  )}
                </View>
              );
            })}
          </View>
          {!!history.length && (
            <View style={{ gap: 6 }}>
              <Button
                accessibilityState={{ expanded: reviewHistory }}
                style={row}
                onPress={() => toggleHistory(!reviewHistory)}
              >
                <Icon name="history" color={colors.muted} size={17} />
                <Label size={14} style={{ flex: 1 }} color={colors.muted}>
                  {history.length === 1
                    ? 'Includes 1 earlier exchange'
                    : 'Includes ' + history.length + ' earlier exchanges'}
                </Label>
                <Icon name={reviewHistory ? 'up' : 'down'} size={16} />
              </Button>
              {reviewHistory &&
                history.map((h, i) => (
                  <View
                    key={i}
                    style={{
                      gap: 5,
                      borderLeftWidth: 2,
                      borderColor: colors.blue,
                      paddingLeft: 10,
                    }}
                  >
                    <Label size={14} weight="bold">
                      {h.note}
                    </Label>
                    <Label size={14} color={colors.muted}>
                      {[h.reply, h.question].filter(Boolean).join(' ')}
                    </Label>
                  </View>
                ))}
            </View>
          )}
        </ScrollView>
        <View style={{ borderTopWidth: 1, borderColor: '#35465c', paddingTop: 10, gap: 6 }}>
          {overLimit && (
            <Label color={colors.gold} size={14}>
              Choose up to 8 attachments to continue.
            </Label>
          )}
          <Button
            style={[
              row,
              center,
              { backgroundColor: colors.blue, borderRadius: 16, minHeight: 50, gap: 8 },
            ]}
            onPress={overLimit ? edit : () => approve(selection)}
          >
            <Icon name={overLimit ? 'clip' : 'send'} size={19} color={colors.ink} />
            <Label color={colors.ink} weight="heavy">
              {overLimit ? 'Edit attachments' : 'Send to Bean'}
            </Label>
          </Button>
        </View>
      </View>
    );
  }
  function reply(text: string) {
    if (!text.trim() || waiting || busy || uncertain) return;

    setDraft(text);
    fail('');
    reviewDaily(localRequest(text.trim()));
    send(text.trim());
  }
  const answer = last?.answer;
  const candidate = answer?.discovery;
  const discovered =
    candidate &&
    (cases?.createCharacter || visitorActive) &&
    !patternLead &&
    !draft &&
    !request &&
    (intent === 'General' || intent === 'Investigate') &&
    last.mode === intent &&
    !isDirection(last.note)
      ? candidate
      : undefined;
  // Bean may reword a habit that already has a file. Open that file instead of adding a copy.
  const filed = discovered && onFile(roster, discovered);
  const offer = filed ? undefined : discovered;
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
    cue('file');
    setDraft(text);
    setIntent(undefined);
    setPanel(undefined);
  }
  const listening = intent === 'Listen';
  const spacious =
    !showHistory &&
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
  const compactQuestion =
    !!question && !offer && !request && (height ?? 700) < (references.length ? 740 : (answer?.choices?.length ?? 0) >= 3 ? 680 : 540);
  const compactBrief = !!proposed && !request && !showHistory && (height ?? 700) < 700;
  const shortAnswers = compactQuestion && !!draft.trim() && !showHistory;
  const FindingsHeader = proposed ? Button : View;
  const choices = question ? [...new Set(answer?.choices?.filter(Boolean))] : [];
  return (
    <View style={{ gap: 8, height }}>
      <ScrollView
        ref={exchange}
        style={{ marginRight: -6 }}
        onContentSizeChange={(_, contentHeight) => {
          if (more && !showHistory && !waiting) {
            exchange.current?.scrollToEnd({ animated: motion });
            return;
          }
          if (!showSteps.current) return;
          showSteps.current = false;
          // Bring the brief into view without jumping past its heading on short phones.
          exchange.current?.scrollTo({ y: briefTop.current, animated: motion });
        }}
        key={thread.length + ':' + Boolean(request) + ':' + showHistory}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        contentContainerStyle={{
          gap: 10,
          paddingRight: 9,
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
            <View key={i} style={{ gap: 8, marginBottom: 6 }}>
              <View style={[row, { justifyContent: 'flex-end', gap: 4 }]}>
                {!draft && !waiting && !isDirection(note) && (
                  <Button
                    accessibilityLabel={'Clarify earlier answer ' + (i + 1)}
                    style={[center, { width: 44 }]}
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
                  </Button>
                )}
                <View
                  style={{
                    flexShrink: 1,
                    maxWidth: '86%',
                    backgroundColor: '#314f71',
                    borderRadius: 16,
                    borderBottomRightRadius: 4,
                    padding: 12,
                  }}
                >
                  <Label>{directions.get(note) ?? note}</Label>
                </View>
              </View>
              <View
                style={{
                  alignSelf: 'flex-start',
                  maxWidth: '93%',
                  backgroundColor: '#22334c',
                  padding: 12,
                  borderRadius: 16,
                  borderTopLeftRadius: 4,
                  gap: 6,
                }}
              >
                <Label color={colors.blue} size={13} weight="heavy">
                  Officer Bean
                </Label>
                <Label>{a.reply}</Label>
                {!!a.question && <Label weight="bold">{a.question}</Label>}
                {!!a.goal && (
                  <Label color={colors.gold} weight="bold">
                    {a.goal}
                  </Label>
                )}
              </View>
            </View>
          ))}
        {showHistory && !!previous.length && (
          <View style={row}>
            <View style={{ height: 1, flex: 1, backgroundColor: '#415570' }} />
            <Label size={13} color={colors.muted} weight="bold">
              Latest exchange
            </Label>
            <View style={{ height: 1, flex: 1, backgroundColor: '#415570' }} />
          </View>
        )}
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
              <MessageFade key={visibleNote} active={motion && !!request}>
                <Label numberOfLines={showHistory ? undefined : 3}>{visibleNote}</Label>
              </MessageFade>
            </View>
          )}
        <View
          style={spacious ? { alignItems: 'center', gap: 12 } : [row, { alignItems: 'flex-start' }]}
        >
          <Pondering active={waiting} motion={motion} taps={0}>
            <Officer
              size={
                spacious
                  ? waiting
                    ? 194
                    : 154
                  : compactOffer || compactBrief || compactQuestion
                    ? 48
                    : 76
              }
              motion={motion}
              thinking={waiting}
              happy={!question && !error && intent !== 'Listen'}
              reaction={offer ? 'stars' : undefined}
            />
          </Pondering>
          <View
            style={{
              flex: spacious ? undefined : 1,
              padding: compactOffer || compactBrief || compactQuestion ? 7 : 13,
              borderRadius: 18,
              borderTopLeftRadius: spacious ? 18 : 4,
              backgroundColor: waiting && spacious ? 'transparent' : '#293c59',
              gap: 8,
            }}
          >
            {waiting && (
              <View style={[row, { justifyContent: 'center' }]}>
                <Icon name="search" color={colors.blue} size={20} />
                <ThinkingNotes mode={intent ?? 'General'} />
              </View>
            )}
            {!waiting && (!compactQuestion || showHistory) && (
              <MessageFade active={motion && !error && last !== openedWith}>
                <Label
                  numberOfLines={compactOffer ? 3 : undefined}
                  size={compactOffer ? 14 : 15}
                  accessibilityLiveRegion="polite"
                >
                  {error ? error + ' Your draft is still here.' : answer?.reply}
                </Label>
              </MessageFade>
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
              {filed && (
                <Button
                  accessibilityLabel={'Open the file for ' + filed.name}
                  style={[row, { gap: 6 }]}
                  onPress={() => router.push({ pathname: '/character', params: { id: filed.id } })}
                >
                  <Icon name="search" color={colors.blue} size={16} />
                  <Label size={14} color={colors.blue} weight="bold">
                    Already on file · Open {filed.name}
                  </Label>
                </Button>
              )}
              {!offer && proposed && (
                <View
                  style={{ gap: 10 }}
                  onLayout={({ nativeEvent }) => {
                    briefTop.current = nativeEvent.layout.y;
                  }}
                >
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
                      <View
                        style={[
                          wrap,
                          {
                            justifyContent: 'space-evenly',
                            gap: 4,
                            paddingHorizontal: 6,
                            backgroundColor: '#202f46',
                            borderRadius: 14,
                          },
                        ]}
                      >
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
                            {when ? 'Schedule' : 'Save'}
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
                  style={{
                    backgroundColor: '#ffefd1',
                    borderRadius: 16,
                    borderBottomWidth: 3,
                    borderBottomColor: '#e6ac5b',
                    paddingHorizontal: 14,
                    paddingBottom: proposed && !expandClues ? 0 : 13,
                    gap: 4,
                  }}
                >
                  <FindingsHeader
                    style={[row, { gap: 7, minHeight: 44 }]}
                    {...(proposed
                      ? {
                          accessibilityState: { expanded: expandClues },
                          onPress: () => setExpandClues((v) => !v),
                        }
                      : {})}
                  >
                    {findings.length > 1 && (!proposed || expandClues) ? (
                      <Image
                        source={scenes.desk.image()}
                        accessible={false}
                        contentPosition={{ top: '69%' }}
                        style={{ width: 34, height: 34, borderRadius: 10 }}
                      />
                    ) : (
                      <Icon name="search" size={19} color="#88450b" />
                    )}
                    <Label weight="heavy" size={17} color="#172b45" style={{ flex: 1 }}>
                      Case findings
                    </Label>
                    {proposed ? (
                      <Icon name={expandClues ? 'up' : 'down'} size={16} color="#88450b" />
                    ) : (
                      <Label size={13} color="#88450b" weight="bold">
                        In your words
                      </Label>
                    )}
                  </FindingsHeader>
                  {(!proposed || expandClues) &&
                    findings.map(({ label, quote }) => (
                      <View
                        key={label}
                        style={[
                          row,
                          {
                            borderTopColor: '#dfc69f',
                            borderTopWidth: 1,
                            paddingVertical: 7,
                            columnGap: 8,
                            rowGap: 3,
                            flexWrap: 'wrap',
                          },
                        ]}
                      >
                        <Label size={13} color="#88450b" weight="bold" style={{ minWidth: 92 }}>
                          {label}
                        </Label>
                        <Label
                          size={16}
                          color="#172b45"
                          weight="bold"
                          style={{ flexBasis: 170, flexGrow: 1 }}
                        >
                          “{quote}”
                        </Label>
                      </View>
                    ))}
                </View>
              )}
              {!offer && !!question && (
                <View style={{ gap: 6 }}>
                  <View style={[row, { justifyContent: 'space-between', minHeight: 44 }]}>
                    <Button
                      onPress={() => focusReply((n) => n + 1)}
                      style={[row, { gap: 6, minHeight: 44, paddingHorizontal: 8 }]}
                    >
                      <Icon name="pencil" color={colors.blue} size={16} />
                      <Label weight="bold" size={14} color={colors.blue}>
                        {draft.trim() ? 'Edit my reply' : choices.length ? 'Type my own' : 'Type a reply'}
                      </Label>
                    </Button>
                    {!draft.trim() && (
                      <Button
                        accessibilityLabel="Skip question"
                        style={[row, { gap: 4, paddingHorizontal: 8 }]}
                        onPress={() => reply('Skip this question. Use what you know.')}
                      >
                        <Label weight="bold" size={14} color={colors.blue}>
                          Skip
                        </Label>
                        <Icon name="right" color={colors.blue} size={16} />
                      </Button>
                    )}
                  </View>
                  {choices.map((c, i) => {
                    // A choice only prepares a reply. Never replace free text or send on selection.
                    const inserted = suggestionEdit?.after === draft ? suggestionEdit : undefined;
                    const active = inserted?.choice === c;
                    const before = inserted?.before ?? draft;
                    const custom = !!before.trim();
                    const next = active ? before : custom ? before.trimEnd() + ' — ' + c : c;
                    return (
                      <Button
                        key={c}
                        accessibilityLabel={
                          (active
                            ? 'Remove from reply: '
                            : inserted
                              ? 'Switch reply to: '
                              : custom
                                ? 'Add to reply: '
                                : 'Use reply: ') + c
                        }
                        accessibilityState={{ selected: active }}
                        disabled={next.length > 5000}
                        style={[
                          row,
                          {
                            paddingHorizontal: 10,
                            paddingVertical: 7,
                            gap: 10,
                            backgroundColor: active ? '#353657' : '#243650',
                            borderWidth: 1,
                            borderColor: active ? '#c5adff' : '#334969',
                            borderRadius: 14,
                            opacity: next.length > 5000 ? 0.5 : 1,
                          },
                        ]}
                        onPress={() => {
                          setSuggestionEdit(
                            active ? undefined : { before, after: next, choice: c },
                          );
                          setDraft(next);
                        }}
                      >
                        <View
                          style={[
                            center,
                            {
                              width: 26,
                              height: 26,
                              borderRadius: 9,
                              backgroundColor: active ? '#c5adff' : '#344866',
                            },
                          ]}
                        >
                          {active ? (
                            <Icon name="check" color={colors.ink} size={16} />
                          ) : (
                            <Label size={14} weight="heavy" color="#d4c2ff">
                              {String.fromCharCode(65 + i)}
                            </Label>
                          )}
                        </View>
                        <Label style={{ flex: 1 }} size={15} weight="bold">
                          {c}
                        </Label>
                        {active || (custom && !inserted) ? (
                          <Icon name={active ? 'close' : 'plus'} size={18} color="#cdb9ff" />
                        ) : (
                          <View
                            style={{
                              width: 17,
                              height: 17,
                              borderRadius: 9,
                              borderWidth: 1.5,
                              borderColor: '#96b2d4',
                            }}
                          />
                        )}
                      </Button>
                    );
                  })}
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
                        flexBasis: 132,
                        flexGrow: 1,
                        justifyContent: 'center',
                        paddingHorizontal: 5,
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
                        flexBasis: 132,
                        flexGrow: 1,
                        justifyContent: 'center',
                        paddingHorizontal: 5,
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
        {answer && !waiting && !error && !request && !shortAnswers && (
          <>
            {!!chatError && <Label color={colors.gold}>{chatError}</Label>}
            <View
              style={[
                row,
                {
                  justifyContent: 'space-between',
                  gap: 4,
                  marginTop: 4,
                  borderTopWidth: proposed ? 1 : 0,
                  borderColor: '#314158',
                },
              ]}
            >
              {!draft ? (
                <Button
                  style={[row, { gap: 6, paddingHorizontal: 8 }]}
                  onPress={() => {
                    setMore(false);
                    confirm(false);
                    focusReply((n) => n + 1);
                    setDraft('What I meant was ');
                  }}
                >
                  <Icon name="pencil" size={17} color={colors.muted} />
                  <Label weight="bold" color={colors.muted} size={14}>
                    Clarify reply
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
                <Icon name={more ? 'up' : 'down'} size={16} color={colors.blue} />
              </Button>
            </View>
            {more && (
              <View
                style={{
                  borderRadius: 16,
                  backgroundColor: colors.ink,
                }}
              >
                {!confirmSave &&
                  (preference === undefined ? (
                    <Button
                      style={[row, center, { gap: 6 }]}
                      onPress={() =>
                        editPreference(
                          orders.preference ??
                            (last && !isDirection(last.note) && !sensitive(last.note)
                              ? last.note.slice(0, 200)
                              : ''),
                        )
                      }
                    >
                      <Icon name="bookmark" color="#78e4c7" size={16} />
                      <Label size={14} weight="bold" color="#78e4c7">
                        {orders.preference ? 'Edit saved preference' : 'Remember a preference'}
                      </Label>
                    </Button>
                  ) : (
                    <View style={{ gap: 8, padding: 12 }}>
                      <Label weight="heavy">My preference · {memoryLabel}</Label>
                      <TextInput
                        accessibilityLabel="My preference"
                        style={fieldStyle}
                        multiline
                        value={preference}
                        maxLength={200}
                        onChangeText={editPreference}
                        placeholder="e.g. No timers, please"
                        placeholderTextColor={colors.muted}
                      />
                      <Label size={14} color={colors.muted}>
                        Attach it to share with Bean. Forget it in Police Report.
                      </Label>
                      <View style={wrap}>
                        <Action
                          title="Save preference"
                          primary
                          disabled={!preference.trim() || sensitive(preference)}
                          onPress={() => {
                            setOrders((old) => ({ ...old, preference: preference.trim() }));
                            setReferences((old) =>
                              old.filter((r) => r.kind !== 'memory' || r.id !== 'preference'),
                            );
                            editPreference(undefined);
                          }}
                        />
                        <Action title="Cancel" onPress={() => editPreference(undefined)} />
                      </View>
                    </View>
                  ))}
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

                {!confirmSave && preference === undefined && (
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
                    {!visitorActive && <Button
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
                    </Button>}
                    {!draft &&
                      !!reportText &&
                      !(
                        suggestReport &&
                        reportText === last.note &&
                        !question &&
                        !task &&
                        !offer
                      ) && (
                        <Button
                          style={[center, { flex: 1.2, gap: 4, minHeight: 56 }]}
                          onPress={() => reviewReport(reportText)}
                        >
                          <Icon name="missions" size={19} color={colors.gold} />
                          <Label weight="bold" size={13} color={colors.gold}>
                            Draft report
                          </Label>
                        </Button>
                      )}
                  </View>
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
      {!waiting && !error && (
        <Composer
          onReply={reply}
          contextApproved={approved === selection}
          focusAnswer={focusRequest}
          answering={!!question}
        />
      )}
    </View>
  );
}

function LocalConversation() {
  const compact = useWindowDimensions().height < 680;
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
  const sleep = /oversleep|sleeping in|snooz/i.test(person?.habit || draft);
  const sleepChoices = ['Late night', 'Hit snooze', 'Missed alarm', 'Low energy'];
  const choices = answers.length
    ? ['One minute', 'Five minutes', 'No timer']
    : sleep
      ? sleepChoices
      : /phone|scroll|social media/i.test(person?.habit || draft)
      ? ['Notification', 'Boredom', 'Avoiding work', 'Low energy']
      : ['Too big', 'Unclear', 'Distractions', 'Low energy'];
  const clue = answers[0] || correction || report?.text || draft;
  const goal =
    selected?.title ??
    proposal?.objective ??
    (intent === 'Mission' && !person && !report
      ? draft.trim().slice(0, 400)
      : sleep && !previous && sleepChoices.includes(clue)
        ? clue === 'Late night'
          ? 'Set a reminder to wind down before bed tonight.'
          : 'Put your alarm across the room before bed.'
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
  const hints = intent === 'Investigate' || answers.length || report ? [...new Set(clues)] : [];
  const quote = person?.kind === 'jail' ? person.quote : person?.tip;
  const showQuote = preferences.humor !== 'Off' && quote && quote !== goal;
  const canChange = !asking && !!answers.length;
  return (
    <View style={{ gap: compact ? 7 : 15, paddingBottom: 12 }}>
      <View style={[row, { gap: 6 }]}>
        <Icon name="lock" color={colors.muted} size={15} />
        <Label size={13} weight="bold" color={colors.muted} style={{ flex: 1 }}>
          Local guide · No report filed
        </Label>
      </View>
      <View style={[row, { gap: 13 }]}>
        <Officer motion={false} happy={win && !listening} size={compact ? 54 : 82} />
        <View
          style={{ flex: 1, padding: compact ? 10 : 16, borderRadius: 19, backgroundColor: '#283e5c', gap: 5 }}
        >
          <View
            style={{
              position: 'absolute',
              left: -6,
              top: 34,
              width: 14,
              height: 14,
              backgroundColor: '#283e5c',
              transform: [{ rotate: '45deg' }],
            }}
          />
          <Label color="#a6cbff" size={12} weight="heavy" style={{ letterSpacing: 1.2 }}>
            OFFICER BEAN
          </Label>
          <Label weight="heavy" size={compact ? 16 : 18}>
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
          {(person || hints.length > 0 || report || canChange) && (
            <View
              style={{
                backgroundColor: '#ffedce',
                padding: compact ? 10 : 15,
                borderRadius: 18,
                borderColor: '#dca55c',
                borderBottomWidth: 4,
                gap: compact ? 5 : 12,
              }}
            >
              {person && (
                <View style={[row, { gap: 15 }]}>
                  <View
                    style={{
                      padding: 4,
                      borderRadius: 3,
                      backgroundColor: '#fffaf0',
                      borderWidth: 1,
                      borderColor: '#d7b688',
                      transform: [{ rotate: '-4deg' }],
                    }}
                  >
                    <CasePortrait member={person} size={compact ? 50 : 74} />
                    <View
                      style={{
                        position: 'absolute',
                        top: -10,
                        left: 11,
                        width: 10,
                        height: 25,
                        borderWidth: 3,
                        borderColor: '#ad6b25',
                        borderRadius: 7,
                        transform: [{ rotate: '16deg' }],
                      }}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Label weight="heavy" color="#8c4b16" size={11} style={{ letterSpacing: 1.2 }}>
                      {person.kind === 'jail' ? 'CASE FILE' : 'ACADEMY'} · {person.habit}
                    </Label>
                    <Label size={20} weight="heavy" color={colors.ink}>
                      {person.name}
                    </Label>
                    {!!showQuote && (
                      <Label color="#654735" size={15}>
                        “{quote}”
                      </Label>
                    )}
                  </View>
                </View>
              )}
              {!!report && (
                <Label color="#654735" size={14}>
                  Report · {reportLabel(report)}
                </Label>
              )}
              {(hints.length > 0 || canChange) && (
                <View
                  style={{
                    borderTopWidth: person || report ? 1 : 0,
                    borderColor: '#dfc395',
                    paddingTop: person || report ? 7 : 0,
                    gap: 4,
                  }}
                >
                  <View style={[row, { gap: 7, flexWrap: 'wrap' }]}>
                    {!!hints.length && (
                      <>
                        <Icon name="search" size={18} color="#87430a" />
                        <Label weight="heavy" color={colors.ink} style={{ flexGrow: 1 }}>
                          Clues so far
                        </Label>
                      </>
                    )}
                    {canChange && (
                      <Button style={[row, { gap: 4 }]} onPress={() => answer([])}>
                        <Icon name="pencil" color="#814414" size={15} />
                        <Label size={14} weight="bold" color="#814414">
                          Change answers
                        </Label>
                      </Button>
                    )}
                  </View>
                  <View style={wrap}>
                    {hints.map((h) => (
                      <View
                        key={h}
                        style={{
                          maxWidth: '100%',
                          borderRadius: 9,
                          backgroundColor: '#ffda93',
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                        }}
                      >
                        <Label color="#613412" weight="heavy" size={14}>
                          {h}
                        </Label>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>
          )}
          {asking ? (
            <>
              <View style={wrap}>
                {choices.map((c) => (
                  <Button
                    key={c}
                    style={[
                      center,
                      {
                        flexGrow: 1,
                        flexBasis: '46%',
                        flexDirection: 'row',
                        gap: 6,
                        borderWidth: 1,
                        borderColor: '#405d81',
                        borderRadius: 13,
                        backgroundColor: '#293f5e',
                        padding: 10,
                      },
                    ]}
                    onPress={() => submit(c)}
                  >
                    {!!answers.length && (
                      <Icon name={c === 'No timer' ? 'right' : 'history'} size={16} color={colors.gold} />
                    )}
                    <Label size={15} weight="heavy" color="#c9e0ff" style={{ flexShrink: 1 }}>
                      {c}
                    </Label>
                  </Button>
                ))}
              </View>
              {!answers.length && (
                <View style={row}>
                  <TextInput
                    value={input}
                    onChangeText={type}
                    returnKeyType="send"
                    onSubmitEditing={submitInput}
                    maxLength={200}
                    style={[fieldStyle, { flex: 1 }]}
                    accessibilityLabel="Your answer"
                    placeholder="In your own words…"
                    placeholderTextColor={colors.muted}
                  />
                  {input.trim() ? (
                    <Action title="Answer" primary onPress={submitInput} />
                  ) : (
                    <Action
                      title="Skip"
                      onPress={() =>
                        answer([...answers, ...Array<string>(questions - answers.length).fill('')])
                      }
                    />
                  )}
                </View>
              )}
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
                <Action
                  primary
                  icon="target"
                  title="Make a mission"
                  onPress={() => setIntent('Mission')}
                />
              ) : (
                <Button
                  style={[
                    row,
                    center,
                    { backgroundColor: colors.gold, minHeight: 52, borderRadius: 15, gap: 8 },
                  ]}
                  onPress={() => editPlan({ ...planFor(goal, people, proposal?.steps), minutes })}
                >
                  <Icon name="missions" color={colors.ink} size={20} />
                  <Label color={colors.ink} weight="heavy">
                    Review mission
                  </Label>
                  {!!answers[1] && (
                    <Label color={colors.ink} size={14} weight="bold">
                      · {minutes ? minutes + ' min' : 'No timer'}
                    </Label>
                  )}
                  <Icon name="right" size={17} color={colors.ink} />
                </Button>
              )}
              {answers.length < 2 && (
                <Button style={[row, center, { gap: 6 }]} onPress={() => explore(true)}>
                  <Icon name="search" size={18} color={colors.blue} />
                  <Label weight="bold" color={colors.blue}>
                    Explore further
                  </Label>
                </Button>
              )}
            </>
          )}
        </>
      )}
      {listening && (
        <View style={wrap}>
          <Action title="Make a mission" onPress={() => setIntent('Mission')} />
          <Action title="Dig deeper" onPress={() => setIntent('Investigate')} />
        </View>
      )}
    </View>
  );
}
