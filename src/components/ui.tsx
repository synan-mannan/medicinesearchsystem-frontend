import { useEffect, useState, type ReactNode } from 'react'
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native'

export const colors = {
  ink: '#161616',
  muted: '#6E6A63',
  paper: '#F6F4F0',
  card: '#FFFFFF',
  line: '#161616',
  subtleLine: '#E4E0D8',
  forest: '#1C1C1C',
  terracotta: '#C4472E',
  sage: '#2E7D4F',
  gold: '#A37B24',
  acid: '#F3F1EB',
  blue: '#2C5282',
  errorBg: '#FBF6F4',
  okBg: '#F4F8F5',
  warnBg: '#FBF8F1',
}

export const monoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, SFMono-Regular, Menlo, monospace',
})

const easeOut = Easing.bezier(0.22, 1, 0.36, 1)

function useMotion(initial: number) {
  const [value] = useState(() => new Animated.Value(initial))
  return value
}

export const navigationTheme = {
  headerStyle: {
    backgroundColor: colors.paper,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.subtleLine,
  },
  headerTintColor: colors.ink,
  headerShadowVisible: false,
  headerTitleAlign: 'left' as const,
  headerTitleStyle: {
    fontWeight: '600' as const,
    fontSize: 16,
    color: colors.ink,
    letterSpacing: -0.2,
  },
  contentStyle: { backgroundColor: colors.paper },
  animation: 'fade_from_bottom' as const,
}

export function AnimatedEntrance({
  children,
  index = 0,
  style,
}: {
  children: ReactNode
  index?: number
  style?: StyleProp<ViewStyle>
}) {
  const opacity = useMotion(0)
  const translateY = useMotion(14)

  useEffect(() => {
    const delay = Math.min(index, 8) * 60
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 480,
        delay,
        easing: easeOut,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 520,
        delay,
        easing: easeOut,
        useNativeDriver: true,
      }),
    ]).start()
  }, [index, opacity, translateY])

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  )
}

export function Expand({ visible, children }: { visible: boolean; children: ReactNode }) {
  const progress = useMotion(visible ? 1 : 0)
  const [contentHeight, setContentHeight] = useState(0)

  useEffect(() => {
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: 320,
      easing: easeOut,
      useNativeDriver: false,
    }).start()
  }, [progress, visible])

  if (contentHeight === 0) {
    return (
      <View
        pointerEvents="none"
        onLayout={(event) => {
          const next = event.nativeEvent.layout.height
          if (next > 0) setContentHeight(next)
        }}
        style={{ position: 'absolute', opacity: 0, left: 0, right: 0 }}
      >
        {children}
      </View>
    )
  }

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={{
        height: progress.interpolate({ inputRange: [0, 1], outputRange: [0, contentHeight] }),
        opacity: progress,
        overflow: 'hidden',
      }}
    >
      <View style={{ height: contentHeight }}>{children}</View>
    </Animated.View>
  )
}

export function AnimatedNumber({ value, style }: { value: number; style?: StyleProp<TextStyle> }) {
  const animated = useMotion(value)
  const [shown, setShown] = useState(value)

  useEffect(() => {
    const id = animated.addListener(({ value: current }) => setShown(Math.round(current)))
    Animated.timing(animated, {
      toValue: value,
      duration: 560,
      easing: easeOut,
      useNativeDriver: false,
    }).start()
    return () => animated.removeListener(id)
  }, [animated, value])

  return <Text style={style}>{shown}</Text>
}

