import { paint, usePalette } from '../themed';
import Svg, { Circle, Path, Rect, G } from 'react-native-svg';
export function Star({ x, y, size, color }: { x: number; y: number; size: number; color: string }) {
  return (
    <Path
      transform={`translate(${x} ${y}) scale(${size / 10})`}
      fill={color}
      d="M0 -10L3 -3.5L10 -3L5 2L6 9L0 6L-6 9L-5 2L-10 -3L-3 -3.5Z"
    />
  );
}
const paths = {
  today: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3.5 3.5L17 9',
  habits: 'M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
  shieldCheck: 'M12 2L3 6v5q0 7 9 11 9-4 9-11V6ZM8 11l3 3 5-5',
  clock: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 6.5V12l3.5 2',
  pages: 'M12 6Q8 3 2 4.5v14Q8 17 12 20q4-3 10-1.5v-14Q16 3 12 6v14',
  undo: 'M9 4L3 10L9 16M3 10H14A6 6 0 0 1 14 22H11',
  repeat: 'M16 2l4 4-4 4M20 6H7a4 4 0 0 0-4 4v2M8 22l-4-4 4-4M4 18h13a4 4 0 0 0 4-4v-2',
  flame: 'M12 22a8 8 0 0 1-8-8c0-3 1.6-5.3 4-7.4 0 2 .6 3.2 1.6 4C12 8.3 13 5.5 12 2c4.6 2.9 8 7.3 8 12a8 8 0 0 1-8 8ZM12 22c-4.5-1.6-3.3-5.2.5-8.5 2.4 3 4 6.3-.5 8.5Z',
  more: 'M4 12a.68.68 0 1 0 1.36 0a.68.68 0 1 0-1.36 0M11.32 12a.68.68 0 1 0 1.36 0a.68.68 0 1 0-1.36 0M18.64 12a.68.68 0 1 0 1.36 0a.68.68 0 1 0-1.36 0',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3M5 10h14q2 0 2 2v7q0 2-2 2H5q-2 0-2-2v-7q0-2 2-2M12 14v3',
  sound: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q6 7 0 14',
  enlarge: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
  shrink: 'M9 3v6H3M21 9h-6V3M15 21v-6h6M3 15h6v6',
  pause: 'M8 5v14M16 5v14',
  play: 'M6 4l13 8-13 8z',
  copy: 'M10 9h9q2 0 2 2v8q0 2-2 2h-8q-2 0-2-2v-8q0-2 1-2zM5 15H4q-1 0-1-2V5q0-2 2-2h8q2 0 2 2v1',
  bookmark: 'M5 21V5q0-2 2-2h10q2 0 2 2v16l-7-5z',
  pencil: 'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4M13 21h8',
  mood: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M8 14q4 5 8 0M8.5 9h.1m6.8 0h.1',
  heart: 'M12 21 3.7 12.5C-2 5.8 6 0 12 6.3 18 0 26 5.8 20.3 12.5Z',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 13q0 2 2 2h8q2 0 2-2l1-13M10 10v7m4-7v7',
  calendar: 'M4 5h16q1 0 1 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 1-2ZM8 3v4m8-4v4M3 10h18M8 15h3',
  schedule: 'M10 20H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v4M7 2v4m9-4v4M3 9h17M22 17a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM17 14.5V17l1.7 1',
  watch: 'M2 12Q6 4.8 12 4.8T22 12Q18 19.2 12 19.2T2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  footprints: 'M4.5 14C3 11 2.5 6.5 5.5 6c3.4-.5 4.7 4.2 4 7.4zM5 17.5l4.6-.6.2 1.7a2.3 2.3 0 1 1-4.6.6zM19.5 10C21 7 21.5 2.5 18.5 2c-3.4-.5-4.7 4.2-4 7.4zM19 13.5l-4.6-.6-.2 1.7a2.3 2.3 0 1 0 4.6.6z',
  target: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 12h.1',
  plus: 'M5 12h14M12 5v14',
  ask: 'M21.5 11.4c0 4.9-4.3 8.7-9.5 8.7a10 10 0 0 1-4.1-.85L3 20.8l1.3-4.5a8.1 8.1 0 0 1-1.8-4.9c0-4.8 4.3-8.6 9.5-8.6s9.5 3.8 9.5 8.6ZM8 11.5h.15m3.8 0h.15m3.8 0h.15',
  clip: 'M20 11L11 20A5.7 5.7 0 0 1 3 12l9-9a4 4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8',
  check: 'M5 12l5 5L20 6',
  history: 'M3 10a9 9 0 1 1 1 7M3 4v6h6M12 7v5l4 2',
  phone:
    'M6.7 2.8H5A2.3 2.3 0 0 0 2.7 5.4c1 8.3 7.6 14.9 15.9 15.9a2.3 2.3 0 0 0 2.6-2.3v-1.7c0-1-.6-1.7-1.5-2l-3.2-1a2 2 0 0 0-2 .5l-1.3 1.3a15 15 0 0 1-5.3-5.3l1.3-1.3a2 2 0 0 0 .5-2l-1-3.2a2 2 0 0 0-2-1.5Z',
  search: 'M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0Zm-2 5 6 6',
  idea: 'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9ZM10 21h4',
  info: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 11v6M12 7v.4',
  menu: 'M3 6h18M3 12h14M3 18h18',
  right: 'M9 5l7 7-7 7',
  down: 'M6 9l6 6 6-6',
  archive: 'M3 4h18v5H3z M5 9v10q0 1 1 1h12q1 0 1-1V9 M10 13h4',
  up: 'M6 15l6-6 6 6',
  back: 'M20 12H4m7-7-7 7 7 7',
  forward: 'M4 12h16m-7-7 7 7-7 7',
  close: 'M6 6l12 12M6 18L18 6',
  send: 'M12 20V4M5 11l7-7 7 7',
  missions: 'M8 5H5Q3 5 3 7v13q0 2 2 2h13q2 0 2-2V7q0-2-2-2h-3M8 3h7v4H8ZM8 14l2.5 2.5L16 11',
  profile: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 1 1 16 0',
  scenery: 'M3 5q0-2 2-2h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2zM3 17l5-5 4 4 5-6 4 5M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  accessibility: 'M14 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M3 8q9 3 18 0M12 10v4m-5 8 5-8 5 8',
  settings:
    'M3 6h4m4 0h10M3 18h10m4 0h4M7 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M13 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  jail: 'M21 10V8a2 2 0 0 0-2-2h-7L9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h6M2 9h9M14 15v-2a3 3 0 0 1 6 0v2M13 15h8v6h-8z',
  academy: 'M12 2L3 6v5q0 7 9 11 9-4 9-11V6Z M8 11l4-3 4 3M8 15l4-3 4 3',
  hq: 'M12 2L3 6v5Q3 18 12 22Q21 18 21 11V6Z',
};
export function Icon({
  name,
  size = 23,
  color: tint = '#f7f8ff',
}: {
  name: keyof typeof paths;
  size?: number;
  color?: string;
}) {
  const color = paint(usePalette(), tint);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={paths[name]}
        stroke={color}
        strokeWidth="1.9"
        fill={name === 'play' ? color : 'none'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {name === 'hq' && <Star x={12} y={11} size={5} color={color} />}
    </Svg>
  );
}

