import { useEffect, useRef, useState } from 'react';
import { answerOnDevice, maxMessage, outgoing, sampleAnswer } from '@/services/chat';
import { explain } from '@/services/connected';
import { VisitorError } from '@/services/visitor';
import type { ChatMessage, PrecinctService } from '@/services/precinct';

/** Lives in the session, so an answer still arrives if the player leaves the chat screen. */
export function useBeanChat(
  live: PrecinctService['chat'],
  file: () => string[],
  onReply: (onDevice: boolean) => void,
) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function ask(thread: ChatMessage[]) {
    // The ref also blocks a second tap before React disables the button.
    if (request.current) return;
    setMessages(thread);
    setError('');
    const { text } = thread[thread.length - 1];
    const fixed = answerOnDevice(text) ?? (live ? undefined : sampleAnswer(text));
    if (fixed || !live) {
      const question: ChatMessage = { role: 'user', text, onDevice: true };
      const answer: ChatMessage = { role: 'bean', text: fixed ?? '', onDevice: true };
      setMessages([...thread.slice(0, -1), question, answer]);
      onReply(true);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    try {
      const { reply } = await live(outgoing(thread, file()), controller.signal);
      if (controller.signal.aborted) return;
      setMessages([...thread, { role: 'bean', text: reply }]);
      onReply(false);
    } catch (reason) {
      if (controller.signal.aborted) return;
      setError(reason instanceof VisitorError ? reason.message : explain(reason, 'ask'));
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  }
  return {
    messages,
    pending,
    error,
    live: !!live,
    send(text: string) {
      const note = text.trim().slice(0, maxMessage);
      if (note) void ask([...messages, { role: 'user', text: note }]);
    },
    retry() {
      if (error && messages.length) void ask(messages);
    },
    reset() {
      request.current?.abort();
      request.current = null;
      setMessages([]);
      setPending(false);
      setError('');
    },
  };
}
