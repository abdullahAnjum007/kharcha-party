import { PropsWithChildren, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  PressableProps,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { colors, radii, spacing } from '@/theme';

export function Screen({ children, scroll = true }: PropsWithChildren<{ scroll?: boolean }>) {
  const content = <View style={styles.screenContent}>{children}</View>;
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.safeArea} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {content}
          </ScrollView>
        ) : (
          content
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Card({
  children,
  style,
  tone = 'default',
}: PropsWithChildren<{ style?: StyleProp<ViewStyle>; tone?: 'default' | 'raised' | 'lime' | 'orange' | 'purple' }>) {
  return <View style={[styles.card, toneStyles[tone], style]}>{children}</View>;
}

export function PrimaryButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, buttonStyles[variant], pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Text style={[styles.buttonLabel, variant !== 'primary' && styles.buttonLabelLight]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, hint, ...props }: TextInputProps & { label?: string; hint?: string }) {
  return (
    <View style={styles.fieldWrap}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.muted}
        selectionColor={colors.lime}
        style={styles.input}
        {...props}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Eyebrow({ children, color = colors.lime }: PropsWithChildren<{ color?: string }>) {
  return <Text style={[styles.eyebrow, { color }]}>{children}</Text>;
}

export function Title({ children }: PropsWithChildren) {
  return <Text style={styles.title}>{children}</Text>;
}

export function SectionTitle({ children, right }: PropsWithChildren<{ right?: ReactNode }>) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{children}</Text>
      {right}
    </View>
  );
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${Math.min(100, Math.max(0, value))}%` }]} />
    </View>
  );
}

export const tabBarTabs = [
  { name: 'home', href: '/home', icon: 'home-outline', iconActive: 'home', label: 'Home' },
  { name: 'voice', href: '/voice', icon: 'mic-outline', iconActive: 'mic', label: 'Voice log' },
  { name: 'sheet', href: '/sheet', icon: 'stats-chart-outline', iconActive: 'stats-chart', label: 'Sheet' },
] as const;

export function TabBarItem({
  icon,
  iconActive,
  label,
  isFocused,
  onPress,
  ...pressableProps
}: PressableProps & { icon: keyof typeof Ionicons.glyphMap; iconActive: keyof typeof Ionicons.glyphMap; label: string; isFocused?: boolean }) {
  return (
    <Pressable
      {...pressableProps}
      onPress={(event) => {
        onPress?.(event);
        if (!isFocused) {
          try {
            void Haptics.selectionAsync();
          } catch {
            // haptics unavailable on this device/build — ignore
          }
        }
      }}
      android_ripple={{ color: colors.lime, borderless: true, radius: 36 }}
      style={({ pressed }) => [styles.navItem, pressed && Platform.OS === 'ios' && styles.navItemPressed]}
    >
      <View style={[styles.navItemPill, isFocused && styles.navItemPillActive]}>
        <Ionicons name={isFocused ? iconActive : icon} size={19} color={isFocused ? colors.background : colors.muted} />
        {isFocused ? <Text style={styles.navLabelActive}>{label}</Text> : null}
      </View>
    </Pressable>
  );
}

// Note: `expo-router/ui`'s <TabList> must sit directly under <Tabs> (or be unwrapped one
// level via asChild) — the router statically scans that JSX for <TabTrigger> children to
// register routes, it doesn't render components to look inside them. So this wraps content
// passed to it via <TabList asChild><TabBarBackground>...triggers...</TabBarBackground></TabList>
// rather than building the TabList/TabTrigger tree itself.
export function TabBarBackground({ children }: PropsWithChildren) {
  return (
    <View style={styles.navFloatWrap} pointerEvents="box-none">
      <SafeAreaView edges={['bottom']} style={styles.navSafe}>
        <View style={styles.navPill}>
          <BlurView
            intensity={Platform.OS === 'ios' ? 60 : 90}
            tint={Platform.OS === 'ios' ? 'systemChromeMaterialDark' : 'dark'}
            experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
            style={styles.navPillFill}
          />
          <View style={[styles.navPillFill, styles.navPillOverlay]} />
          <View style={styles.nav}>{children}</View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const toneStyles = StyleSheet.create({
  default: { backgroundColor: colors.card },
  raised: { backgroundColor: colors.cardElevated },
  lime: { backgroundColor: colors.lime },
  orange: { backgroundColor: colors.orange },
  purple: { backgroundColor: colors.purple },
});

const buttonStyles = StyleSheet.create({
  primary: { backgroundColor: colors.lime },
  secondary: { backgroundColor: colors.cardElevated, borderWidth: 1, borderColor: colors.line },
  ghost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.line },
});

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scrollContent: { flexGrow: 1 },
  screenContent: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  card: { borderRadius: radii.large, padding: spacing.lg, overflow: 'hidden' },
  button: { minHeight: 56, borderRadius: radii.medium, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  buttonLabel: { color: colors.background, fontSize: 16, fontWeight: '900', letterSpacing: 0.1 },
  buttonLabelLight: { color: colors.white },
  pressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.45 },
  fieldWrap: { gap: spacing.xs },
  fieldLabel: { color: colors.white, fontSize: 14, fontWeight: '700' },
  input: { minHeight: 56, backgroundColor: colors.card, color: colors.white, borderRadius: radii.medium, borderWidth: 1, borderColor: colors.line, paddingHorizontal: spacing.md, fontSize: 17, fontWeight: '600' },
  hint: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  eyebrow: { fontSize: 12, fontWeight: '900', letterSpacing: 1.4, textTransform: 'uppercase' },
  title: { color: colors.white, fontSize: 38, lineHeight: 42, fontWeight: '900', letterSpacing: -1.2 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
  sectionTitle: { color: colors.white, fontSize: 21, fontWeight: '900', letterSpacing: -0.4 },
  progressTrack: { height: 10, borderRadius: radii.pill, backgroundColor: colors.line, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: radii.pill, backgroundColor: colors.lime },
  navFloatWrap: { backgroundColor: 'transparent', paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  navSafe: { backgroundColor: 'transparent' },
  navPill: {
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
    borderRadius: 999,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  navPillFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  navPillOverlay: {
    backgroundColor: Platform.OS === 'ios' ? 'rgba(17,16,15,0.35)' : 'rgba(17,16,15,0.6)',
  },
  nav: { flexDirection: 'row', paddingHorizontal: spacing.xs, paddingVertical: spacing.xs },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  navItemPressed: { opacity: 0.5 },
  navItemPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, overflow: 'hidden', backgroundColor: 'transparent' },
  navItemPillActive: { backgroundColor: colors.lime },
  navLabelActive: { color: colors.background, fontSize: 12, fontWeight: '800' },
});
