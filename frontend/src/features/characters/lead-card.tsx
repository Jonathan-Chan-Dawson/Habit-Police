import { router } from 'expo-router';
import { useRevealScale } from '../academy/rank';
import { ActivityIndicator, Animated, View } from 'react-native';
import { Identity } from './identity';
import { useState } from 'react';
import { Icon, Insignia } from '@/components/art/symbols';
import { ConfirmDialog, Button, Label, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { useSession } from '@/features/session';
import type { Lead, Member } from '@/services/precinct';

/** A habit with enough evidence. The user decides whether it becomes a character. */
export function LeadCard({ lead, onOpen }: { lead: Lead; onOpen?: () => void }) {
  const [expanded, expand] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const { busy, promote, dismiss, discovered, caseFailure, reply, panel } = useSession();
  const kind = lead.kind === 'bad' ? 'jail' : 'academy';
  const theme = palette[kind];
  const member = discovered[lead.id];
  const clue =
    panel === 'Reaction' ? reply?.habits.find((h) => h.leadId === lead.id)?.quote : undefined;
  const loading = busy === lead.id;
  const failure = caseFailure?.id === lead.id ? caseFailure.text : '';
  if (member) return <Reveal member={member} onOpen={onOpen} />;
  return (
    <View
      style={{
        backgroundColor: theme.panel,
        borderColor: theme.accent + '45',
        borderWidth: 1,
        borderRadius: 18,
        padding: 12,
        gap: 8,
      }}
    >
      <View style={row}>
        <Insignia kind={kind} size={42} />
        <View style={{ flex: 1 }}>
          <Label weight="heavy" size={12} style={{ letterSpacing: 1 }} color={theme.accent}>
            {lead.announcement.replace('!', '').toUpperCase()}
          </Label>
          <Label weight="heavy" size={17}>
            {lead.label}
          </Label>
          <Label size={13} color={colors.muted}>
            {lead.count} {lead.count === 1 ? 'clue' : 'clues'} · {lead.days}{' '}
            {lead.days === 1 ? 'day' : 'days'}
          </Label>
        </View>
        {clue && (
          <Button
            accessibilityLabel="Show evidence"
            accessibilityState={{ expanded }}
            style={[center, { width: 44 }]}
            onPress={() => expand(!expanded)}
          >
            <Icon name={expanded ? 'up' : 'down'} size={18} color={colors.muted} />
          </Button>
        )}
      </View>
      {expanded && clue && (
        <Label size={14} color={colors.muted}>
          “{clue}”
        </Label>
      )}
      {loading && (
        <View style={row} accessibilityLiveRegion="polite">
          <ActivityIndicator color={theme.accent} />
          <Label size={14} color={colors.muted} style={{ flex: 1 }}>
            {kind === 'jail' ? 'Sketching the suspect' : 'Fitting the uniform'}… this can take up to
            a minute.
          </Label>
        </View>
      )}
      {!!failure && (
        <Label accessibilityRole="alert" size={14} color={colors.gold}>
          {failure}
        </Label>
      )}
      {confirm && (
        <ConfirmDialog
          title="Dismiss this lead?"
          detail="New evidence can bring it back."
          action="Dismiss"
          icon="close"
          disabled={!!busy}
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            setConfirm(false);
            dismiss(lead.id);
          }}
        />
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
            accessibilityLabel="Dismiss lead"
            onPress={() => setConfirm(!confirm)}
            style={[center, { paddingHorizontal: 14 }]}
          >
            <Label weight="bold" size={14} color={colors.muted}>
              Dismiss
            </Label>
          </Button>
        </View>
      )}
    </View>
  );
}

export function Reveal({ member, onOpen }: { member: Member; onOpen?: () => void }) {
  const theme = palette[member.kind];
  const { motion } = useSession();
  const scale = useRevealScale(motion);
  return (
    <View accessibilityLiveRegion="polite" style={[center, { gap: 12 }]}>
      <Animated.View style={{ width: '100%', transform: [{ scale }] }}>
        <Identity member={member} compact />
      </Animated.View>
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
