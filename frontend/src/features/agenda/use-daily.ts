import { useState } from 'react';
import type { Member } from '@/services/precinct';
import type { ShiftNote } from '@/services/preferences';
import { localDay } from '@/services/attempt';
import { currentLevel, practiceOnce, practicedOn, undoPractice } from '../academy/demo-progress';
import {
  achieved,
  goalFor,
  journalSchema,
  record,
  weekCount,
  type Entry,
  type Goal,
} from './model';

export function useDaily(
  today: Date,
  sunday: boolean,
  connected: boolean,
  onPromotion: (id: string) => void,
  cue: (sound: 'promotion' | 'worked' | 'tick') => void,
) {
  const day = localDay(today);
  const [journal, setJournal] = useState(() => journalSchema.parse({}));
  const [promotion, announce] = useState<{
    id: string;
    day: string;
    level: number;
    best: number;
  }>();
  const [storageError, storageFailed] = useState(false);
  const [pins, setPins] = useState<string[]>([]);
  const [starts, setStarts] = useState<Record<string, string>>({});
  const [weekdays, setWeekdays] = useState<Record<string, number[]>>({});
  const [notes, setNotes] = useState<
    Record<string, ShiftNote & { transitionId?: string; prior?: ShiftNote }>
  >({});
  function configure(id: string, goal: Goal) {
    setJournal((old) => ({ ...old, goals: { ...old.goals, [id]: goal } }));
    if (goal.weekly) setWeekdays((old) => ({ ...old, [id]: [] }));
  }
  function watchDaily(id: string, days: number[], goal?: Goal, start = day) {
    if (goal) configure(id, goal);
    setPins((old) => (old.includes(id) ? old : [...old, id]));
    setStarts((old) => ({ ...old, [id]: start }));
    setWeekdays((old) => ({ ...old, [id]: goal?.weekly ? [] : days }));
  }
  function logAmount(m: Member, date: string, amount: number, rest = false) {
    if (date > day || m.kind !== 'academy') return;
    const goal = goalFor(journal, m.id, date);
    const next: Entry = { goal, amount: rest ? 0 : amount, note: rest ? 'Rest' : undefined };
    const before = journal.entries[date]?.[m.id];
    setJournal((old) => record(old, date, m.id, next));
    if (date === day) {
      setNotes((old) => {
        if (!old[m.id]) return old;
        const copy = { ...old };
        delete copy[m.id];
        return copy;
      });
      if (m.source === 'demo') {
        if (achieved(next) && !practicedOn(m.id, today)) {
          const level = currentLevel(m.id, m.level);
          const result = practiceOnce(m.id, m);
          if (result && result.level > level) {
            announce({ id: m.id, day, level: result.level, best: result.best });
            onPromotion(m.id);
            cue('promotion');
          } else cue('worked');
          return;
        }
        if (!achieved(next) && achieved(before)) {
          if (promotion?.id === m.id) announce(undefined);
          undoPractice(m.id);
        }
      }
    }
    cue(achieved(next) && !achieved(before) ? 'worked' : 'tick');
  }
  function annotate(id: string, value?: ShiftNote['value'], transitionId?: string) {
    setJournal((old) => {
      const goal = goalFor(old, id, day);
      if (!value && goal.unit !== 'Check') return old;
      return record(old, day, id, value ? { goal, amount: 0, note: value } : undefined);
    });
    setNotes((old) => {
      const next = { ...old };
      if (value) {
        const prior =
          old[id]?.day === day && value === 'It happened' && !connected ? old[id] : undefined;
        next[id] = { day, value, transitionId, prior };
      } else delete next[id];
      return next;
    });
  }
  function week(id: string) {
    return weekCount(journal, id, day, sunday);
  }
  function weeklyDone(id: string) {
    const target = journal.goals[id]?.weekly;
    return !!target && week(id) >= target;
  }
  return {
    promotion,
    announce,
    journal,
    setJournal,
    pins,
    setPins,
    starts,
    setStarts,
    weekdays,
    setWeekdays,
    notes,
    setNotes,
    watchDaily,
    configure,
    logAmount,
    week,
    weeklyDone,
    annotate,
    storageError,
    storageFailed,
  };
}