export function PulseDot({
  color = colors.sage,
  active = true,
  size = 8,
}: {
  color?: string
  active?: boolean
  size?: number
}) {
  const scale = useMotion(1)
  const ringOpacity = useMotion(0.35)

  useEffect(() => {
    if (!active) {
      scale.setValue(1)
      ringOpacity.setValue(0)
      return
    }
    const loop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(scale, {
            toValue: 2.2,
            duration: 1400,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(scale, { toValue: 1, duration: 0, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(ringOpacity, {
            toValue: 0,
            duration: 1400,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(ringOpacity, { toValue: 0.35, duration: 0, useNativeDriver: true }),
        ]),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [active, ringOpacity, scale])

  return (
    <View style={{ width: size + 10, height: size + 10, alignItems: 'center', justifyContent: 'center' }}>
      {active ? (
        <Animated.View
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: 999,
            backgroundColor: color,
            opacity: ringOpacity,
            transform: [{ scale }],
          }}
        />
      ) : null}
      <View style={{ width: size, height: size, borderRadius: 999, backgroundColor: color }} />
    </View>
  )
}

export function BrutalCard({
  children,
  style,
  backgroundColor = colors.card,
}: {
  children: ReactNode
  style?: StyleProp<ViewStyle>
  shadowColor?: string
  backgroundColor?: string
  offset?: number
}) {
  return <View style={[styles.card, { backgroundColor }, style]}>{children}</View>
}

export function PressableBrutalCard({
  children,
  onPress,
  style,
  backgroundColor = colors.card,
}: {
  children: ReactNode
  onPress: () => void
  style?: StyleProp<ViewStyle>
  backgroundColor?: string
  offset?: number
}) {
  const scale = useMotion(1)

  const animateTo = (toValue: number) => {
    Animated.timing(scale, {
      toValue,
      duration: toValue === 1 ? 220 : 120,
      easing: easeOut,
      useNativeDriver: true,
    }).start()
  }

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={onPress}
        onPressIn={() => animateTo(0.985)}
        onPressOut={() => animateTo(1)}
        style={[styles.card, { backgroundColor }, style]}
      >
        {children}
      </Pressable>
    </Animated.View>
  )
}

export function ScreenTitle({
  title,
  subtitle,
  tag,
}: {
  title: string
  subtitle?: string
  tag?: string
}) {
  return (
    <AnimatedEntrance index={0} style={{ marginBottom: 4, gap: 8 }}>
      {tag ? <Text style={styles.eyebrow}>{tag}</Text> : null}
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.muted}>{subtitle}</Text> : null}
    </AnimatedEntrance>
  )
}

export function SectionLabel({ label, right }: { label: string; right?: ReactNode }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionHeaderText}>{label}</Text>
      <View style={styles.sectionHeaderRule} />
      {right}
    </View>
  )
}

export function Field({
  label,
  value,
  onChangeText,
  secure,
  keyboard,
  placeholder,
}: {
  label: string
  value: string
  onChangeText: (value: string) => void
  secure?: boolean
  keyboard?: 'default' | 'email-address' | 'numeric' | 'phone-pad'
  placeholder?: string
}) {
  const focus = useMotion(0)

  const setFocus = (next: boolean) => {
    Animated.timing(focus, {
      toValue: next ? 1 : 0,
      duration: 180,
      easing: easeOut,
      useNativeDriver: false,
    }).start()
  }

  const borderColor = focus.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.subtleLine, colors.ink],
  })

  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <Animated.View style={[styles.inputShell, { borderColor }]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secure}
          keyboardType={keyboard ?? 'default'}
          autoCapitalize={keyboard === 'email-address' ? 'none' : 'sentences'}
          placeholder={placeholder}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          style={styles.input}
          placeholderTextColor="#A39E95"
        />
      </Animated.View>
    </View>
  )
}

export function Button({
  label,
  onPress,
  disabled,
  tone = 'primary',
  compact = false,
}: {
  label: string
  onPress: () => void
  disabled?: boolean
  tone?: 'primary' | 'ghost' | 'danger' | 'acid' | 'dark'
  compact?: boolean
}) {
  const scale = useMotion(1)
  const filled = tone === 'primary' || tone === 'dark' || tone === 'acid'
  const danger = tone === 'danger'

  const animateTo = (toValue: number) => {
    if (disabled) return
    Animated.timing(scale, {
      toValue,
      duration: toValue === 1 ? 200 : 110,
      easing: easeOut,
      useNativeDriver: true,
    }).start()
  }

  return (
    <Animated.View style={{ transform: [{ scale }], opacity: disabled ? 0.4 : 1 }}>
      <Pressable
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => animateTo(0.975)}
        onPressOut={() => animateTo(1)}
        style={[
          styles.button,
          compact && styles.buttonCompact,
          filled && styles.buttonFilled,
          danger && styles.buttonDanger,
          !filled && !danger && styles.buttonGhost,
        ]}
      >
        <Text
          style={[
            styles.buttonText,
            compact && styles.buttonTextCompact,
            filled && styles.buttonTextFilled,
            danger && styles.buttonTextDanger,
          ]}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  )
}

