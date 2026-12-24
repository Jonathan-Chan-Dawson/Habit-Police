import { useEffect, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Officer } from '@/components/art/officer';
import { Button, center, Label } from '@/components/ui';
import { colors, typeface } from '@/constants/precinct';
import { useSession } from '../session';

export function VisitorAccess() {
  const { configuredAI, visitorActive, changeVisitorKey, setPanel, motion, pending } = useSession();
  const key = useRef('');
  const [valid, setValid] = useState(false);
  const [manual, setManual] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || window.location?.hostname !== '127.0.0.1') return;
    const controller = new AbortController();
    if (visitorActive) return;
    fetch('/api/preview-status', {
      signal: controller.signal,
      redirect: 'error',
      credentials: 'omit',
    })
      .then((r) => r.json())
      .then((status) => setReady(status.ready === true))
      .catch(() => {});
    return () => controller.abort();
  }, [visitorActive]);
  const offerConfigured = ready && !visitorActive && !manual;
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
          {configuredAI
            ? 'Using local server key'
            : visitorActive
              ? 'Using your xKiro key'
              : 'Try real replies'}
        </Label>
      </View>
      <Label color={colors.muted} size={15}>
        {visitorActive
          ? 'Switch back anytime. Reloading resets this session.'
          : offerConfigured
            ? 'Your local server has an xKiro key. It stays out of the browser.'
            : 'The free demo uses sample replies. Add your own xKiro key for AI replies until you reload or disconnect.'}
      </Label>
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
      {!visitorActive && !offerConfigured && (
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
        Reports send your note and mood to xKiro for a reply. Provider charges may apply. History
        stays in this tab. Switch to demo for case progression.
      </Label>
      {offerConfigured ? (
        <Button style={center} onPress={() => setManual(true)}>
          <Label color={colors.blue} weight="bold">
            Use a different key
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