export function Insignia({ kind, size = 38 }: { kind: 'jail' | 'academy'; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {kind === 'jail' ? (
        <G>
          <Path d="M13 24V15a11 11 0 0 1 22 0V24" fill="none" stroke="#ccd8ed" strokeWidth="6" />
          <Rect x="5" y="18" width="38" height="28" rx="7" fill="#e78227" />
          <Rect x="5" y="17" width="38" height="25" rx="7" fill="#ffbc46" />
          <Path
            d="M10 24Q10 21 14 21H24"
            fill="none"
            stroke="#ffe59b"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <Circle cx="24" cy="28" r="4" fill="#573341" />
          <Path d="M22 29H26L27 37H21Z" fill="#573341" />
        </G>
      ) : (
        <G>
          <Path d="M2 3H17L29 23H14Z" fill="#6ba4ff" />
          <Path d="M46 3H31L19 23H34Z" fill="#ee6757" />
          <Path d="M9 3l9 16M39 3L30 19" stroke="#fff6db" strokeWidth="3" />
          <Circle cx="24" cy="30" r="17" fill="#ed9324" />
          <Circle cx="24" cy="28" r="15" fill="#ffc044" stroke="#ffe491" strokeWidth="3" />
          <Star x={24} y={28} size={10} color="#a45125" />
        </G>
      )}
    </Svg>
  );
}