export function Badge({ value }: { value?: string | null }) {
  const raw = (value ?? 'unknown').toUpperCase()
  const label = raw.replaceAll('_', ' ')

  let bg = colors.paper
  let fg = colors.muted
  let dotColor: string | null = null
  let pulse = false

  if (['COMPLETE', 'COMPLETED', 'CONNECTED', 'RESPONDED', 'OK'].includes(raw)) {
    bg = colors.okBg
    fg = colors.sage
    dotColor = colors.sage
    pulse = raw === 'CONNECTED'
  } else if (['PARTIAL', 'PARTIALLY_FULFILLED', 'PENDING', 'VIEWED', 'CONNECTING', 'RECONNECTING'].includes(raw)) {
    bg = colors.warnBg
    fg = colors.gold
    dotColor = colors.gold
    pulse = ['CONNECTING', 'RECONNECTING', 'PENDING'].includes(raw)
  } else if (['ACTIVE', 'SEARCHING', 'AWAITING_RESPONSES', 'CREATED'].includes(raw)) {
    bg = '#F3F6FA'
    fg = colors.blue
    dotColor = colors.blue
    pulse = true
  } else if (['CLOSED', 'EXPIRED'].includes(raw)) {
    bg = colors.paper
    fg = colors.muted
    dotColor = colors.muted
  } else if (['REJECTED', 'CANCELLED', 'UNAVAILABLE', 'DISCONNECTED', 'ERROR'].includes(raw)) {
    bg = colors.errorBg
    fg = colors.terracotta
    dotColor = colors.terracotta
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {dotColor ? <PulseDot color={dotColor} active={pulse} size={6} /> : null}
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  )
}

export function Notice({ text, tone = 'error' }: { text: string; tone?: 'error' | 'ok' }) {
  const opacity = useMotion(0)
  const translateY = useMotion(8)

  useEffect(() => {
    opacity.setValue(0)
    translateY.setValue(8)
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 280, easing: easeOut, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 320, easing: easeOut, useNativeDriver: true }),
    ]).start()
  }, [opacity, text, translateY])

  const isOk = tone === 'ok'

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      <View style={[styles.notice, { backgroundColor: isOk ? colors.okBg : colors.errorBg }]}>
        <View style={[styles.noticeBar, { backgroundColor: isOk ? colors.sage : colors.terracotta }]} />
        <Text style={styles.noticeBody}>{text}</Text>
      </View>
    </Animated.View>
  )
}

export function SignOutButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={({ pressed }) => ({ opacity: pressed ? 0.4 : 1 })}>
      <Text style={styles.signOut}>Sign out</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.subtleLine,
    borderRadius: 2,
    padding: 16,
    gap: 10,
    backgroundColor: colors.card,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.4,
    color: colors.muted,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 32,
    lineHeight: 36,
    color: colors.ink,
    fontWeight: '600',
    letterSpacing: -0.8,
  },
  muted: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  sectionHeaderText: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  sectionHeaderRule: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.subtleLine,
  },
  label: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  inputShell: {
    backgroundColor: colors.card,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: colors.subtleLine,
  },
  input: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: '400',
    color: colors.ink,
  },
  button: {
    borderRadius: 2,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonCompact: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  buttonFilled: {
    backgroundColor: colors.ink,
  },
  buttonGhost: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.subtleLine,
  },
  buttonDanger: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#E7C8C0',
  },
  buttonText: {
    fontWeight: '600',
    fontSize: 15,
    letterSpacing: 0.1,
    color: colors.ink,
  },
  buttonTextCompact: {
    fontSize: 13,
  },
  buttonTextFilled: {
    color: '#FFFFFF',
  },
  buttonTextDanger: {
    color: colors.terracotta,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 2,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 12,
    paddingRight: 14,
    paddingLeft: 12,
    borderRadius: 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.subtleLine,
  },
  noticeBar: {
    width: 2,
    alignSelf: 'stretch',
    borderRadius: 2,
    marginTop: 2,
  },
  noticeBody: {
    flex: 1,
    color: colors.ink,
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 20,
  },
  signOut: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '500',
  },
})
