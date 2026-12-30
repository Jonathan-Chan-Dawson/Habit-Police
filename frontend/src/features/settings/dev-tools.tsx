import { collection } from '../hq/opening';
import { entrances } from '../hq/visitors';
import { useEffect, useState } from 'react';
import { View } from '@/components/themed';
import { router } from 'expo-router';
import { Icon } from '@/components/art/symbols';
import { Button, ConfirmDialog, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { CasePortrait } from '../characters/identity';
import { useSession } from '../session';

const examples = [
  [
    'Mixed report',
    'Today in class I daydreamed again instead of listening to my teacher. I also stayed up late scrolling on my phone in bed until 1am again.',
  ],
  ['Recurrence', 'I spent 30 minutes daydreaming in class again today and missed the lesson.'],
  ['Recruit', 'I took a morning walk before breakfast today.'],
  [
    'No recurrence',
    'I did not daydream today. A friend and I talked about my daydreaming last year.',
  ],
];

// This module is loaded only by the opt-in local build. The test server owns
// the offset, so reloading a tab never silently resets progression.
export function syncClock(
  request: { offset: number; advance?: number },
  onChange: (offset: number) => void,
  onError?: () => void,
  onFinish?: () => void,
) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  let current = true;
  fetch(process.env.EXPO_PUBLIC_API_URL + '/dev/clock', {
    method: request.advance !== undefined ? 'POST' : 'GET',
    signal: controller.signal,
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    headers: { 'X-Playtest': '1', 'Content-Type': 'application/json' },
    body: request.advance === undefined ? undefined : JSON.stringify(request),
  })
    .then(async (res) => {
      if (!res.ok) throw new Error();
      const { offset } = await res.json();
      if (!Number.isInteger(offset) || offset < 0 || offset > 3650) throw new Error();
      if (current) onChange(offset);
    })
    .catch(() => {
      if (current) onError?.();
    })
    .finally(() => {
      clearTimeout(timeout);
      if (current) onFinish?.();
    });
  return () => {
    current = false;
    clearTimeout(timeout);
    controller.abort();
  };
}

