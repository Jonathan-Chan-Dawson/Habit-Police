import { router } from 'expo-router';
import { Spotlight } from './update-card';
import { ActivityIndicator, View } from 'react-native';
import { useState } from 'react';
import { Icon, Insignia } from '@/components/art/symbols';
import { ConfirmDialog, Button, Label, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { useSession } from '@/features/session';
import type { Lead, Member } from '@/services/precinct';

/** A habit with enough evidence. The user decides whether it becomes a character. */
export function PatternCheck({ lead }: { lead: Lead }) {
  const { confirmPattern, busy, caseFailure } = useSession();
  const [open, toggle] = useState(false);
  const color = palette[lead.kind === 'bad' ? 'jail' : 'academy'].accent;
  return (
    <View style={{ gap: 4 }}>
      <Button style={row} onPress={() => toggle(!open)} accessibilityState={{ expanded: open }}>
        <Icon name="search" size={17} color={color} />
        <Label style={{ flex: 1 }} color={color} weight="bold" size={14}>
          {open ? 'Does this happen regularly?' : 'More than a one-off?'}
        </Label>
        <Icon name={open ? 'up' : 'down'} size={16} color={color} />
      </Button>
      {open && (
        <>
          <Label size={14}>
            Confirm a pattern to unlock a {lead.kind === 'bad' ? 'case' : 'recruit'}. No extra days
            are counted.
          </Label>
          <View style={row}>
            <Button
              disabled={!!busy}
              style={[center, { backgroundColor: color, borderRadius: 14, paddingHorizontal: 12 }]}
              onPress={() => confirmPattern(lead.id)}
            >
              <Label weight="heavy" color={colors.ink}>
                Yes, it repeats
              </Label>
            </Button>
            <Button onPress={() => toggle(false)}>
              <Label size={14}>Not sure</Label>
            </Button>
          </View>
          {caseFailure?.id === lead.id && <Label color={colors.gold}>{caseFailure.text}</Label>}
        </>
      )}
    </View>
  );
}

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
  if (lead.tracking)
    return (
      <View style={{ borderLeftWidth: 3, borderColor: theme.accent, paddingLeft: 12 }}>
        <Label weight="heavy">{lead.label}</Label>
        <Label size={13} color={colors.muted}>
          Potential {kind === 'jail' ? 'case' : 'recruit'} · {lead.days}{' '}
          {lead.days === 1 ? 'day' : 'days'} on file
        </Label>
        <PatternCheck lead={lead} />
      </View>
    );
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

  return (
    <View accessibilityLiveRegion="polite" style={[center, { gap: 12 }]}>
      <Spotlight
        member={member}
        event={member.kind === 'jail' ? 'wanted' : 'arrival'}
        motion={motion}
      />
      <Label numberOfLines={2} size={14} color={colors.muted} style={{ textAlign: 'center' }}>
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
