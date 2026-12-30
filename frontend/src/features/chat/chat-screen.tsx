import { router } from 'expo-router';
import { useLayoutEffect, useRef, useState } from 'react';
import { Platform, useWindowDimensions, type ScrollView } from 'react-native';
import { TextInput, View } from '@/components/themed';
import { Icon } from '@/components/art/symbols';
import { Officer } from '@/components/art/officer';
import { Button, Label, Screen, center, row } from '@/components/ui';
import { colors, typeface } from '@/constants/precinct';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { maxMessage } from '@/services/chat';
import { MessageFade, Pondering, ThinkingNotes } from '../hq/thinking';
import { useSession } from '../session';

const starters = [
  'How do I play?',
  'How do I close a case?',
  'What are XP and badges?',
  'Tell me a detective joke',
];

export function ChatScreen() {
  const { chat, data, error, motion, visitorAvailable, setPanel } = useSession();
  const inset = useKeyboardInset();
  const { height } = useWindowDimensions();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { messages } = chat;
  const [existing] = useState(() => new Set(messages));
  return (
    <Screen
      title="Chat with Bean"
      back
      scrollRef={scroll}
      onContentSizeChange={() => {
        if (messages.length) scroll.current?.scrollToEnd({ animated: motion });
      }}
      footer={
        !!data && !error && (
          <View style={{ paddingHorizontal: 14, paddingBottom: 10 + inset, paddingTop: 8, gap: 4 }}>
            <MessageBox />
            <View style={[row, { justifyContent: 'center', gap: 4, flexWrap: 'wrap' }]}>
              <Label size={12} color={colors.muted}>
                {chat.live
                  ? 'AI can be wrong · Sees your roster, not your reports'
                  : 'Sample answers · Nothing leaves this device'}
              </Label>
              {!chat.live && visitorAvailable && (
                <Button style={{ paddingHorizontal: 6 }} onPress={() => setPanel('Demo & AI')}>
                  <Label size={12} weight="bold" color={colors.blue}>
                    Use live AI
                  </Label>
                </Button>
              )}
            </View>
          </View>
        )
      }
    >
      {!messages.length ? (
        <View style={[center, { flexGrow: 1, gap: 12 }]}>
          <Officer size={Math.min(190, height * 0.26)} happy motion={motion} />
          <Label size={21} weight="heavy" style={{ textAlign: 'center' }}>
            Ask me anything, Detective
          </Label>
          <Label size={14} color={colors.muted} style={{ textAlign: 'center' }}>
            The game, your cases or something silly. Nothing here is filed.
          </Label>
          <View style={[row, { flexWrap: 'wrap', justifyContent: 'center', gap: 8 }]}>
            {starters.map((text) => (
              <Button
                key={text}
                onPress={() => chat.send(text)}
                style={{ backgroundColor: '#253a58', borderRadius: 16, paddingHorizontal: 14 }}
              >
                <Label size={14} weight="bold" color={colors.blue}>
                  {text}
                </Label>
              </Button>
            ))}
          </View>
        </View>
      ) : (
        <>
          <Button
            onPress={chat.reset}
            style={[row, { gap: 6, alignSelf: 'center', paddingHorizontal: 14 }]}
          >
            <Icon name="plus" size={15} color={colors.blue} />
            <Label size={13} weight="bold" color={colors.blue}>
              New chat
            </Label>
          </Button>
          {messages.map(({ role, text }, i) => {
            const mine = role === 'user';
            return (
              <View
                key={i}
                accessibilityLiveRegion={!mine && i === messages.length - 1 ? 'polite' : 'none'}
                style={{
                  alignSelf: mine ? 'flex-end' : 'flex-start',
                  maxWidth: mine ? '86%' : '93%',
                  backgroundColor: mine ? '#314f71' : '#293c59',
                  borderRadius: 18,
                  borderBottomRightRadius: mine ? 4 : 18,
                  borderTopLeftRadius: mine ? 18 : 4,
                  padding: 12,
                  gap: 4,
                }}
              >
                {!mine && (
                  <Label size={13} weight="heavy" color={colors.blue}>
                    Officer Bean
                  </Label>
                )}
                <MessageFade active={motion && !existing.has(messages[i])}>
                  <Label selectable style={{ lineHeight: 23 }}>
                    {text}
                  </Label>
                </MessageFade>
              </View>
            );
          })}
          {chat.pending && (
            <View style={row}>
              <Pondering active motion={motion} taps={0}>
                <Officer size={56} motion={motion} thinking happy={false} />
              </Pondering>
              <ThinkingNotes mode="General" />
            </View>
          )}
          {!!chat.error && (
            <View style={{ gap: 4, alignItems: 'flex-start' }}>
              <Label accessibilityRole="alert" size={14} color={colors.gold}>
                {chat.error}
              </Label>
              <Button onPress={chat.retry} style={[row, { gap: 6 }]}>
                <Icon name="undo" size={16} color={colors.blue} />
                <Label size={14} weight="bold" color={colors.blue}>
                  Try again
                </Label>
              </Button>
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

function MessageBox() {
  const { chat, cue } = useSession();
  const { width, fontScale } = useWindowDimensions();
  const [draft, setDraft] = useState('');
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const limit = 4 * 23 * fontScale;
  const ready = !!draft.trim() && !chat.pending;
  // A web textarea does not grow by itself. Collapse it first, so it can also shrink.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    const field = input.current as unknown as HTMLTextAreaElement | null;
    if (!field) return;
    field.style.outline = 'none';
    field.style.height = '0px';
    field.style.height = Math.min(limit, field.scrollHeight) + 'px';
  }, [draft, width, limit]);
  function send() {
    if (!ready) return;
    cue('tick');
    chat.send(draft);
    setDraft('');
  }
  return (
    <View
      style={[
        row,
        {
          alignItems: 'flex-end',
          backgroundColor: colors.ink,
          borderWidth: 1,
          borderColor: '#405371',
          borderRadius: 24,
          paddingLeft: 16,
          paddingRight: 5,
          paddingVertical: 5,
        },
      ]}
    >
      <TextInput
        ref={input}
        multiline
        value={draft}
        onChangeText={setDraft}
        maxLength={maxMessage}
        placeholder="Message Bean…"
        placeholderTextColor={colors.muted}
        accessibilityLabel="Message Bean"
        onKeyPress={(event) => {
          if (Platform.OS !== 'web') return;
          const key = event.nativeEvent as unknown as KeyboardEvent;
          // Enter also confirms a word in Japanese or Chinese keyboards.
          if (key.key !== 'Enter' || key.shiftKey || key.isComposing) return;
          event.preventDefault();
          send();
        }}
        style={{
          flex: 1,
          minHeight: 44,
          maxHeight: limit,
          paddingVertical: 10,
          color: colors.paper,
          fontFamily: typeface.body,
          // Smaller text makes iOS Safari zoom in on focus.
          fontSize: 16,
          lineHeight: 23,
        }}
      />
      <Button
        silent
        accessibilityLabel="Send"
        disabled={!ready}
        onPress={send}
        style={[
          center,
          { width: 44, borderRadius: 22, backgroundColor: colors.blue, opacity: ready ? 1 : 0.4 },
        ]}
      >
        <Icon name="send" size={20} color={colors.ink} />
      </Button>
    </View>
  );
}

/** Opens the chat from anywhere, closing whichever panel is in front of it. */
export function useOpenChat() {
  const { setPanel } = useSession();
  return () => {
    setPanel(undefined);
    router.push('/chat');
  };
}
