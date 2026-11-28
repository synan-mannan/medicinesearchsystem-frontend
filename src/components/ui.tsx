import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'

export const colors = {
  ink: '#1c1915',
  muted: '#655e54',
  paper: '#efe6d8',
  card: '#fbf7f0',
  line: '#e4ddd0',
  forest: '#143328',
  terracotta: '#b8432f',
  sage: '#2f6b45',
  gold: '#a15c07',
}

export function ScreenTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.muted}>{subtitle}</Text> : null}
    </View>
  )
}

export function Field({
  label,
  value,
  onChangeText,
  secure,
  keyboard,
}: {
  label: string
  value: string
  onChangeText: (value: string) => void
  secure?: boolean
  keyboard?: 'default' | 'email-address' | 'numeric'
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secure}
        keyboardType={keyboard ?? 'default'}
        autoCapitalize={keyboard === 'email-address' ? 'none' : 'sentences'}
        style={styles.input}
        placeholderTextColor={colors.muted}
      />
    </View>
  )
}

export function Button({
  label,
  onPress,
  disabled,
  tone = 'primary',
}: {
  label: string
  onPress: () => void
  disabled?: boolean
  tone?: 'primary' | 'ghost' | 'danger'
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, tone === 'ghost' && styles.ghost, tone === 'danger' && styles.danger, disabled && { opacity: 0.55 }]}
    >
      <Text style={[styles.buttonText, tone !== 'primary' && { color: tone === 'danger' ? colors.terracotta : colors.ink }]}>{label}</Text>
    </Pressable>
  )
}

export function Badge({ value }: { value?: string | null }) {
  const label = (value ?? 'unknown').replaceAll('_', ' ')
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{label}</Text>
    </View>
  )
}

export function Notice({ text, tone = 'error' }: { text: string; tone?: 'error' | 'ok' }) {
  return (
    <View style={[styles.notice, tone === 'ok' && { backgroundColor: '#e5f3e8' }]}>
      <Text style={styles.body}>{text}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  title: { fontSize: 32, lineHeight: 36, color: colors.ink, fontWeight: '600' },
  muted: { color: colors.muted, marginTop: 4, fontSize: 15, lineHeight: 21 },
  label: { color: colors.ink, fontSize: 14 },
  input: {
    backgroundColor: 'white',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.ink,
  },
  button: { backgroundColor: colors.terracotta, borderRadius: 999, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center' },
  ghost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.line },
  danger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.terracotta },
  buttonText: { color: 'white', fontWeight: '700', fontSize: 16 },
  badge: { backgroundColor: '#efe4d4', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 12, fontWeight: '700', color: colors.ink, textTransform: 'capitalize' },
  notice: { backgroundColor: '#fde8e4', borderRadius: 14, padding: 12 },
  body: { color: colors.ink, fontSize: 15 },
})
