import { router } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { Portrait } from '@/components/art/portrait';
import { Insignia } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { useSession } from '@/features/session';
import type { Lead, Member } from '@/services/precinct';

/** A habit with enough evidence. The user decides whether it becomes a character. */
export function LeadCard({ lead, onOpen }: { lead: Lead; onOpen?: () => void }) {
  const { busy, promote, dismiss, discovered, caseFailure } = useSession();
  const kind = lead.kind === 'bad' ? 'jail' : 'academy';
  const theme = palette[kind];
  const member = discovered[lead.id];
  const loading = busy === lead.id;
  const failure = caseFailure?.id === lead.id ? caseFailure.text : '';
  if (member) return <Reveal member={member} onOpen={onOpen} />;
  return (
    <View
      style={{
        backgroundColor: theme.panel,
        borderColor: theme.accent,
        borderWidth: 1.5,
        borderRadius: 18,
        padding: 16,
        gap: 12,
      }}
    >
      <View style={row}>
        <Insignia kind={kind} size={42} />
        <View style={{ flex: 1 }}>
          <Label weight="heavy" size={18} color={theme.accent}>
            {lead.announcement}
          </Label>
          <Label weight="bold">{lead.label}</Label>
          <Label size={13} color={colors.muted}>
            Seen on {lead.days} different days
          </Label>
        </View>
      </View>
      {loading && (
        <View style={row} accessibilityLiveRegion="polite">
          <ActivityIndicator color={theme.accent} />
          <Label size={14} color={colors.muted} style={{ flex: 1 }}>
            {kind === 'jail' ? 'Sketching the suspect' : 'Fitting the uniform'}… this can take up to a
            minute.
          </Label>
        </View>
      )}
      {!!failure && (
        <Label accessibilityRole="alert" size={14} color={colors.gold}>
          {failure}
        </Label>
      )}
      {!loading && (
        <View style={row}>
          <Button
            disabled={!!busy}
            onPress={() => promote(lead.id)}
            style={[
              center,
              { flex: 1, borderRadius: 14, backgroundColor: theme.accent, opacity: busy ? 0.5 : 1 },
            ]}
          >
            <Label weight="heavy" color={colors.ink}>
              {kind === 'jail' ? 'Open the case' : 'Recruit them'}
            </Label>
          </Button>
          <Button
            disabled={!!busy}
            accessibilityHint="It can come back after three more days of evidence"
            onPress={() => dismiss(lead.id)}
            style={[center, { paddingHorizontal: 14 }]}
          >
            <Label weight="bold" size={14} color={colors.muted}>
              Not now
            </Label>
          </Button>
        </View>
      )}
    </View>
  );
}

function Reveal({ member, onOpen }: { member: Member; onOpen?: () => void }) {
  const theme = palette[member.kind];
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[center, { backgroundColor: theme.panel, borderRadius: 18, padding: 18, gap: 6 }]}
    >
      <Label size={12} weight="heavy" color={theme.accent} style={{ letterSpacing: 1.4 }}>
        {member.kind === 'jail' ? 'CASE OPENED' : 'NEW RECRUIT'}
      </Label>
      <Portrait face={member.portrait} size={120} />
      <Label weight="heavy" size={22} style={{ textAlign: 'center' }}>
        {member.name}
      </Label>
      <Label size={14} color={colors.muted} style={{ textAlign: 'center' }}>
        {member.quote}
      </Label>
      <Button
        onPress={() => {
          onOpen?.();
          router.push({ pathname: '/character', params: { id: member.id } });
        }}
        style={[
          center,
          { borderRadius: 14, backgroundColor: theme.accent, paddingHorizontal: 22, marginTop: 6 },
        ]}
      >
        <Label weight="heavy" color={colors.ink}>
          {member.kind === 'jail' ? 'View case file' : 'Meet your recruit'}
        </Label>
      </Button>
    </View>
  );
}
