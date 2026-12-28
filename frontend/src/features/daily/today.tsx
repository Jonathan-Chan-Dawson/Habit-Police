import { View } from 'react-native';
import { Button, Label, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { useSession } from '../session';
import { QuickLog } from '../characters/quick-log';
import { CasePortrait } from '../characters/identity';
import { CalendarLink } from './calendar';

export function Today() {
  const { shift, setPanel, pins } = useSession();
  const { watched, recorded, light } = shift;
  const open = watched.filter((m) => !recorded.includes(m));
  const list = [...open, ...watched.filter(m => recorded.includes(m))].slice(0, light ? 1 : 2);
  if (!pins.length && !shift.storageError && !list.length) return null;
  return (
    <View style={{ gap: 6 }}>
      {shift.storageError && (
        <Label color={colors.gold}>
          Device storage is unavailable. Changes may not be saved.
        </Label>
      )}
      {list.map((member) => (
        <QuickLog key={member.id} member={member}>
          <CasePortrait member={member} size={40} />
        </QuickLog>
      ))}
      <View style={[row, { gap: 8 }]}>
        {!!pins.length && (
          <Button
            accessibilityRole="switch"
            accessibilityLabel="Light day"
            accessibilityState={{ checked: light }}
            onPress={shift.toggleLight}
            style={[row, { flex: 1, gap: 7 }]}
          >
            <View
              style={{
                width: 35,
                borderRadius: 12,
                padding: 3,
                backgroundColor: light ? '#7de5ce' : '#405674',
                alignItems: light ? 'flex-end' : 'flex-start',
              }}
            >
              <View
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: 8,
                  backgroundColor: light ? colors.ink : colors.paper,
                }}
              />
            </View>
            <Label size={14} weight="bold" color={light ? '#91ebd3' : colors.muted}>
              Light day
            </Label>
          </Button>
        )}
        {watched.length > list.length && (
          <Button onPress={() => setPanel('Missions')} style={{ justifyContent: 'center' }}>
            <Label size={14} weight="bold" color={colors.blue}>
              All {watched.length}
            </Label>
          </Button>
        )}
        <CalendarLink compact />
      </View>
      {light && !!pins.length && (
        <Label size={13} color={colors.muted}>
          One habit at a time today. Your minimum counts. Your regular goals return tomorrow.
        </Label>
      )}
    </View>
  );
}
