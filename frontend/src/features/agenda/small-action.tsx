import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Pressable, Text } from '@/components/themed';
import { typeface } from '@/constants/precinct';
import { accent, soft, surface } from './theme';

export function SmallAction({ label, action, name, primary = false, icon }: {
  label: string; action: () => void; name?: string; primary?: boolean; icon?: ReactNode;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name ?? label} onPress={action}
      style={({ pressed }) => [s.action, primary && s.primary, pressed && s.pressed]}>
      {icon ?? <Text style={[s.actionText, primary && { color: surface }]}>{label}</Text>}
    </Pressable>
  );
}

const s = StyleSheet.create({
  action: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: soft, borderRadius: 12, paddingHorizontal: 10 },
  actionText: { color: accent, fontSize: 14, fontFamily: typeface.bold },
  primary: { backgroundColor: accent },
  pressed: { opacity: 0.65 },
});
