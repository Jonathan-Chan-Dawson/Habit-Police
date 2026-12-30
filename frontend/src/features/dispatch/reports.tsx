import { reportLabel } from '@/services/precinct';
import { trace } from '@/services/trace';
import { addReference, type Mission, type Report } from '@/services/precinct';
import { Icon } from '@/components/art/symbols';
import { useState } from 'react';
import { Action } from '../missions/mission-editor';
import { observations, strategyRecord } from '@/services/guidance';
import { memberRef, replayPlan, tally } from '@/services/attempt';
import { router } from 'expo-router';
import { useRevealScale } from '../academy/rank';
import { Animated } from 'react-native';
import { View } from '@/components/themed';
import { ConfirmDialog, Button, Label, center, row } from '@/components/ui';
import { Officer } from '@/components/art/officer';
import { MoodFace } from '@/components/mood';
import { colors, palette } from '@/constants/precinct';
import { habitIndex, habits } from '../characters/habits';
import { DiscoveryOffer, LeadCard, PatternCheck } from '../characters/lead-card';
import { Recovery } from '../missions/recovery';
import { resultLabel, verdict } from '../missions/mission-outcome';
import { UpdateCard } from '../characters/update-card';
import { useSession } from '../session';

function CountReport({ report }: { report: Report }) {
  const { countReport, busy, caseFailure, draft, uncertain } = useSession();
  if (report.counted !== false || report.flagged || !countReport) return null;
  return (
    <View style={{ gap: 6, padding: 12, backgroundColor: '#233550', borderRadius: 14 }}>
      <Label size={14}>Saved for reference. No progress changed.</Label>
      {draft || uncertain ? (
        <Label size={14}>Finish your HQ draft first.</Label>
      ) : (
        <Action
          title={busy === report.id ? 'Reviewing…' : 'Count this as a report'}
          disabled={!!busy}
          onPress={() => {
            router.navigate('/');
            countReport(report.id);
          }}
        />
      )}
      {caseFailure?.id === report.id && <Label color={colors.gold}>{caseFailure.text}</Label>}
    </View>
  );
}

