import { trace } from '@/services/trace';
import { memberRef } from '../hq/composer';
import { addReference, type Mission, type Report } from '@/services/precinct';
import { Icon } from '@/components/art/symbols';
import { useState } from 'react';
import { Action } from '../missions/mission-editor';
import { observations } from '@/services/guidance';
import { tally } from '@/services/attempt';
import { router } from 'expo-router';
import { useRevealScale } from '../academy/rank';
import { Animated, View } from 'react-native';
import { ConfirmDialog, Button, Label, center, row } from '@/components/ui';
import { Officer } from '@/components/art/officer';
import { MoodFace } from '@/components/mood';
import { colors, palette } from '@/constants/precinct';
import { LeadCard, PatternCheck } from '../characters/lead-card';
import { Recovery, replayPlan, resultLabel, verdict } from '../missions/mission-card';
import { UpdateCard } from '../characters/update-card';
import { useSession } from '../session';

function CountReport({ report }: { report: Report }) {
  const { countReport, busy, caseFailure, draft, uncertain } = useSession();
  if (report.counted !== false || report.flagged || !countReport) return null;
  return (
    <View style={{ gap: 6, padding: 12, backgroundColor: '#233550', borderRadius: 14 }}>
      <Label size={14}>Filed as a question. No progress changed.</Label>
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
    setPanel,
    modeLabel,
    data,
    roster,
    connected,
    setDraft,
    setIntent,
    setReferences,
  } = useSession();
  const scale = useRevealScale(motion && !reply?.flagged);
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
  // An old open recovery case is not a new jailbreak.
  const escaped = !reply.flagged && reply.updates.some((u) => u.event === 'jailbreak');
  const celebrate =
    !!reply.leads.length ||
    reply.updates.some((u) => u.event !== 'jailbreak') ||
    reply.missionsDone.some((m) => m.result === 'worked');
  return (
    <View style={{ gap: 10 }}>
      <View style={[row, { gap: 12, alignItems: 'flex-start' }]}>
        {!reply.flagged && (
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
            backgroundColor: escaped && !reply.flagged ? '#572036' : '#293c59',
            borderRadius: 18,
            borderTopLeftRadius: 4,
            padding: 14,
          }}
        >
          <Label weight="bold" color={escaped ? '#ff9aaa' : colors.blue} size={12}>
            {escaped ? 'Officer Bean · Dispatch' : connected ? 'Officer Bean · HQ' : modeLabel}
          </Label>
          <Label style={{ lineHeight: 22 }} size={16}>
            {escaped && !reply.flagged
              ? 'A familiar face is back! Your earlier wins are safe. Let’s regroup.'
              : reply.reply}
          </Label>
        </View>
      </View>
      {!reply.flagged && (
        <>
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
        !original.visitor &&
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
          {new Date(r.createdAt).toLocaleString()}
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
      <CountReport report={r} />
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
function StrategyGroup({ title, attempts }: { title: string; attempts: Mission[] }) {
  const [expanded, setExpanded] = useState(false);
  const { roster, editPlan } = useSession();
  if (!attempts.length) return null;
  return (
    <View style={{ gap: 5 }}>
      <Button
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((value) => !value)}
        style={[row, { minHeight: 44 }]}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Label weight="bold" color={colors.gold}>
            {title.toUpperCase()} · {attempts.length}
          </Label>
        </View>
        <Icon name={expanded ? 'up' : 'down'} size={16} color={colors.gold} />
      </Button>
      {expanded && (
        <View style={{ paddingLeft: 12, gap: 10 }}>
          {attempts.length ? (
            attempts.map((attempt) => (
              <View
                key={attempt.id}
                style={{ padding: 14, gap: 8, borderRadius: 16, backgroundColor: palette.hq.panel }}
              >
                <Label weight="heavy" color={colors.gold} size={13}>
                  {title.toUpperCase()}
                </Label>
                <Label weight="bold" size={18}>
                  {attempt.title}
                </Label>
                {!!attempt.local?.note && (
                  <Label color={colors.muted} size={14}>
                    {attempt.local.note}
                  </Label>
                )}
                <Action
                  title="Review a replay"
                  onPress={() => editPlan(replayPlan(attempt, roster))}
                />
              </View>
            ))
          ) : (
            <Label color={colors.muted} size={13}>
              No attempts in this group yet.
            </Label>
          )}
        </View>
      )}
    </View>
  );
}

export function ReportHistory({ compact = false }: { compact?: boolean }) {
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
    draft,
    references,
    setDraft,
    setReferences,
    setIntent,
  } = useSession();
  const [archive, expand] = useState(false);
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
  const { done, worked, rated, partly, missed, unrated } = tally(missions);

  const corrections = Object.values(reviews).filter((v) => v.correction);
  if (compact) {
    return (
      <View style={{ gap: 10, paddingBottom: 12 }}>
        <Label weight="heavy" size={19}>
          Recent reports
        </Label>
        <Label color={colors.muted} size={13}>
          {modeLabel} · {reports.length} entries
        </Label>
        {!reports.length && (
          <Label color={colors.muted}>No reports yet. Send a check-in from HQ.</Label>
        )}
        {reports.slice(0, 3).map((report) => (
          <View key={report.id} style={{ gap: 8 }}>
            <Button
              accessibilityState={{ expanded: selected === report.id }}
              style={[row, { paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.line }]}
              onPress={() => select(selected === report.id ? undefined : report.id)}
            >
              {report.mood !== null && <MoodFace value={report.mood} />}
              <View style={{ flex: 1, gap: 3 }}>
                <Label weight="bold" size={13} color={colors.gold}>
                  {new Date(report.createdAt).toLocaleString()}
                </Label>
                <Label size={14} numberOfLines={2}>
                  {report.text}
                </Label>
              </View>
              <Icon name={selected === report.id ? 'up' : 'down'} size={17} />
            </Button>
            {selected === report.id && <Original report={report} />}
          </View>
        ))}
        {reports.length > 3 && (
          <Label size={13} color={colors.muted}>
            Expand to see all reports and summaries.
          </Label>
        )}
      </View>
    );
  }
  return (
    <View style={{ gap: 14, paddingBottom: 18 }}>
      <View
        style={{
          borderRadius: 18,
          backgroundColor: '#fff0d3',
          borderBottomWidth: 4,
          borderColor: '#dfae63',
          padding: 15,
          gap: 10,
        }}
      >
        <View style={row}>
          <Icon name="missions" color="#904811" size={18} />
          <Label color="#904811" weight="heavy" size={12} style={{ letterSpacing: 1 }}>
            FIELD NOTES · LAST 7 DAYS
          </Label>
        </View>
        <Label weight="heavy" size={21} color="#23334b">
          {recent.length
            ? recent.length +
              ' ' +
              (recent.length === 1 ? 'report' : 'reports') +
              ' on ' +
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
        ) : (
          <Action
            primary
            title="Go to HQ"
            onPress={() => {
              setPanel(undefined);
              router.navigate('/');
            }}
          />
        )}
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
                  title: new Date(r.createdAt).toLocaleDateString(),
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
      {!!done.length && (
        <>
          <View style={row}>
            <Icon name="target" size={19} color="#79e4ca" />
            <Label weight="heavy" size={18}>
              Strategy history
            </Label>
          </View>
          <Label size={14} color={colors.muted}>
            {rated ? worked + ' of ' + rated + ' rated helpful' : 'No ratings yet'}
            {partly ? ' · ' + partly + ' partly' : ''}
            {missed ? ' · ' + missed + ' didn’t help' : ''}
            {unrated ? ' · ' + unrated + ' unrated' : ''}
          </Label>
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
          <Action title="Forget" onPress={() => confirm(id)} />
          {forget === id && (
            <ConfirmDialog
              title="Remove this order?"
              detail="The original mission attempt stays on file."
              action="Remove order"
              cancel="Keep"
              onCancel={() => confirm(undefined)}
              onConfirm={() => {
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
      {archive && reports.map((r) => <Original key={r.id} report={r} />)}
      <Label color={colors.muted} size={12}>
        {connected ? 'Latest 50 reports' : modeLabel}
      </Label>
    </View>
  );
}
