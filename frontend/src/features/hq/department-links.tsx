import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { View } from '@/components/themed';
import { Icon, Insignia } from '@/components/art/symbols';
import { Button, Label, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { CasePortrait, departmentName } from '../characters/identity';
import { useSession } from '../session';

export function DepartmentLinks() {
  const { onDuty, appearance, pins, shift } = useSession();
  const [preview, show] = useState<'jail' | 'academy'>();
  useFocusEffect(useCallback(() => () => show(undefined), []));
  const open = (group: 'jail' | 'academy') => {
    show(undefined);
    router.navigate({ pathname: '/habits', params: { group } });
  };
  const recorded = new Set(shift.recorded.map(m => m.id));
  const priority = (id: string) => (pins.includes(id) ? 0 : 2) + Number(recorded.has(id));
  const members = onDuty.filter(m => m.kind === preview).sort((a, b) => priority(a.id) - priority(b.id));
  const { width, height, fontScale } = useWindowDimensions();
  const room = width / fontScale;
  const compact = height / fontScale < 760;
  const slots = room >= 440 ? 3 : room >= 395 ? 2 : room >= 344 ? 1 : 0;
  const shown = members.slice(0, room < 330 || compact ? 2 : 3);
  return (
    <View style={{ gap: 6 }}>
      <View style={[row, { gap: 8 }]}>
        {(['jail', 'academy'] as const).map(group => {
          const jail = group === 'jail';
          const label = departmentName(group, appearance.minimal);
          const groupMembers = onDuty.filter(m => m.kind === group);
          const expanded = preview === group;
          const color = palette[group].accent;
          const faces = appearance.portraits && !expanded ? groupMembers.slice(0, appearance.minimal ? Math.max(0, slots - 1) : slots) : [];
          const illustrated = !appearance.minimal;
          return (
            <Button key={group} accessibilityLabel={label + ', ' + groupMembers.length + (illustrated ? jail ? ' suspects' : ' recruits' : '')}
              accessibilityState={groupMembers.length ? { expanded } : undefined}
              onPress={() => groupMembers.length ? show(expanded ? undefined : group) : open(group)}
              style={[row, { flex: 1, gap: 4, paddingHorizontal: room < 370 ? 7 : 9, borderRadius: 14,
                overflow: 'hidden', borderWidth: 1, borderColor: expanded ? color : color + '55',
                backgroundColor: illustrated ? jail ? '#302d38' : '#143936' : color + '12' }]}>
              {illustrated && <View pointerEvents="none" style={{ position: 'absolute', right: 8,
                flexDirection: 'row', gap: jail ? 8 : 4, transform: [{ skewX: jail ? '0deg' : '-25deg' }] }}>
                {Array.from({ length: jail ? 6 : 3 }, (_, i) => <View key={i} style={{
                  width: jail ? 3 : 10, height: 76, backgroundColor: jail ? '#FFBE551C' : '#ffda731f',
                }} />)}
              </View>}
              {illustrated ? <Insignia kind={group} size={room < 370 ? 17 : 19} /> : room >= 365 && !faces.length && <Icon name={jail ? 'lock' : 'academy'} color={color} size={17} />}
              <Label size={14} weight="heavy" color={color} style={{ flexShrink: 1 }}>{label}</Label>
              <Label size={13} weight="bold" color={color}>{groupMembers.length}</Label>
              <View style={{ flex: 1 }} />
              {faces.map(m => (
                <View key={m.id} style={{ marginLeft: -8, borderRadius: 12, overflow: 'hidden',
                  borderWidth: 1.5, borderColor: '#162235' }}>
                  <CasePortrait member={m} size={23} />
                </View>
              ))}
              <Icon name={!groupMembers.length ? 'right' : expanded ? 'up' : 'down'} color={color} size={15} />
            </Button>
          );
        })}
      </View>
      {preview && members.length > 0 && (
        <View style={{ backgroundColor: '#19283e', borderWidth: 1, borderColor: palette[preview].accent + '52', borderRadius: 16 }}>
          <View style={[row, { alignItems: 'stretch', gap: 4, padding: 6 }]}>
            {shown.map(m => (
              <Button key={m.id} accessibilityLabel={'Open ' + m.habit + ' details'}
                onPress={() => {
                  show(undefined);
                  router.push({ pathname: '/character', params: { id: m.id } });
                }}
                style={{ flex: 1, flexDirection: compact ? 'row' : 'column', alignItems: 'center',
                  padding: 5, gap: 4, borderRadius: 11, backgroundColor: '#ffffff08' }}>
                <View style={{ borderRadius: 10, overflow: 'hidden' }}>
                  <CasePortrait member={m} size={appearance.portraits && !compact ? 42 : 30} />
                </View>
                <Label weight="heavy" size={13} numberOfLines={2} style={{ flexShrink: 1, textAlign: 'center' }}>{m.habit}</Label>
                {!compact && appearance.names && m.name !== m.habit && (
                  <Label size={11} numberOfLines={1} color={colors.muted}>{m.name}</Label>
                )}
              </Button>
            ))}
          </View>
          <Button onPress={() => open(preview)}
            style={[row, { gap: 4, justifyContent: 'center', borderTopWidth: 1, borderColor: colors.line }]}>
            <Label size={14} weight="heavy" color={palette[preview].accent}>
              {appearance.minimal ? 'See all ' + departmentName(preview, true).toLowerCase() : preview === 'jail' ? 'See all suspects' : 'See all recruits'}
            </Label>
            <Icon name="right" size={15} color={palette[preview].accent} />
          </Button>
        </View>
      )}
    </View>
  );
}
