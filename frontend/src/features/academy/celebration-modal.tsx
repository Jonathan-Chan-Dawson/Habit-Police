import { useEffect, useRef } from 'react';
import { Animated, Image, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/features/academy/palette';

export type Celebration = {
  emoji: string;
  title: string;
  message: string;
};

type CelebrationModalProps = {
  celebration: Celebration | null;
  onClose: () => void;
};

export function CelebrationModal({ celebration, onClose }: CelebrationModalProps) {
  const scale = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    if (celebration) {
      scale.setValue(0.6);
      Animated.spring(scale, {
        toValue: 1,
        friction: 5,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    }
  }, [celebration, scale]);

  return (
    <Modal visible={celebration !== null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Animated.View style={[styles.card, { transform: [{ scale }] }]}>
          <Text style={styles.confetti}>✨ 🎊 ✨</Text>
                    <Image
            source={require('@/assets/images/officer.png')}
            style={styles.officer}
            resizeMode="contain"
            accessibilityLabel="Habit Police officer"
          />
          <Text style={styles.title}>
            {celebration?.emoji} {celebration?.title}
          </Text>
          <Text style={styles.message}>{celebration?.message}</Text>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.button}>
            <Text style={styles.buttonText}>Nice!</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16, 31, 47, 0.8)',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    gap: 10,
    borderRadius: 20,
    backgroundColor: Palette.cream,
    padding: 24,
  },
  confetti: {
    fontSize: 22,
  },
    officer: {
    width: 120,
    height: 156,
  },
  title: {
    color: Palette.darkText,
    fontSize: 26,
    fontWeight: '800',
  },
  message: {
    color: Palette.darkMuted,
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
  },
  button: {
    minHeight: 48,
    minWidth: 160,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: Palette.coral,
    marginTop: 8,
  },
  buttonText: {
    color: Palette.onCoral,
    fontSize: 16,
    fontWeight: '800',
  },
});