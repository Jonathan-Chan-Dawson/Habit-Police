import { router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, type Ref, useId } from 'react';
import { Image } from 'expo-image';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useWindowDimensions, KeyboardAvoidingView, Modal, Platform, StyleSheet, type PressableProps, type ViewStyle, type StyleProp, type TextProps, type ScrollViewProps } from 'react-native';
import { Pressable, ScrollView, Text, View } from '@/components/themed';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, column, palette, typeface, type Area } from '@/constants/precinct';
import { useSession } from '@/features/session';
import { Officer } from './art/officer';
import { Icon } from './art/symbols';

export const row = { flexDirection: 'row', alignItems: 'center', gap: 10 } as const;
export const center = { alignItems: 'center', justifyContent: 'center' } as const;
export function Label({
  size = 16,
  weight = 'body',
  color = colors.paper as string,
  style,
  ...props
}: TextProps & { size?: number; weight?: keyof typeof typeface; color?: string }) {
  return (
    <Text {...props} style={[{ fontSize: size, fontFamily: typeface[weight], color }, style]} />
  );
}
export function Button({
  style,
  onPress,
  silent = false,
  ...props
}: Omit<PressableProps, 'style'> & { ref?: Ref<React.ComponentRef<typeof View>>; style?: StyleProp<ViewStyle>; silent?: boolean }) {
  const { withClick } = useSession();
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onPress={silent || !onPress ? onPress : (event) => withClick(() => onPress(event))}
      style={({ pressed }) => [
        { minHeight: 44, justifyContent: 'center' },
        style,
        pressed && { opacity: 0.72, transform: [{ scale: 0.97 }] },
      ]}
    />
  );
}
export function ActionDialog({ title, onCancel, children }: {
  title: string;
  onCancel: () => void;
  children: ReactNode;
}) {
  return (
    <Modal transparent onRequestClose={onCancel}>
      <KeyboardAvoidingView accessibilityViewIsModal behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[center, { flex: 1, backgroundColor: '#060d1bc9', padding: 20 }]}>
        <Pressable
          accessible={false}
          focusable={false}
          style={{ position: 'absolute', inset: 0 }}
          onPress={onCancel}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{
            flexGrow: 0,
            width: '100%',
            maxWidth: 370,
            borderRadius: 22,
            backgroundColor: '#22334f',
            borderWidth: 1,
            borderColor: '#405371',
          }}
          contentContainerStyle={{ padding: 20, gap: 14 }}
        >
          <Label accessibilityRole="header" size={20} weight="heavy">
            {title}
          </Label>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ConfirmDialog({
  title,
  detail,
  action,
  cancel = 'Cancel',
  icon = 'trash',
  onCancel,
  onConfirm,
  disabled = false,
}: {
  title: string;
  detail: string;
  action: string;
  cancel?: string;
  icon?: 'check' | 'trash' | 'close' | 'settings' | 'history';
  onCancel: () => void;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  return (
    <ActionDialog title={title} onCancel={onCancel}>
      <Label color={colors.muted}>{detail}</Label>
      <Button
        style={[center, { backgroundColor: icon === 'check' ? '#ffffff0d' : colors.blue, borderRadius: 14 }]}
        onPress={onCancel}
      >
        <Label color={icon === 'check' ? colors.blue : colors.ink} weight="heavy">
          {cancel}
        </Label>
      </Button>
      <Button
        disabled={disabled}
        style={[
          row,
          center,
          {
            backgroundColor: icon === 'check' ? '#76e2bc' : '#ff76651c',
            borderRadius: 14,
            opacity: disabled ? 0.5 : 1,
          },
        ]}
        onPress={onConfirm}
      >
        <Icon name={icon} size={19} color={icon === 'check' ? colors.ink : '#ffaaa6'} />
        <Label style={{ flexShrink: 1, textAlign: 'center' }} color={icon === 'check' ? colors.ink : '#ffaaa6'} weight="heavy">
          {action}
        </Label>
      </Button>
    </ActionDialog>
  );
}

// Tall artwork keeps the corridor and courtyard edges in frame on phones.
export const departmentArt = {
  jail: {
    tall: require('@/assets/images/departments/jail-mobile.webp'),
    square: require('@/assets/images/departments/jail.webp'),
  },
  academy: {
    tall: require('@/assets/images/departments/academy-mobile.webp'),
    square: require('@/assets/images/departments/academy.webp'),
  },
};

function DepartmentScene({ area, profile }: { area: Exclude<Area, 'hq'>; profile: boolean }) {
  const { width, height } = useWindowDimensions();
  const id = 'department' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const portrait = height > width * 1.3;
  const bg = palette[area].bg;
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={StyleSheet.absoluteFill}
    >
      <Image
        source={departmentArt[area][portrait ? 'tall' : 'square']}
        contentFit="cover"
        contentPosition="center"
        style={[StyleSheet.absoluteFill, { opacity: profile ? 0.23 : area === 'jail' ? 0.72 : 0.59 }]}
      />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset={0} stopColor={bg} stopOpacity={0.84} />
            <Stop offset={0.24} stopColor={bg} stopOpacity={0.04} />
            <Stop offset={0.6} stopColor={bg} stopOpacity={portrait ? 0.24 : 0.12} />
            <Stop offset={1} stopColor={bg} stopOpacity={portrait ? 0.35 : 0.72} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
        {!profile && <Rect width="100%" height="100%" fill={colors.ink} opacity={0.18} />}
      </Svg>
    </View>
  );
}

