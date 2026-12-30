import { useEffect, useRef, useState } from 'react';
import { TextInput, View } from '@/components/themed';
import { Officer } from '@/components/art/officer';
import { Button, center, Label } from '@/components/ui';
import { colors, typeface } from '@/constants/precinct';
import { useSession } from '../session';

export function VisitorAccess() {
  const { judgeStatus, checkJudge, invited, judgeActive, remaining, configuredAI, visitorActive, changeVisitorKey, setPanel, motion, pending } = useSession();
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
  if (judgeStatus === 'checking' || judgeStatus === 'failed') {
    const checking = judgeStatus === 'checking';
    return (
      <View style={[center, { gap: 12 }]}>
        <Officer size={86} motion={motion} happy={checking} />
        <Label weight="heavy" size={21}>Welcome, Judge!</Label>
        <Label size={15} accessibilityLiveRegion="polite">
          {checking ? 'Checking your invitation…' : 'Couldn’t verify access. Retry or reopen the full judge link.'}
        </Label>
        {!checking && (
          <Button onPress={checkJudge} style={[center, { backgroundColor: colors.gold, borderRadius: 16, minHeight: 48, alignSelf: 'stretch' }]}>
            <Label weight="heavy" color={colors.ink}>Try again</Label>
          </Button>
        )}
        <Button style={center} onPress={() => setPanel(undefined)}>
          <Label weight="bold">Stay in demo</Label>
        </Button>
      </View>
    );
  }
  const personal = visitorActive && !judgeActive && !configuredAI;
  const offerJudge = invited && !judgeActive && remaining !== 0;
  const offerLocal = ready && !invited && !visitorActive;
  const entering = manual || (!invited && !visitorActive && !offerLocal);
  const title = entering
    ? 'Use your xKiro key'
    : judgeActive
      ? 'Judge mode'
      : personal
        ? 'Personal AI'
        : invited ? 'Welcome, Judge!' : 'Local AI';

  function select(value: string | null) {
    if (pending) return;
    changeVisitorKey(value);
    key.current = '';
    setPanel(undefined);
  }
  function apply() {
    if (valid) select(key.current);
  }
  const disabled = pending || (entering && !valid);
  const primary = (
    <Button
      disabled={disabled}
      onPress={entering ? apply : () => select(offerLocal ? null : 'judge')}
      style={[
        center,
        {
          backgroundColor: entering ? colors.blue : colors.gold,
          borderRadius: 16,
          minHeight: 48,
          opacity: disabled ? 0.55 : 1,
        },
      ]}
    >
      <Label weight="heavy" color={colors.ink}>
        {pending ? 'Waiting for reply…' : entering ? 'Use key for this session' :
          offerLocal ? 'Use configured AI' : personal ? 'Use judge allowance' : 'Enable live AI'}
      </Label>
    </Button>
  );
  return (
    <View style={{ gap: 12 }}>
      <View style={[center, { gap: 6 }]}>
        <Officer size={86} motion={motion} happy />
        <Label weight="heavy" size={21}>{title}</Label>
      </View>
      <Label size={15}>
        {entering
          ? 'Only xKiro keys work here. Your key stays in tab memory until you switch or reload. Requests use your allowance.'
          : invited && remaining === 0 && !personal
            ? 'The shared allowance is used up. Continue with samples or your own key.'
            : judgeActive
              ? 'Live investigations and mission planning are on. ' +
                (remaining === undefined ? 'Up to 20 requests per session.' : remaining + ' requests left.')
              : personal
                ? 'You’re using your own xKiro allowance.'
                : offerJudge
                  ? 'Try up to 20 live AI requests without a key. Start with a habit you want to change.'
                  : 'Bean uses the key on your local server.'}
      </Label>
      {entering && (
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
      <View style={{ backgroundColor: colors.ink, padding: 12, borderRadius: 14, gap: 4 }}>
        <Label color={colors.blue} weight="heavy" size={14}>Session only · Use sample details</Label>
        <Label color={colors.muted} size={14}>
          xKiro receives your note and mood. Chat includes your style, up to six exchanges and approved context.
        </Label>
        {visitorActive && (
          <Label color={colors.muted} size={14}>Switching clears chat and keeps your missions.</Label>
        )}
        {invited && !entering && (judgeActive || personal) && (
          <Button accessibilityRole="link" accessibilityHint="Opens a fresh tab without judge access"
            style={[center, { minHeight: 40 }]}
            onPress={() => window.open(window.location.origin + '/', '_blank', 'noopener,noreferrer')}>
            <Label weight="heavy" color={colors.blue}>Open visitor version ↗</Label>
          </Button>
        )}
      </View>
      {entering ? (
        <>
          {primary}
          <Button style={center} onPress={() => {
            key.current = '';
            setValid(false);
            if (manual) setManual(false);
            else setPanel(undefined);
          }}>
            <Label weight="bold">{manual ? 'Back' : 'Stay in demo'}</Label>
          </Button>
        </>
      ) : (
        <>
          {(offerJudge || offerLocal) && primary}
          {!personal && (
            <Button style={[center, { borderRadius: 14, backgroundColor: '#ffffff0c' }]}
              disabled={pending} onPress={() => setManual(true)}>
              <Label color={colors.blue} weight="heavy">Use my own xKiro key</Label>
            </Button>
          )}
          <Button style={center} disabled={pending}
            onPress={() => visitorActive ? select('') : setPanel(undefined)}>
            <Label weight="bold">{visitorActive ? 'Switch to demo' : 'Stay in demo'}</Label>
          </Button>
        </>
      )}
    </View>
  );
}
