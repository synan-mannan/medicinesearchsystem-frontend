import { useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { Link, Redirect, useRouter } from 'expo-router'
import { login } from '../src/api/auth'
import { ApiError } from '../src/api/http'
import { homePath, useAuth } from '../src/auth/AuthProvider'
import {
  AnimatedEntrance,
  BrutalCard,
  Button,
  Field,
  Notice,
  ScreenTitle,
  SectionLabel,
  colors,
} from '../src/components/ui'

export default function LoginScreen() {
  const { establish, user, ready } = useAuth()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function submit() {
    setPending(true)
    setError('')
    try {
      const session = await login(email.trim(), password)
      await establish(session)
      router.replace(homePath(session.role))
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Sign in failed.')
    } finally {
      setPending(false)
    }
  }

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.paper }} />
  if (user) return <Redirect href={homePath(user.role)} />

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: 40 }}>
      <ScreenTitle
        tag="Dispatch"
        title="Find the pharmacies that can fill the list."
        subtitle="One request reaches every nearby pharmacy. The map draws the road through each one that accepts."
      />

      <AnimatedEntrance index={1}>
        <BrutalCard style={{ padding: 18, gap: 14 }}>
          <SectionLabel label="Credentials" />
          <Field label="Email" value={email} onChangeText={setEmail} keyboard="email-address" placeholder="you@example.com" />
          <Field label="Password" value={password} onChangeText={setPassword} secure placeholder="••••••••••••" />
          {error ? <Notice text={error} /> : null}
          <View style={{ marginTop: 4 }}>
            <Button
              label={pending ? 'Signing in…' : 'Sign in'}
              onPress={() => void submit()}
              disabled={pending || !email || !password}
            />
          </View>
        </BrutalCard>
      </AnimatedEntrance>

      <AnimatedEntrance index={2}>
        <BrutalCard>
          <Link href="/register" asChild>
            <Pressable style={({ pressed }) => ({ opacity: pressed ? 0.55 : 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 })}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ color: colors.ink, fontWeight: '600', fontSize: 15, letterSpacing: -0.2 }}>
                  New to the network
                </Text>
                <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>
                  Create a customer or pharmacy account
                </Text>
              </View>
              <Text style={{ color: colors.ink, fontWeight: '600', fontSize: 14 }}>Join</Text>
            </Pressable>
          </Link>
        </BrutalCard>
      </AnimatedEntrance>
    </ScrollView>
  )
}
