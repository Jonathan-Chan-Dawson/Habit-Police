import { useEffect, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Officer } from '@/components/art/officer';
import { Button, center, Label } from '@/components/ui';
import { colors, typeface } from '@/constants/precinct';
import { useSession } from '../session';

export function VisitorAccess() {
  const { invited, judgeActive, remaining, configuredAI, visitorActive, changeVisitorKey, setPanel, motion, pending } = useSession();
  const key = useRef('');
  const [valid, setValid] = useState(false);
  const [manual, setManual] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || window.location?.hostname !== '127.0.0.1') return;
    const controller = new AbortController();
    if (visitorActive || invited) return;
    fetch('/api/preview-status', {
      signal: controller.signal,
      redirect: 'error',
      credentials: 'omit',
    })
      .then((r) => r.json())
      .then((status) => setReady(status.ready === true))
      .catch(() => {});
    return () => controller.abort();
  }, [visitorActive, invited]);
  const judge = invited && !manual && !visitorActive;
  const offerConfigured = !invited && ready && !visitorActive && !manual;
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
          {judgeActive ? 'Judge mode is live' : judge ? 'Welcome, Judge!' : configuredAI
            ? 'Using local server key'
            : visitorActive
              ? 'Using your xKiro key'
              : 'Talk to the real Bean'}
        </Label>
      </View>
      <Label color={colors.muted} size={15}>
        {judge && remaining === 0 ? 'The live preview has reached its limit. Keep playing with sample replies.'
          : judge ? 'Try up to 20 live requests. Investigate a habit, invite a character or plan a mission. No key needed.'
          : visitorActive
          ? 'Play stays in this tab. Switching modes clears the current chat.'
          : offerConfigured
            ? 'Your local server has an xKiro key. It stays out of the browser.'
            : 'The free demo uses sample replies. Add your own xKiro key for AI replies until you reload or disconnect.'}
      </Label>
      {judge && remaining !== 0 && (
        <Button style={[center, { backgroundColor: colors.gold, minHeight: 50, borderRadius: 16 }]}
          disabled={pending} onPress={() => { changeVisitorKey('judge'); setPanel(undefined); }}>
          <Label weight="heavy" color={colors.ink}>Enable live AI</Label>
        </Button>
      )}
      {offerConfigured && (
        <Button
          disabled={pending}
          style={[center, { borderRadius: 16, backgroundColor: colors.gold, minHeight: 50 }]}
          onPress={() => {
            changeVisitorKey(null);
            setPanel(undefined);
          }}
        >
          <Label weight="heavy" color={colors.ink}>
            Use configured AI
          </Label>
        </Button>
      )}
      {!visitorActive && !judge && !offerConfigured && (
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
        Use sample details. xKiro receives your message, mood and style, up to six chat turns and context you approve. Reports send only your note and mood. No account sync.
        {!judge && !judgeActive && !offerConfigured && !configuredAI ? ' Personal keys use your own allowance.' : ''}
      </Label>
      {judge || offerConfigured ? (
        <Button style={center} onPress={() => setManual(true)}>
          <Label color={colors.blue} weight="bold">
            {judge ? 'Use my own key' : 'Use a different key'}
          </Label>
        </Button>
      ) : (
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
                ? 'Switch to demo'
                : 'Use key for this session'}
          </Label>
        </Button>
      )}
      {!visitorActive && (
        <Button style={center} onPress={() => setPanel(undefined)}>
          <Label weight="bold">Stay in demo</Label>
        </Button>
      )}
    </View>
  );
}
