import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView } from 'react-native';
import { View } from '@/components/themed';
import { HabitListScreen } from '@/features/characters/habit-list';
import { ShiftBoard, type ShiftView } from '@/features/agenda/calendar-screen';

export default function CalendarScreen() {
  const { view, visit, item } = useLocalSearchParams<{ view?: string; visit?: string; item?: string }>();
  return <Planner key={visit} item={item || undefined} view={view === 'month' ? 'Month' : 'Today'} />;
}

function Planner({ view, item }: { view: 'Today' | 'Month'; item?: string }) {
  const [detail, setDetail] = useState<Exclude<ShiftView, 'Month' | 'Today'>>();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollTo = useCallback((y = 0) => {
    scroll.current?.scrollTo({ y, animated: false });
  }, []);
  function show(next: ShiftView) {
    if (next === 'Today' || next === 'Month') {
      setDetail(undefined);
      // Keep the same board and selected date when opening or closing the month.
      if (view !== next) router.setParams({ view: next === 'Today' ? 'today' : 'month' });
    } else {
      setDetail(next);
    }
    scrollTo();
  }
  const calendar = <ShiftBoard initialItem={item} tab={detail ?? view} setTab={show} scrollTo={scrollTo} />;
  return (
    <HabitListScreen title={!detail && view === 'Month' ? 'Calendar' : 'Habit Police'}
      back={!!detail || view === 'Month'} headerAction={<View style={{ width: 44 }} />}
      onBack={() => detail ? show(view) : view === 'Month' ? show('Today') : router.navigate('/')} scrollRef={scroll} offline={calendar}>
      {calendar}
    </HabitListScreen>
  );
}
