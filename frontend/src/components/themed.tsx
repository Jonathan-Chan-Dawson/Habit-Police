import { createContext, useContext, type ComponentPropsWithRef } from 'react';
import * as Native from 'react-native';
import type { MinimalTheme } from '@/constants/minimal';
import { colors, habitColors, palette } from '@/constants/precinct';

// A null palette keeps Detective's original colors, including illustrated scenes.
export const MinimalPalette = createContext<MinimalTheme | null>(null);
export const usePalette = () => useContext(MinimalPalette);

// Shared styles predate themes and include translucent versions of the same inks.
// Resolve the base color at render time so mounted screens and dialogs update together.
const roles = new Map<string, keyof Omit<MinimalTheme, 'light'>>();
function role(key: keyof Omit<MinimalTheme, 'light'>, ...values: string[]) {
  for (const value of values) roles.set(value, key);
}
role('text', colors.paper, '#f7f8ff');
role('dim', colors.muted, '#bfdfd4', '#c5cedb', '#8196b4', '#96b2d4');
role('tone', colors.blue, '#80b9ff', '#85bbff', '#85bcff', '#a6cbff', '#80d6ff');
role('select', habitColors.academy, palette.academy.accent, '#71e3bd', '#73e1c3', '#78e4c7', '#79e3ca', '#79e4ca',
  '#7ae3cb', '#83e5ce', '#83e6c8', '#91ebd3', '#93ead3', '#a0ebd2', '#79e6c9', '#77e5c6', '#7de5ce');
role('amber', habitColors.jail, habitColors.resisted, colors.gold, palette.jail.accent, '#ffbe55', '#ffcf66', '#ffcf65', '#ffce55', '#ffca83', '#ffd173');
role('incident', colors.incident);
role('lilac', '#c5adff', '#cdb9ff', '#ceb4ff', '#cfb1ff', '#c8b5ff');
role('rose', '#ff7385', '#ff8074', '#ff9587', '#ff98a9', '#ff9aa9', '#ff9aaa', '#ffa99b', '#ffaaa6', '#ffab92', '#ffabb9');
role('sheet', palette.hq.panel, palette.jail.panel, palette.academy.panel, '#1e2e47', '#1d2c44',
  '#22334f', '#223551', '#20314a', '#20334c', '#202f46', '#202f48', '#19283e', '#233550', '#242c3d');
role('well', colors.ink, '#081526', '#111e32', '#18263d', '#2a425c', '#2b405e', '#2b4161', '#293c59');
role('bg', palette.hq.bg, palette.academy.bg, palette.jail.bg, '#101b2e');
role('sheet', '#112938', '#131e31', '#142138', '#142238', '#152338', '#162239', '#17283e', '#1d213d',
  '#1d2e46', '#20273c', '#203e4a', '#21314a', '#22334c', '#253a58', '#263b56', '#302d38', '#303141');
role('well', '#08151d', '#091728', '#09172d', '#0a1420', '#0b1d27', '#0c1626', '#0c192a', '#0d1b2c',
  '#101b2b', '#101b2c', '#101b30', '#101c2d', '#101c30', '#101d30', '#101d33', '#102724', '#102d32',
  '#111d30', '#121a35', '#122039', '#13263a', '#142135', '#14243b', '#142539', '#152339', '#15243b',
  '#19404b', '#1c4948', '#243650', '#243958', '#253b57', '#273754', '#283b59', '#283e5c', '#293f5e',
  '#2a4264', '#2b4262', '#2b4460', '#2d4661', '#302f50', '#304462', '#314f71', '#332f50', '#353657',
  '#385453', '#393134', '#3b3040', '#413442', '#415570', '#42495c', '#44341f', '#48291f', '#483536');
role('rule', '#334969', '#162235', '#2e4058', '#314158', '#334962', '#344962', '#35465c', '#3c5068', '#3d5373',
  '#405371', '#405d81', '#415675', '#4a6186', '#537697', '#627798');