export function Screen({
  title,
  area = 'hq',
  back = false,
  onBack,
  headerAction,
  scrollRef,
  offline,
  backdrop,
  footer,
  children,
  ...scroll
}: {
  title: string;
  area?: Area;
  back?: boolean;
  onBack?: () => void;
  headerAction?: ReactNode;
  backdrop?: ReactNode;
  offline?: ReactNode;
  // Stays in place below the scrolling content.
  footer?: ReactNode;
  scrollRef?: React.Ref<React.ComponentRef<typeof ScrollView>>;
  children: ReactNode;
} & ScrollViewProps) {
  const { fromHistory } = useLocalSearchParams();
  const { missionCount, setPanel, playtest, testDays, error, data, reload, motion, cue, preferences, appearance } =
    useSession();
  const { width, fontScale } = useWindowDimensions();
  // Static web previews have no viewport yet. Keep the loading header identical on first paint.
  const showLabel =
    !headerAction && !!data &&
    Math.min(width, column.maxWidth) >=
      (title.length > 12 ? 450 : missionCount ? 410 : 384) * Math.max(1, fontScale) &&
    missionCount < 100;
  const theme = palette[area];
  return (
    <SafeAreaView
      edges={back ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: appearance.minimal ? appearance.background : theme.bg }}
    >
      {!error && !!data && appearance.backgrounds && (backdrop ?? (
        area !== 'hq' && preferences[`${area}Background`] && <DepartmentScene area={area} profile={back} />
      ))}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[column, { flex: 1 }]}
      >
        <View style={[row, { paddingHorizontal: 10, paddingVertical: 9 }]}>
          <Button
            accessibilityLabel={back ? 'Back' : 'Open menu'}
            onPress={() => {
              cue(back ? 'exit' : 'header');
              if (!back) return setPanel('Menu');
              if (onBack) return onBack();
              if (router.canGoBack()) router.back();
              else router.replace('/');
              if (fromHistory === '1') setPanel('Case History');
            }}
            style={[center, { width: 44 }]}
          >
            <Icon name={back ? 'back' : 'menu'} size={25} />
          </Button>
          {playtest && back && (
            <Button
              accessibilityLabel="Dev tools"
              style={[center, { width: 44 }]}
              onPress={() => {
                cue('header');
                setPanel('Dev tools');
              }}
            >
              <Icon name="calendar" size={20} color={testDays ? colors.gold : colors.blue} />
            </Button>
          )}
          <Label
            accessibilityRole={title === 'Habit Police' ? 'button' : 'header'}
            accessibilityLabel={title === 'Habit Police' ? 'Habit Police, return to HQ' : title}
            onPress={title === 'Habit Police' ? () => {
              setPanel(undefined);
              if (back) router.dismissTo('/');
              else if (onBack) onBack();
              else scrollRef && 'current' in scrollRef && scrollRef.current?.scrollTo({ y: 0 });
            } : undefined}
            size={22}
            weight="heavy"
            style={{
              textAlign: 'center',
              flex: 1,
              marginLeft: showLabel && !(playtest && back) ? (missionCount ? 70 : 56) : 0,
            }}
          >
            {title}
          </Label>
          {headerAction ?? <Button
            style={[
              center,
              row,
              { gap: 5, width: showLabel ? (missionCount ? 114 : 100) : 44 },
              showLabel && { backgroundColor: theme.panel, borderRadius: 22 },
            ]}
            disabled={!data}
            accessibilityLabel={`Dispatch, ${missionCount} open mission${missionCount === 1 ? '' : 's'}`}
            accessibilityHint="Open optional missions, filed reports and case history"
            onPress={() => {
              cue('header');
              setPanel('Missions');
            }}
          >
            <Icon name="missions" size={showLabel ? 18 : 24} color={theme.accent} />
            {showLabel && (
              <Label size={13} weight="heavy">
                Dispatch
              </Label>
            )}
            {missionCount > 0 && (
              <View
                style={[
                  center,
                  {
                    position: showLabel ? 'relative' : 'absolute',
                    top: 0,
                    right: 0,
                    minWidth: 19,
                    minHeight: 19,
                    borderRadius: 11,
                    backgroundColor: colors.gold,
                    borderWidth: 1,
                    borderColor: theme.bg,
                  },
                ]}
              >
                <Label color={colors.ink} size={11} weight="heavy">
                  {missionCount}
                </Label>
              </View>
            )}
          </Button>}
        </View>
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          {...scroll}
          contentContainerStyle={[
            { paddingHorizontal: 18, paddingBottom: 20, paddingTop: 6, flexGrow: 1, gap: 14 },
            scroll.contentContainerStyle,
          ]}
        >
          {error && offline ? offline : error ? (
            <View style={[center, { flexGrow: 1, gap: 14 }]}>
              <Officer size={160} motion={motion} thinking happy={false} />
              <Label size={22} weight="heavy">
                Connection paused
              </Label>
              <Label
                accessibilityRole="alert"
                color={colors.muted}
                style={{ textAlign: 'center', maxWidth: 280 }}
              >
                {error}
              </Label>
              <Button
                onPress={reload}
                style={[
                  center,
                  {
                    paddingHorizontal: 24,
                    backgroundColor: colors.blue,
                    borderRadius: 16,
                    minHeight: 50,
                  },
                ]}
              >
                <Label weight="heavy" color={colors.ink}>
                  Retry connection
                </Label>
              </Button>
            </View>
          ) : data ? (
            children
          ) : (
            <View style={[center, { flexGrow: 1, gap: 14 }]}>
              <Officer size={126} motion={motion} happy={false} thinking />
              <Label accessibilityLiveRegion="polite" color={colors.muted}>
                Opening the Compounds…
              </Label>
            </View>
          )}
        </ScrollView>
        {footer}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Segments<T extends string>({
  silent = false,
  items,
  current,
  onChange,
  area = 'hq',
}: {
  items: readonly T[];
  silent?: boolean;
  current: T;
  onChange: (value: T) => void;
  area?: Area;
}) {
  const theme = palette[area];
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: area === 'hq' ? '#0003' : '#08151da6',
        padding: 4,
        borderRadius: 16,
      }}
    >
      {items.map((item) => (
        <Button
          key={item}
          accessibilityState={{ selected: item === current }}
          silent={silent}
          onPress={() => onChange(item)}
          style={[
            center,
            {
              flex: 1,
              paddingHorizontal: 3,
              borderRadius: 12,
              backgroundColor: item === current ? theme.panel : 'transparent',
            },
          ]}
        >
          <Label
            weight="bold"
            size={13}
            style={{ textAlign: 'center' }}
            color={item === current ? theme.accent : colors.muted}
          >
            {item}
          </Label>
        </Button>
      ))}
    </View>
  );
}
export function ListLink({
  title,
  icon,
  onPress,
}: {
  title: string;
  icon: ReactNode;
  onPress: () => void;
}) {
  return (
    <Button
      onPress={onPress}
      style={[row, { minHeight: 58, gap: 12, marginVertical: 3, paddingHorizontal: 12,
        borderRadius: 15, backgroundColor: '#243650' }]}
    >
      <View style={[center, { backgroundColor: colors.ink, borderRadius: 11, width: 36, height: 36 }]}>
        {icon}
      </View>
      <Label weight="bold" style={{ flex: 1 }}>
        {title}
      </Label>
      <Icon name="right" size={16} color={colors.muted} />
    </Button>
  );
}
