import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { ApiError } from '@/services/api';
import { ConcurrentEdit, same, syncPlanner, type Choice } from '@/services/planner-sync';
import type { Backup } from '@/services/workspace';

export function useCloud(
  request: ((body?: object) => Promise<unknown>) | undefined,
  local: Backup | undefined, base: Backup | undefined, apply: (data: Backup) => void,
) {
  const [status, update] = useState('Waiting for sync');
  const [retry, trigger] = useState(0);
  const resolution = useRef<Choice | undefined>(undefined);
  const applyLatest = useEffectEvent(apply);
  useEffect(() => {
    if (!request || !local) return;
    let live = true;
    let busy = false;
    async function refresh() {
      if (!live || !local || !request || busy || AppState.currentState === 'background') return;
      busy = true;
      const choice = resolution.current;
      resolution.current = undefined;
      update('Syncing…');
      try {
        const result = await syncPlanner(request, base, local, choice);
        if (!live) return;
        if (!same(result, base) || !same(result, local)) applyLatest(result);
        update('Backed up');
      } catch (error) {
        if (live) update(error instanceof ConcurrentEdit ? 'Conflicting edits'
          : error instanceof ApiError && error.status === 409 ? 'Newer changes found'
          : 'Sync pending');
      } finally {
        busy = false;
      }
    }
    const timer = setTimeout(refresh, 500);
    const poll = setInterval(refresh, 30000);
    const sub = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    return () => {
      live = false;
      clearTimeout(timer);
      clearInterval(poll);
      sub.remove();
    };
  }, [request, local, base, retry]);
  return {
    status: !request ? 'Device only' : !local ? 'Waiting for local save'
      : status === 'Backed up' && !same(local, base) ? 'Sync pending' : status,
    available: !!request,
    sync: (choice?: Choice) => { resolution.current = choice; trigger(n => n + 1); },
  };
}