role('well', '#17263a', '#193e45', '#233650', '#344866', '#122e2b', '#103d3b', '#572036', '#13234c', '#07323d');
role('sheet', '#12263f', '#1b3639', '#292b39', '#192941', '#292a38', '#153331', '#18283f');
role('lilac', '#cebcff', '#a894f8', '#b6a7ff', '#dfaeff');
role('select', '#87e6ce', '#75dbb2', '#8de2d4', '#85d6cb', '#78e6cc');
role('blue', '#8fc4fc', '#66caff', '#91c8ff', '#8ddaff');
role('amber', '#ffad65', '#ffd067', '#ffd197', '#f2b388', '#ffbf75', '#ffcf78');
role('rose', '#ff9fb2', '#ff9792', '#ff9ca4', '#ff9e8d');
role('track', '#525f70', '#495065', '#545365', '#405674');
role('partial', '#354d6c');

type Paint = 'text' | 'fill' | 'line';
export function paint(theme: MinimalTheme | null, color: string, kind: Paint = 'text'): string {
  if (!theme || !color.startsWith('#')) return color;
  const base = color.slice(0, 7).toLowerCase();
  const alpha = color.slice(7);
  if (base === '#0003' && kind === 'fill') return theme.well;
  if (base === '#ffffff' && alpha) return kind === 'line' ? theme.rule : theme.text + alpha;
  const token = roles.get(base);
  if (token === 'sheet' || token === 'well' || token === 'bg') {
    if (kind === 'text') return (theme.light ? theme.text : theme.on) + alpha;
    if (kind === 'line') return theme.rule;
    return theme[token] + alpha;
  }
  if (kind === 'text' && token === 'rule') return theme.dim;
  // The date badge and report paper keep their original light stock and dark lettering.
  if (kind === 'fill' && token === 'text' && !alpha) return color;
  if (token) {
    if (kind === 'fill' && !alpha && theme.light) {
      if (token === 'amber' || token === 'tone' || token === 'select' || token === 'rose' || token === 'lilac')
        return theme[token] + '26';
    }
    return theme[token] + alpha;
  }
  return color;
}

function themedStyle<T extends Native.ViewStyle>(theme: MinimalTheme | null, style: Native.StyleProp<T>) {
  if (!theme || !style) return style;
  const flat = Native.StyleSheet.flatten(style);
  if (!flat) return style;
  let overrides: Record<string, string> | undefined;
  for (const key in flat) {
    const kind = key === 'color' ? 'text' : key === 'backgroundColor' ? 'fill'
      : key.startsWith('border') && key.endsWith('Color') ? 'line' : null;
    if (!kind) continue;
    const value = flat[key];
    if (typeof value !== 'string') continue;
    const resolved = paint(theme, value, kind);
    if (resolved !== value) (overrides ??= {})[key] = resolved;
  }
  return overrides ? [style, overrides] : style;
}

// React 19 passes refs through props. Keep the native nodes, accessibility and input APIs.
export function View({ style, ...props }: ComponentPropsWithRef<typeof Native.View>) {
  return <Native.View {...props} style={themedStyle(usePalette(), style)} />;
}
export function Text({ style, ...props }: ComponentPropsWithRef<typeof Native.Text>) {
  return <Native.Text {...props} style={themedStyle(usePalette(), style)} />;
}
export function TextInput({ style, ...props }: ComponentPropsWithRef<typeof Native.TextInput>) {
  const theme = usePalette();
  return <Native.TextInput {...props} style={themedStyle(theme, style)}
    placeholderTextColor={theme?.dim ?? props.placeholderTextColor}
    keyboardAppearance={theme?.light ? 'light' : props.keyboardAppearance} />;
}
export function ScrollView({ style, contentContainerStyle, ...props }: ComponentPropsWithRef<typeof Native.ScrollView>) {
  const theme = usePalette();
  return <Native.ScrollView {...props} style={themedStyle(theme, style)}
    contentContainerStyle={themedStyle(theme, contentContainerStyle)} />;
}
export function Pressable({ style, ...props }: ComponentPropsWithRef<typeof Native.Pressable>) {
  const theme = usePalette();
  return <Native.Pressable {...props} style={typeof style === 'function'
    ? state => themedStyle(theme, style(state)) : themedStyle(theme, style)} />;
}