export function DevTools() {
  const {
    roster,
    setPanel,
    pending,
    busy,
    uncertain,
    setDraft,
    draft,
    setIntent,
    setPreviewEntrance,
    testDays,
    setTestDays,
    reload,
  } = useSession();
  const [gallery, showGallery] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reset, confirm] = useState(false);
  const [request, send] = useState<{ offset: number; advance?: number }>({ offset: 0 });
  useEffect(
    () =>
      syncClock(
        request,
        setTestDays,
        () => setError(true),
        () => setLoading(false),
      ),
    [request, setTestDays],
  );
  const day = new Date();
  day.setDate(day.getDate() + testDays);
  const locked = loading || pending || !!busy || !!uncertain;
  function change(advance?: number) {
    setLoading(true);
    setError(false);
    send({ offset: testDays, advance });
  }
  return (
    <View style={{ gap: 14 }}>
      <View style={{ padding: 14, backgroundColor: colors.ink, borderRadius: 18, gap: 10 }}>
        <View style={row}>
          <Icon name="calendar" color={colors.gold} />
          <View style={{ flex: 1 }}>
            <Label size={12} color={colors.gold} weight="heavy">
              LOCAL TEST DATE
            </Label>
            <Label size={19} weight="heavy" accessibilityLiveRegion="polite">
              {error
                ? 'Clock unavailable'
                : loading
                  ? 'Checking…'
                  : day.toLocaleDateString(undefined, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
            </Label>
          </View>
          {testDays > 0 && !error && (
            <Button disabled={locked} onPress={() => confirm(true)}>
              <Label size={14} color={colors.blue}>
                Reset
              </Label>
            </Button>
          )}
        </View>
        {error ? (
          <Button style={center} onPress={() => change()}>
            <Label color={colors.blue}>Refresh clock</Label>
          </Button>
        ) : (
          <View style={row}>
            {[1, 7].map((n) => (
              <Button
                key={n}
                disabled={locked || testDays + n > 3650}
                onPress={() => change(n)}
                style={[
                  center,
                  row,
                  {
                    flex: 1,
                    borderRadius: 13,
                    backgroundColor: n === 1 ? colors.blue : '#283b59',
                    opacity: locked ? 0.55 : 1,
                  },
                ]}
              >
                <Label weight="heavy" color={n === 1 ? colors.ink : colors.paper}>
                  {n === 1 ? 'Next day' : '+7 days'}
                </Label>
                {n === 1 && <Icon name="right" color={colors.ink} size={16} />}
              </Button>
            ))}
          </View>
        )}
        <Label size={13} color={colors.muted}>
          Reports and mission results use this date. Timers stay real. Skipping alone earns no
          credit.
        </Label>
      </View>
      <View style={{ gap: 6 }}>
        <Label weight="heavy">Preview an HQ entrance</Label>
        <Label size={13} color={colors.muted}>
          Uses your roster on idle HQ. Only the entrance is staged. Mission saves are real.
        </Label>
        <View style={[row, { flexWrap: 'wrap', gap: 6 }]}>
          {entrances.map((item) => (
            <Button
              key={item}
              disabled={pending || !!busy || !!uncertain}
              style={{ backgroundColor: '#14243b', borderRadius: 12, paddingHorizontal: 10 }}
              onPress={() => {
                setPreviewEntrance(item);
                setPanel(undefined);
                router.dismissTo('/');
              }}
            >
              <Label weight="bold" size={14} color={colors.blue}>
                {item}
              </Label>
            </Button>
          ))}
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <View style={[row, { justifyContent: 'space-between' }]}>
          <Label weight="heavy">Progress</Label>
          <Button
            disabled={locked}
            onPress={() => {
              reload();
              change();
            }}
          >
            <Label size={14} color={colors.blue}>
              Refresh
            </Label>
          </Button>
        </View>
        {!roster.length && (
          <Label color={colors.muted}>Open a case or recruit a habit to track it here.</Label>
        )}
        {roster.map((m) => (
          <Button
            key={m.id}
            style={[row, { paddingVertical: 5 }]}
            onPress={() => {
              setPanel(undefined);
              router.push({ pathname: '/character', params: { id: m.id, tab: 'missions' } });
            }}
          >
            <CasePortrait member={m} size={42} />
            <View style={{ flex: 1 }}>
              <Label weight="bold">{m.name}</Label>
              <Label size={14} color={colors.muted}>
                {m.kind === 'jail'
                  ? m.stage +
                    ' · ' +
                    (m.cleanDays ?? 0) +
                    (m.cleanDays === 1 ? ' mission credit' : ' mission credits')
                  : m.source === 'server'
                    ? m.rank + ' · Streak ' + m.streak
                    : m.habit}
              </Label>
            </View>
            <Icon name="right" size={17} color={colors.blue} />
          </Button>
        ))}
      </View>
      <Button
        onPress={() => showGallery(!gallery)}
        accessibilityState={{ expanded: gallery }}
        style={row}
      >
        <Label weight="heavy">Welcome scenes</Label>
        <Icon name={gallery ? 'up' : 'down'} size={16} color={colors.blue} />
      </Button>
      {gallery &&
        Object.entries(collection).map(([category, ids]) => (
          <View key={category} style={{ gap: 5 }}>
            <Label size={13} color={colors.muted}>
              {category}
            </Label>
            <View style={[row, { flexWrap: 'wrap', gap: 6 }]}>
              {ids.map((scene) => (
                <Button
                  key={scene}
                  disabled={locked}
                  style={[
                    center,
                    { backgroundColor: '#ffffff0e', borderRadius: 12, paddingHorizontal: 10 },
                  ]}
                  onPress={() => {
                    setPanel(undefined);
                    router.push({ pathname: '/welcome', params: { scene } });
                  }}
                >
                  <Label weight="bold" color={colors.blue}>
                    {scene[0].toUpperCase() + scene.slice(1)}
                  </Label>
                </Button>
              ))}
            </View>
          </View>
        ))}
      <Label weight="heavy">Test reports</Label>
      <View style={[row, { flexWrap: 'wrap', gap: 6 }]}>
        {examples.map(([name, text]) => (
          <Button
            key={name}
            disabled={locked || !!draft}
            style={[
              center,
              {
                backgroundColor: '#ffffff0e',
                borderRadius: 12,
                paddingHorizontal: 12,
                opacity: draft ? 0.5 : 1,
              },
            ]}
            onPress={() => {
              setDraft(text);
              setIntent(undefined);
              setPanel(undefined);
              router.dismissTo('/');
            }}
          >
            <Label size={14} weight="bold" color={colors.blue}>
              {name}
            </Label>
          </Button>
        ))}
      </View>
      <Label size={13} color={colors.muted}>
        {draft ? 'Finish your HQ draft first.' : 'Fills the HQ draft. You decide when to send.'}
      </Label>
      {reset && (
        <ConfirmDialog
          title="Return to today?"
          detail="This changes the date for all test tabs. Reports and progress stay on file. Future sightings still count until you pass their date."
          action="Reset clock"
          icon="history"
          onCancel={() => confirm(false)}
          onConfirm={() => {
            confirm(false);
            change(0);
          }}
        />
      )}
    </View>
  );
}
