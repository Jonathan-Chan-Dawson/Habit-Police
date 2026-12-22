import { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Officer } from '@/components/art/officer';
import { Button, center, Label } from '@/components/ui';
import { colors, typeface } from '@/constants/precinct';
import { useSession } from './session';

export function VisitorAccess() {
  const { visitorActive, changeVisitorKey, setPanel, motion, pending } = useSession();
  const key = useRef('');
  const [valid, setValid] = useState(false);
  function apply() {
    if (pending || (!visitorActive && !valid)) return;
    changeVisitorKey(visitorActive ? '' : key.current);
    key.current = '';
    setPanel(undefined);
  }
  return (
    <View style={{ gap: 14, paddingTop: 6 }}>
      <View style={[center, { gap: 6 }]}>
        <Officer size={98} motion={motion} happy />
        <Label weight="heavy" size={20}>
          {visitorActive ? 'Using your xKiro key' : 'Try real replies'}
        </Label>
      </View>
      <Label color={colors.muted} size={15}>
        {visitorActive
          ? 'Disconnect to switch back to sample replies. Reload to clear your key and history.'
          : 'The free demo uses sample replies. Add your own xKiro key for AI replies until you reload or disconnect.'}
      </Label>
      {!visitorActive && (
        <TextInput
          accessibilityLabel="xKiro API key"
          placeholder="xKiro API key"
          placeholderTextColor={colors.muted}
          secureTextEntry
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={512}
          onChangeText={(value) => {
            key.current = value.trim();
            setValid(/^[!-~]{8,512}$/.test(key.current));
          }}
          onSubmitEditing={apply}
          style={{
            color: colors.paper,
            backgroundColor: colors.ink,
            borderRadius: 14,
            padding: 15,
            fontSize: 16,
            fontFamily: typeface.body,
          }}
        />
      )}
      <Label color={colors.muted} size={14}>
        Each AI report sends your key, note and mood through Vercel to xKiro. Provider charges may
        apply. History stays in this tab. Jail and Academy use sample data.
      </Label>
      <Button
        onPress={apply}
        disabled={pending || (!visitorActive && !valid)}
        style={[
          center,
          {
            borderRadius: 16,
            minHeight: 50,
            backgroundColor: colors.blue,
            opacity: pending || (!visitorActive && !valid) ? 0.55 : 1,
          },
        ]}
      >
        <Label weight="heavy" color={colors.ink}>
          {pending
            ? 'Waiting for reply…'
            : visitorActive
              ? 'Disconnect key'
              : 'Use key for this session'}
        </Label>
      </Button>
      {!visitorActive && (
        <Button style={center} onPress={() => setPanel(undefined)}>
          <Label weight="bold">Stay in demo</Label>
        </Button>
      )}
    </View>
  );
}
