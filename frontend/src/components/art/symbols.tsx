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
  pin:'M8 3h8l-1 7 4 4v1H5v-1l4-4-1-7M12 15v7',
  target: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 12h.1',
  plus: 'M5 12h14M12 5v14',
  ask: 'M14 4H9a7 7 0 0 0-5 12l-1 5 5-2h5a8 8 0 0 0 8-8M17 2l1.4 3.6L22 7l-3.6 1.4L17 12l-1.4-3.6L12 7l3.6-1.4Z M7 12h4',
  clip: 'M20 11L11 20A5.7 5.7 0 0 1 3 12l9-9a4 4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8',
  check: 'M5 12l5 5L20 6',
  history: 'M3 10a9 9 0 1 1 1 7M3 4v6h6M12 7v5l4 2',
  phone: 'M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4q0 2-3 1C10 20 4 14 3 6Q2 3 4 3Z',
  search: 'M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0Zm-2 5 6 6',
  idea: 'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9ZM10 21h4',
  info: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 11v6M12 7v.4',
  menu: 'M3 6h18M3 12h14M3 18h18',
  right: 'M9 5l7 7-7 7',
  down: 'M6 9l6 6 6-6',
  up: 'M6 15l6-6 6 6',
  back: 'M20 12H4m7-7-7 7 7 7',
  close: 'M6 6l12 12M6 18L18 6',
  send: 'M12 20V4M5 11l7-7 7 7',
  missions: 'M8 5H5Q3 5 3 7v13q0 2 2 2h13q2 0 2-2V7q0-2-2-2h-3M8 3h7v4H8ZM8 14l2.5 2.5L16 11',
  profile: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 1 1 16 0',
  settings:
    'M3 6h4m4 0h10M3 18h10m4 0h4M7 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M13 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  jail: 'M21 10V8a2 2 0 0 0-2-2h-7L9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h6M2 9h9M14 15v-2a3 3 0 0 1 6 0v2M13 15h8v6h-8z',
  academy: 'M12 2L3 6v5q0 7 9 11 9-4 9-11V6Z M8 11l4-3 4 3M8 15l4-3 4 3',
  hq: 'M12 2L3 6v5Q3 18 12 22Q21 18 21 11V6Z',
};
export function Icon({
  name,
  size = 23,
  color = '#f7f8ff',
}: {
  name: keyof typeof paths;
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={paths[name]}
        stroke={color}
        strokeWidth="1.9"
        fill="none"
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
