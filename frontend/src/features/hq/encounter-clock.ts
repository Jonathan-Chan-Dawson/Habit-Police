import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { z } from 'zod';
import { localDay } from '@/services/attempt';
import { ranks } from './hotline-ranks';

// Local stage directions only. Never store messages, report text or inferred habits here.
const memory = z.object({
  lastSeen: z.number().default(0),
  count: z.number().default(0),
  history: z.array(z.object({ id: z.string(), prop: z.string(), choice: z.string() })).default([]),
  declined: z.array(z.string()).default([]),
  tapsAt: z.number().default(0),
  hotline: z.number().int().min(0).max(ranks.length - 1).optional().catch(undefined),
  chatDays: z.array(z.iso.date()).catch([]),
});
type Memory = z.infer<typeof memory>;
type Signal =
  | 'return'
  | 'chat'
  | 'report'
  | 'win'
  | 'retry'
  | 'arrival'
  | 'practice'
  | 'idle'
  | 'away'
  | 'taps';
const weight: Record<Signal, number> = {
  return: 1,
  chat: 2,
  report: 3,
  win: 3,
  retry: 3,
  arrival: 3,
  practice: 3,
  idle: 3,
  away: 3,
  taps: 3,
};
const pause = 20 * 60_000;
const empty = { points: 0, reason: 'return' as Signal, member: '' };

export function useEncounterClock(owner: string) {
  const key = 'habit-police:visits:' + owner;
  const [book, write] = useState<Memory>();
  const [activity, set] = useState(empty);
  const train = useCallback(() => {
    const day = localDay(new Date());
    write(old => !old || old.chatDays.includes(day) || old.chatDays.length >= ranks[ranks.length - 1].days
      ? old : { ...old, chatDays: [...old.chatDays, day] });
  }, []);
  const rememberRank = useCallback((level: number) => {
    write(old => !old || (old.hotline ?? -1) >= level ? old : { ...old, hotline: level });
  }, []);
  const signal = useCallback((reason: Signal, member = '') => {
    if (reason === 'chat') train();
    set((old) => {
      // Short sessions never build up a backlog of visitors.
      const points = Math.min(3, old.points + weight[reason]);
      if (reason === 'return' || (reason === 'idle' && old.points === 3)) return { ...old, points };
      return { points, reason, member };
    });
  }, [train]);
  useEffect(() => {
    let current = true;
    async function load() {
      let saved: Memory;
      try {
        saved = memory.parse(JSON.parse((await AsyncStorage.getItem(key)) ?? '{}'));
      } catch {
        saved = memory.parse({});
      }
      if (!current) return;
      const now = Date.now();
      if (!saved.lastSeen || now - saved.lastSeen >= pause) signal('away');
      write({ ...saved, lastSeen: now });
    }
    void load();
    let left = 0;
    const sub = AppState.addEventListener('change', (state) => {
      const now = Date.now();
      if (state === 'active') {
        if (left && now - left >= pause) signal('away');
        left = 0;
      } else if (!left) left = now;
      write((old) => old && { ...old, lastSeen: now });
    });
    return () => {
      current = false;
      sub.remove();
    };
  }, [key, signal]);
  useEffect(() => {
    if (book) void AsyncStorage.setItem(key, JSON.stringify(book)).catch(() => {});
  }, [book, key]);
  function consume(id: string, prop: string, choice: string, declined?: string) {
    set(empty);
    write(
      (old) =>
        old && {
          ...old,
          lastSeen: Date.now(),
          count: old.count + 1,
          tapsAt: activity.reason === 'taps' ? Date.now() : old.tapsAt,
          history: [{ id, prop, choice }, ...old.history].slice(0, 16),
          declined: declined ? [declined, ...old.declined].slice(0, 20) : old.declined,
        },
    );
  }
  return { book, activity, signal, consume, train, rememberRank };
}
