import { createContext, useContext, useRef } from 'react';
import type { ScrollView, View } from 'react-native';
import { Screen } from '@/components/ui';
import { useSession } from '../session';

type Row = React.ComponentRef<typeof View>;
const RevealRow = createContext<(item: Row) => void>(() => {});

export function useRevealRow() {
  return useContext(RevealRow);
}

// The list grows naturally. Scroll only enough to expose the newly opened actions.
export function HabitListScreen({ scrollRef, ...props }: React.ComponentProps<typeof Screen>) {
  const fallback = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scroll = scrollRef && 'current' in scrollRef ? scrollRef : fallback;
  const offset = useRef(0);
  const { motion } = useSession();
  function reveal(item: Row) {
    const list = scroll.current;
    if (!list) return;
    list.measureInWindow((_, top, width, height) => {
      if (!width || !height) return;
      item.measureInWindow((_, y, w, h) => {
        if (!w || !h) return;
        const shift = Math.min(y - top - 4, Math.max(0, y + h - top - height + 8));
        if (Math.abs(shift) > 1) list.scrollTo({ y: Math.max(0, offset.current + shift), animated: motion });
      });
    });
  }
  return (
    <RevealRow.Provider value={reveal}>
      <Screen {...props} scrollRef={scroll} scrollEventThrottle={16}
        onScroll={event => { offset.current = event.nativeEvent.contentOffset.y; }} />
    </RevealRow.Provider>
  );
}
