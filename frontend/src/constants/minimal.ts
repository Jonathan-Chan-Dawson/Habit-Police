export const minimalThemes = {
  Paper: {
    bg: '#f6f5ef', sheet: '#fffefa', well: '#edece6', rule: '#e2e2d9', text: '#1c302f', dim: '#596965',
    tone: '#086c5c', on: '#ffffff', select: '#0d6a59', amber: '#914913', blue: '#255d9c', lilac: '#734ba4',
    rose: '#a13f57', incident: '#96364b', track: '#c1c8c3', partial: '#ccdff3', light: true,
  },
  Charcoal: {
    bg: '#17181a', sheet: '#242629', well: '#303236', rule: '#393b40', text: '#f7f7f4', dim: '#b4b8be',
    tone: '#8ce6c5', on: '#0a3028', select: '#80dfbd', amber: '#e7c28c', blue: '#95c5ff', lilac: '#c6afff',
    rose: '#ffadc2', incident: '#efacaa', track: '#585c62', partial: '#364e65', light: false,
  },
  Midnight: {
    bg: '#151f31', sheet: '#1f2f48', well: '#283c58', rule: '#354963', text: '#f8f9fe', dim: '#b2c5df',
    tone: '#95c3ff', on: '#0f253f', select: '#7de2bf', amber: '#e8c889', blue: '#96c7ff', lilac: '#c0adff',
    rose: '#ffb9bb', incident: '#efacaa', track: '#525f70', partial: '#354d6c', light: false,
  },
  Forest: {
    bg: '#102824', sheet: '#193a33', well: '#25463d', rule: '#325549', text: '#f1f9ec', dim: '#b0cbc0',
    tone: '#b2dfa3', on: '#17331c', select: '#a1deac', amber: '#f0c88d', blue: '#91d3e5', lilac: '#c9b9f5',
    rose: '#ffb6a1', incident: '#efacaa', track: '#4e6b66', partial: '#2f555c', light: false,
  },
};

export type MinimalTheme = (typeof minimalThemes)[keyof typeof minimalThemes];

// An absent override follows the device, including when it changes while the app is open.
export function resolveTheme(saved: keyof typeof minimalThemes | undefined, scheme: string | null | undefined) {
  return saved ?? (scheme === 'dark' ? 'Charcoal' : 'Paper');
}