export function Reply() {
  const [showTrace, toggleTrace] = useState(false);
  const {
    reply,
    motion,
    appearance,
    setPanel,
    modeLabel,
    dismissOffer,
    data,
    roster,
    connected,
    setDraft,
    setIntent,
    setReferences,
  } = useSession();
  const scale = useRevealScale(motion && !reply?.flagged);
  if (!reply) return null;
  const offer = reply.offers?.[0];
  const recruit = offer?.kind === 'good';
  const preset = offer && habits[habitIndex(offer.habit)];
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
  // An old open recovery case is not a new jailbreak.
  const escaped = !reply.flagged && reply.updates.some((u) => u.event === 'jailbreak');
  const alarm = escaped && !appearance.minimal && motion;
  const quietUpdate = (appearance.minimal || !motion) && reply.updates.length > 0;
  const celebrate =
    !!reply.leads.length ||
    reply.updates.some((u) => u.event !== 'jailbreak') ||
    reply.missionsDone.some((m) => m.result === 'worked');
  return (
    <View style={{ gap: 10 }}>
      <View style={[row, { gap: 12, alignItems: 'flex-start' }]}>
        {!reply.flagged && !quietUpdate && (
          <Animated.View style={{ transform: [{ scale }] }}>
            <Officer
              motion={motion}
              happy={celebrate}
              reaction={escaped ? 'startled' : celebrate ? 'stars' : undefined}
              size={celebrate || escaped ? 112 : 88}
            />
          </Animated.View>
        )}
        <View
          style={{
            flex: 1,
            gap: 5,
            backgroundColor: alarm ? '#572036' : '#293c59',
            borderRadius: 18,
            borderTopLeftRadius: quietUpdate ? 18 : 4,
            padding: 14,
          }}
        >
          <Label weight="bold" color={alarm ? '#ff9aaa' : colors.blue} size={12}>
            {alarm ? 'Officer Bean · Dispatch' : connected ? 'Officer Bean · HQ' : modeLabel}
          </Label>
          <Label style={{ lineHeight: 22 }} size={16}>
            {escaped
              ? alarm
                ? 'A familiar face is back! Your case history is saved. Let’s regroup.'
                : 'Your history is saved. You can try a new plan whenever you’re ready.'
              : reply.reply}
          </Label>
        </View>
      </View>
      {!reply.flagged && (
        <>
          {!!reply.offers && reply.offers.length > 1 && (
            <Label weight="heavy" color={colors.gold}>{reply.offers.length} possible leads</Label>
          )}
          {offer && <DiscoveryOffer
            compact={false}
            onDismiss={() => dismissOffer(offer.habit)}
            offer={{
              kind: recruit ? 'recruit' : 'suspect', habit: offer.habit, quote: offer.quote,
              frequency: '', name: preset?.[recruit ? 5 : 3] ?? (recruit ? 'Agent Spark' : 'The Phantom'),
              portrait_key: recruit ? /read|book/i.test(offer.habit) ? 'books' : 'focus'
                : /sleep|snooz/i.test(offer.habit) ? 'snooze' : /scroll|phone/i.test(offer.habit) ? 'scroll' : 'later',
            }} />}
          {original && <CountReport report={original} />}
          {possible?.kind === 'jail' && !reply.updates.some((u) => u.member.id === possible.id) && (
            <Recovery suspect={possible} reportId={reply.id} />
          )}
          {reply.updates.length + reply.leads.length > 1 && (
            <Label weight="heavy" color={colors.gold}>
              {reply.updates.length + reply.leads.length} developments
            </Label>
          )}
          {reply.leads.map((lead) => (
            <LeadCard key={lead.id} lead={lead} onOpen={() => setPanel(undefined)} />
          ))}
          {reply.updates.map((update) =>
            update.event === 'jailbreak' && update.member.kind === 'jail' ? (
              <View key={update.member.id} style={{ gap: 8 }}>
                <UpdateCard update={update} motion={motion} />
                <Recovery notification suspect={update.member} />
              </View>
            ) : (
              <UpdateCard key={update.member.id + update.event} update={update} motion={motion} />
            ),
          )}
          {reply.missionsDone.map((m) => (
            <View key={m.id} style={{ backgroundColor: '#0003', borderRadius: 16, padding: 14 }}>
              <Label
                size={13}
                weight="heavy"
                color={m.result ? verdict[m.result].color : colors.gold}
              >
                {resultLabel(m.result)}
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
                const pendingLead = data?.leads.find((l) => l.tracking && l.id === h.leadId);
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
                    {pendingLead && <PatternCheck lead={pendingLead} />}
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
      {!reply.flagged && !!reply.habits.length && (
        <>
          <Button
            style={row}
            accessibilityState={{ expanded: showTrace }}
            onPress={() => toggleTrace(!showTrace)}
          >
            <Icon name={showTrace ? 'up' : 'down'} size={15} color={colors.blue} />
            <Label color={colors.blue} weight="bold" size={14}>
              How Bean got here
            </Label>
          </Button>
          {showTrace &&
            trace(reply, roster).map((item) => (
              <View key={item.id} style={{ gap: 4 }}>
                {item.steps.map((step) => (
                  <Label key={step.label} size={14}>
                    {step.label} · {step.text}
                  </Label>
                ))}
              </View>
            ))}
        </>
      )}
      {reply.followUp && !reply.flagged && !reply.leads.length && !reply.updates.length && (
        <Label weight="bold">{reply.followUp}</Label>
      )}
      {!possible &&
        original &&
        !offer &&
        !reply.flagged &&
        !reply.leads.length &&
        !reply.updates.length && (
          <View style={[row, { gap: 6 }]}>
            {(['Investigate', 'Mission'] as const).map((mode) => (
              <Button
                key={mode}
                style={[
                  row,
                  center,
                  { flex: 1, gap: 5, borderRadius: 14, backgroundColor: '#ffffff0d' },
                ]}
                onPress={() => {
                  const matches = roster.filter(
                    (m) => m.leadId && reply.habits.some((h) => h.leadId === m.leadId),
                  );
                  setReferences([
                    {
                      kind: 'report',
                      id: original.id,
                      title: 'Latest report',
                      preview: original.text,
                    },
                    ...matches.slice(0, 7).map(memberRef),
                  ]);
                  setIntent(mode);
                  setDraft(
                    mode === 'Mission'
                      ? 'Plan a mission based on this report.'
                      : reply.followUp
                        ? 'Help me explore this question: ' + reply.followUp
                        : 'Ask me a follow-up about this report.',
                  );
                  setPanel('Conversation');
                }}
              >
                <Icon
                  name={mode === 'Mission' ? 'target' : 'search'}
                  size={16}
                  color={colors.blue}
                />
                <Label size={14} style={{ flexShrink: 1 }} weight="bold" color={colors.blue}>
                  {mode === 'Mission' ? 'Make a mission' : 'Investigate'}
                </Label>
              </Button>
            ))}
          </View>
        )}
      {escaped || reply.flagged || reply.leads.length > 0 ? null : (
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
        {r.mood !== null && <MoodFace value={r.mood} />}
        <Label color={colors.ink} size={14} style={{ flex: 1 }}>
          {r.mood !== null ? 'Mood ' + r.mood + '/5 · ' : ''}
          {reportLabel(r)}
        </Label>
      </View>
      <Label weight="bold" color={colors.ink}>
        {r.text}
      </Label>
      <View style={{ borderLeftWidth: 3, borderColor: colors.blue, paddingLeft: 12, gap: 3 }}>
        <Label size={13} color="#29539d" weight="bold">
          {r.visitor ? 'xKiro · Session only' : 'Officer Bean'}
        </Label>
        <Label size={15} color={colors.ink}>
          {r.reply}
        </Label>
      </View>
      <CountReport report={r} />
      {!r.visitor && !r.flagged && (
        <Button
          disabled={!!pending || !!uncertain}
          onPress={() => {
            setReferences((old) =>
              addReference(old, {
                kind: 'report',
                id: r.id,
                title: reportLabel(r),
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
function Strategies({ attempts }: { attempts: Mission[] }) {
  const [expanded, setExpanded] = useState(false);
  const { roster, editPlan } = useSession();
  // Only collapse matching replays. Different teams, outcomes and notes stay separate.
  const groups = new Map<string, { mission: Mission; count: number }>();
  for (const m of attempts) {
    const plan = m.plan ?? m.local?.plan;
    const key = JSON.stringify([
      m.title,
      m.memberId,
      m.result,
      m.minutes,
      m.plan?.people ?? m.local?.plan.people.map((person) => person.id),
      plan?.name,
      plan?.steps,
      plan?.purpose,
      plan?.resource,
      plan?.effort,
      m.local?.note,
    ]);
    const match = groups.get(key);
    if (match) match.count++;
    else groups.set(key, { mission: m, count: 1 });
  }
  const rows = [...groups.values()];
  return (
    <View style={{ gap: 8 }}>
      <View style={[row, { gap: 7 }]}>
        <Icon name="target" color="#79e4ca" size={19} />
        <Label weight="heavy" size={17} style={{ flex: 1 }}>
          Strategy history
        </Label>
        {rows.length > 1 && (
          <Button
            style={[row, { gap: 4 }]}
            accessibilityState={{ expanded }}
            onPress={() => setExpanded(!expanded)}
          >
            <Label weight="bold" size={14} color={colors.blue}>
              {expanded ? 'Show less' : 'All ' + rows.length}
            </Label>
            <Icon name={expanded ? 'up' : 'down'} size={16} color={colors.blue} />
          </Button>
        )}
      </View>
      {rows.slice(0, expanded ? undefined : 1).map(({ mission: m, count }) => {
        const rating = strategyRecord(m, attempts);
        const tone = m.result
          ? verdict[m.result]
          : { icon: 'history' as const, color: colors.muted };
        return (
          <View
            key={m.id}
            style={{
              backgroundColor: palette.hq.panel,
              borderRadius: 15,
              paddingHorizontal: 14,
              paddingTop: 12,
              paddingBottom: 5,
              gap: 5,
            }}
          >
            <View style={[row, { gap: 6 }]}>
              <Icon name={tone.icon} color={tone.color} size={17} />
              <Label weight="heavy" color={tone.color} size={14}>
                {m.result ? resultLabel(m.result) : 'Unrated'}
                {count > 1 ? ' · ' + count + ' times' : ''}
              </Label>
            </View>
            <Label weight="bold" size={16}>
              {m.title}
            </Label>
            {!!rating && count === 1 && (
              <Label size={14} color={colors.muted}>
                {rating}
              </Label>
            )}
            {!!m.local?.note && (
              <Label color={colors.muted} size={14}>
                {m.local.note}
              </Label>
            )}
            <Button
              style={[row, { alignSelf: 'flex-start', gap: 6 }]}
              onPress={() => editPlan(replayPlan(m, roster))}
            >
              <Icon name="history" size={16} color={colors.blue} />
              <Label color={colors.blue} size={14} weight="heavy">
                Plan a replay
              </Label>
            </Button>
          </View>
        );
      })}
    </View>
  );
}

export function ReportHistory() {
  const {
    testDays,
    data,
    modeLabel,
    connected,
    missions,
    orders,
    setOrders,
    setPanel,
    reviews,
    setReviews,
    memoryLabel,
    draft,
    references,
    setDraft,
    setReferences,
    setIntent,
  } = useSession();
  const [archive, expand] = useState(false);
  const [shown, show] = useState(25);
  const [selected, select] = useState<string>();
  const [forget, confirm] = useState<string>();
  const reports = [...new Map(data?.reports.map((r) => [r.id, r])).values()];
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() + testDays - 6);
  const end = new Date(cutoff);
  end.setDate(end.getDate() + 7);
  const dayOf = (r: Report) => new Date(r.day ? r.day + 'T12:00:00' : r.createdAt);
  const recent = reports.filter(
    (r) => !r.visitor && !r.flagged && r.counted !== false && dayOf(r) >= cutoff && dayOf(r) < end,
  );
  const days = new Set(recent.map((r) => dayOf(r).toDateString()));
  const { done } = tally(missions);

  const corrections = Object.entries(reviews).filter(([, v]) => v.correction);
  return (
    <View style={{ gap: 15, paddingBottom: 18 }}>
      <View
        style={{
          borderRadius: 18,
          backgroundColor: '#fff0d3',
          borderBottomWidth: 4,
          borderColor: '#dfae63',
          padding: recent.length ? 15 : 12,
          gap: recent.length ? 10 : 4,
        }}
      >
        <View style={row}>
          <Icon name="missions" color="#904811" size={18} />
          <Label color="#904811" weight="heavy" size={12} style={{ letterSpacing: 1 }}>
            FILED REPORTS · LAST 7 DAYS
          </Label>
        </View>
        <View style={[row, { gap: 8 }]}>
          <Label weight="heavy" size={recent.length ? 21 : 17} color="#23334b" style={{ flex: 1 }}>
            {!recent.length
              ? 'No reports filed'
              : recent.length === 1
                ? '1 report'
                : recent.length +
                  ' reports across ' +
                  days.size +
                  (days.size === 1 ? ' day' : ' days')}
          </Label>
          {!recent.length && (
            <Button
              style={[
                row,
                { gap: 4, paddingHorizontal: 10, borderRadius: 12, backgroundColor: '#f5dba9' },
              ]}
              onPress={() => {
                setPanel(undefined);
                router.navigate('/');
              }}
            >
              <Icon name="hq" size={17} color="#784411" />
              <Label weight="heavy" size={14} color="#62380f">
                Go to HQ
              </Label>
            </Button>
          )}
        </View>
        {recent.length ? (
          <View style={[row, { gap: 5 }]}>
            {Array.from({ length: 7 }, (_, i) => {
              const d = new Date(cutoff);
              d.setDate(d.getDate() + i);
              return (
                <View key={i} style={{ flex: 1, gap: 6 }}>
                  <View
                    style={[
                      center,
                      {
                        width: 29,
                        height: 29,
                        alignSelf: 'center',
                        backgroundColor: days.has(d.toDateString()) ? '#166857' : '#f3dfba',
                        borderRadius: 15,
                      },
                    ]}
                  >
                    {days.has(d.toDateString()) ? (
                      <Icon name="check" size={17} color="#fff" />
                    ) : (
                      <Label color="#745331" size={13} weight="bold">
                        {d.getDate()}
                      </Label>
                    )}
                  </View>
                  <Label style={{ textAlign: 'center' }} size={12} color="#745331">
                    {d.toLocaleDateString(undefined, { weekday: 'narrow' })}
                  </Label>
                </View>
              );
            })}
          </View>
        ) : null}
        {recent.length > 0 && !draft && !references.length && (
          <Action
            primary
            icon="ask"
            title="Ask Bean about my week"
            onPress={() => {
              setReferences(
                recent.slice(0, 3).map((r) => ({
                  kind: 'report',
                  id: r.id,
                  title: reportLabel(r),
                  preview: r.text,
                })),
              );
              setDraft('What stands out in these check-ins? Suggest one small experiment.');
              setIntent('General');
              router.navigate('/');
              setPanel('Conversation');
            }}
          />
        )}
      </View>
      {!!done.length && <Strategies attempts={done} />}
      {!!(corrections.length || Object.keys(orders).length) && (
        <Label weight="heavy" size={18}>
          Bean remembers · {memoryLabel}
        </Label>
      )}
      {corrections.map(([key, v]) => (
        <View key={key} style={{ gap: 6 }}>
          <Label>Correction · {v.correction}</Label>
          <Action title="Forget correction" onPress={() => confirm(key)} />
          {forget === key && (
            <ConfirmDialog
              title="Forget this correction?"
              detail="Original reports stay on file."
              action="Forget"
              cancel="Keep"
              onCancel={() => confirm(undefined)}
              onConfirm={() => {
                setReviews((old) => {
                  const next = { ...old };
                  delete next[key];
                  return next;
                });
                confirm(undefined);
              }}
            />
          )}
        </View>
      ))}
      {Object.entries(orders).map(([id, value]) => (
        <View
          key={id}
          style={{ borderLeftWidth: 3, borderColor: colors.gold, paddingLeft: 12, gap: 6 }}
        >
          <Label color={colors.gold} weight="heavy" size={14}>
            {id === 'preference' ? 'My preference' : 'Standing order'}
          </Label>
          <Label>{value}</Label>
          <Action title="Forget" onPress={() => confirm(id)} />
          {forget === id && (
            <ConfirmDialog
              title={id === 'preference' ? 'Forget this preference?' : 'Remove this order?'}
              detail={
                id === 'preference'
                  ? 'Your chats stay unchanged.'
                  : 'The original mission attempt stays on file.'
              }
              action="Forget"
              cancel="Keep"
              onCancel={() => confirm(undefined)}
              onConfirm={() => {
                setReferences((old) => old.filter((r) => r.kind !== 'memory' || r.id !== id));
                setOrders((old) => {
                  const next = { ...old };
                  delete next[id];
                  return next;
                });
                confirm(undefined);
              }}
            />
          )}
        </View>
      ))}
      {!!reports.length && (
        <View style={{ gap: 8 }}>
          <View
            style={[row, { gap: 7, paddingTop: 6, borderTopWidth: 1, borderColor: colors.line }]}
          >
            <Icon name="history" size={19} color={colors.blue} />
            <Label weight="heavy" size={17} style={{ flex: 1 }}>
              Original entries
            </Label>
            {reports.length > 1 && (
              <Button
                accessibilityLabel={
                  archive ? 'Show latest entry' : 'Show all ' + reports.length + ' original entries'
                }
                style={[row, { gap: 4 }]}
                accessibilityState={{ expanded: archive }}
                onPress={() => expand(!archive)}
              >
                <Label color={colors.blue} weight="bold" size={14}>
                  {archive ? 'Latest only' : 'All ' + reports.length}
                </Label>
                <Icon name={archive ? 'up' : 'down'} size={16} color={colors.blue} />
              </Button>
            )}
          </View>
          {reports.slice(0, archive ? shown : 1).map((r, i) =>
            i === 0 && !r.flagged ? (
              <Original key={r.id} report={r} />
            ) : (
              <View key={r.id}>
                <Button
                  accessibilityState={{ expanded: selected === r.id }}
                  onPress={() => select(selected === r.id ? undefined : r.id)}
                  style={row}
                >
                  {!r.flagged && r.mood !== null && <MoodFace value={r.mood} />}
                  <View style={{ flex: 1, paddingVertical: 8, gap: 3 }}>
                    <Label size={14} weight="bold" color={colors.blue}>
                      {reportLabel(r)}
                    </Label>
                    {!r.flagged && selected !== r.id && (
                      <Label numberOfLines={1} size={14}>
                        {r.text}
                      </Label>
                    )}
                  </View>
                  <Icon name={selected === r.id ? 'up' : 'down'} color={colors.blue} size={16} />
                </Button>
                {selected === r.id && <Original report={r} />}
              </View>
            ),
          )}
          {archive && shown < reports.length && (
            <Action title={'Show more · ' + (reports.length - shown) + ' remaining'} onPress={() => show((n) => n + 25)} />
          )}
        </View>
      )}
      {!connected && <Label color={colors.muted} size={12}>{modeLabel}</Label>}
    </View>
  );
}
