import { View } from 'react-native';
import { Button, Label, center, row } from '@/components/ui';
import { Officer } from '@/components/art/officer';
import { MoodFace } from '@/components/mood';
import { colors, palette } from '@/constants/precinct';
import { LeadCard } from './cases/lead-card';
import { resultLabel } from './cases/mission-card';
import { UpdateCard } from './cases/update-card';
import { useSession } from './session';

export function Reply() {
  const { reply, motion, setPanel, modeLabel } = useSession();
  if (!reply) return null;
  return (
    <View style={{ gap: 15 }}>
      <View style={[center, { gap: 8 }]}>
        {!reply.flagged && <Officer motion={motion} happy size={114} />}
        <Label weight="bold" color={colors.blue} size={13}>
          {modeLabel}
        </Label>
        <Label style={{ textAlign: 'center', lineHeight: 26 }} size={19} weight="bold">
          {reply.reply}
        </Label>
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
          {!!reply.habits.length && (
            <View style={{ gap: 10 }}>
              <Label size={13} weight="bold" color={colors.muted}>
                Evidence filed
              </Label>
              {reply.habits.map((h) => {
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
                  </View>
                );
              })}
            </View>
          )}
        </>
      )}
      <Button
        style={[center, { backgroundColor: palette.hq.accent, minHeight: 52, borderRadius: 16 }]}
        onPress={() => setPanel('Police Report')}
      >
        <Label color={colors.ink} weight="heavy">
          View Police Report
        </Label>
      </Button>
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
        <View key={r.id} style={{ borderTopWidth: 1, borderColor: colors.line, paddingTop: 14, gap: 9 }}>
          <View style={row}>
            <MoodFace value={r.mood} />
            <Label size={13} color={colors.muted}>
              Mood {r.mood}/5
            </Label>
            <Label size={13} style={{ flex: 1, textAlign: 'right' }} color={colors.muted}>
              {new Date(r.createdAt).toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </Label>
          </View>
          <Label weight="bold">{r.text}</Label>
          <View style={{ borderLeftWidth: 3, borderColor: colors.blue, paddingLeft: 12, gap: 3 }}>
            <Label size={13} color={colors.blue} weight="bold">
              Officer Bean{connected ? '' : r.visitor ? ' · xKiro AI' : ' · Demo'}
            </Label>
            <Label size={15}>{r.reply}</Label>
          </View>
        </View>
      ))}
    </View>
  );
}
