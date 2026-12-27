import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/** Mobile Safari and Chrome can shrink only the visual viewport when typing. */
export function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const v = window.visualViewport;
    if (!v) return;
    const resize = () => setInset(v.scale === 1 ? Math.max(0, window.innerHeight - v.height) : 0);
    resize();
    v.addEventListener('resize', resize);
    return () => v.removeEventListener('resize', resize);
  }, []);
  return inset;
}
