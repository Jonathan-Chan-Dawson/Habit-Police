import { useEffect, useState } from 'react';
import { Animated, Modal, Platform, View } from 'react-native';

import { Officer } from '@/components/art/officer';
import { Button, Label, center } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';

export type Celebration = {
  title: string;
  message: string;
};

type CelebrationModalProps = {
  celebration: Celebration | null;
  motion: boolean;
  onClose: () => void;
};

export function CelebrationModal({ celebration, motion, onClose }: CelebrationModalProps) {
  const [scale] = useState(() => new Animated.Value(0.6));

  useEffect(() => {
    if (!celebration) return;
    // Respect reduced-motion settings by skipping the bounce.
    if (!motion) {
      scale.setValue(1);
      return;
    }
    scale.setValue(0.6);
    Animated.spring(scale, {
      toValue: 1,
      friction: 5,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [celebration, motion, scale]);

  return (
    <Modal visible={celebration !== null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[center, { flex: 1, backgroundColor: '#0a1420cc', padding: 24 }]}>
        <Animated.View
          style={[
            center,
            {
              width: '100%',
              maxWidth: 360,
              gap: 10,
              padding: 24,
              borderRadius: 24,
              backgroundColor: palette.academy.panel,
              transform: [{ scale }],
            },
          ]}
        >
          <Officer size={140} happy motion={motion} />
          <Label size={26} weight="heavy" style={{ textAlign: 'center' }}>
            {celebration?.title}
          </Label>
          <Label color={colors.muted} style={{ textAlign: 'center' }}>
            {celebration?.message}
          </Label>
          <Button
            onPress={onClose}
            style={[
              center,
              {
                minWidth: 160,
                marginTop: 8,
                borderRadius: 14,
                backgroundColor: palette.academy.accent,
              },
            ]}
          >
            <Label weight="heavy" color={colors.ink}>
              Nice!
            </Label>
          </Button>
        </Animated.View>
      </View>
    </Modal>
  );
}
