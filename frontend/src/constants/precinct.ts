export const colors = {
  paper: '#fffaf1',
  muted: '#b4c4db',
  blue: '#87baff',
  primary: '#397afa',
  gold: '#ffcc65',
  ink: '#101a2b',
  line: '#ffffff1c',
};
export const palette = {
  hq: { bg: '#151f31', panel: '#253550', accent: colors.blue },
  jail: { bg: '#1d212e', panel: '#2d3243', accent: '#ffc069' },
  academy: { bg: '#122b29', panel: '#203f3b', accent: '#76e2bc' },
};
export type Area = keyof typeof palette;
export const typeface = { body: 'NunitoSemi', bold: 'NunitoBold', heavy: 'NunitoHeavy' };
export const column = { width: '100%', maxWidth: 520, alignSelf: 'center' } as const;
