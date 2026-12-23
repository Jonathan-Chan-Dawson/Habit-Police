import { router } from 'expo-router';
import { View } from 'react-native';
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
      {!reply.flagged && reply.leads.length > 0 ? null : (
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
