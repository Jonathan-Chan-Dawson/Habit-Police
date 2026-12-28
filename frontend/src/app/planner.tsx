import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Icon } from '@/components/art/symbols';
import { Button, Screen, center } from '@/components/ui';
import { ShiftBoard, type ShiftView } from '@/features/agenda/calendar-screen';

export default function CalendarScreen() {
  const { view } = useLocalSearchParams<{ view?: string }>();
  const [tab, setTab] = useState<ShiftView>(view === 'month' ? 'Month' : 'Today');
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [lastView, setLastView] = useState<ShiftView>('Month');
  const home = tab === 'Month' || tab === 'Today';
  function show(next: ShiftView) {
    if (home) setLastView(tab);
    setTab(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  const calendar = <ShiftBoard tab={tab} setTab={show}
    toTop={() => scroll.current?.scrollTo({ y: 0, animated: false })} />;
  return (
    <Screen title="Habit Police" back headerAction={home ? (
      <Button accessibilityLabel="Manage calendar" style={[center, { width: 44 }]} onPress={() => show('Routines')}>
        <Icon name="settings" size={22} />
      </Button>
    ) : <View style={{ width: 44 }} />
    } onBack={home ? undefined : () => show(lastView)} scrollRef={scroll} offline={calendar}>
      {calendar}
    </Screen>
  );
}
