import { useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { Link, useRouter } from 'expo-router'
import { login } from '../src/api/auth'
import { ApiError } from '../src/api/http'
import { useAuth } from '../src/auth/AuthProvider'
import { Button, Field, Notice, ScreenTitle, colors } from '../src/components/ui'

export default function LoginScreen() {
  const { establish } = useAuth()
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
      router.replace(session.role === 'PHARMACY' ? '/pharmacy' : '/customer')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Sign in failed.')
    } finally {
      setPending(false)
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
      <ScreenTitle title="Find the pharmacies that can fill the list." subtitle="One request reaches every nearby pharmacy. The map draws the road through each one that accepts." />
      <View style={{ backgroundColor: colors.card, borderRadius: 22, padding: 16, gap: 12 }}>
        <Field label="Email" value={email} onChangeText={setEmail} keyboard="email-address" />
        <Field label="Password" value={password} onChangeText={setPassword} secure />
        {error ? <Notice text={error} /> : null}
        <Button label={pending ? 'Signing in…' : 'Sign in'} onPress={() => void submit()} disabled={pending || !email || !password} />
        <Link href="/register" asChild>
          <Pressable><Text style={{ color: colors.forest, fontWeight: '700' }}>Create a customer or pharmacy account</Text></Pressable>
        </Link>
      </View>
    </ScrollView>
  )
}
