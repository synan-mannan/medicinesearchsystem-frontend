import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { registerCustomer, registerPharmacy } from '../src/api/auth'
import { ApiError } from '../src/api/http'
import { useAuth } from '../src/auth/AuthProvider'
import { usePhoneLocation, validPoint } from '../src/components/useLocation'
import { Button, Field, Notice, colors } from '../src/components/ui'

export default function RegisterScreen() {
  const { establish } = useAuth()
  const router = useRouter()
  const location = usePhoneLocation()
  const [role, setRole] = useState<'CUSTOMER' | 'PHARMACY'>('CUSTOMER')
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', address: '', city: '', state: '', pincode: '' })
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }))

  async function submit() {
    if (!validPoint(location.point)) {
      setError('Capture a valid location before creating the account.')
      return
    }
    if (form.password.length < 12) {
      setError('Password must be at least 12 characters.')
      return
    }
    setPending(true)
    setError('')
    try {
      const session = role === 'CUSTOMER'
        ? await registerCustomer({ name: form.name, email: form.email, password: form.password, latitude: location.point.latitude, longitude: location.point.longitude })
        : await registerPharmacy({ ...form, latitude: location.point.latitude, longitude: location.point.longitude })
      await establish(session)
      router.replace(session.role === 'PHARMACY' ? '/pharmacy' : '/customer')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Registration failed.')
    } finally {
      setPending(false)
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="Customer" tone={role === 'CUSTOMER' ? 'primary' : 'ghost'} onPress={() => setRole('CUSTOMER')} />
        <Button label="Pharmacy" tone={role === 'PHARMACY' ? 'primary' : 'ghost'} onPress={() => setRole('PHARMACY')} />
      </View>
      <Field label="Name" value={form.name} onChangeText={set('name')} />
      <Field label="Email" value={form.email} onChangeText={set('email')} keyboard="email-address" />
      <Field label="Password" value={form.password} onChangeText={set('password')} secure />
      {role === 'PHARMACY' ? (
        <>
          <Field label="Phone" value={form.phone} onChangeText={set('phone')} />
          <Field label="Address" value={form.address} onChangeText={set('address')} />
          <Field label="City" value={form.city} onChangeText={set('city')} />
          <Field label="State" value={form.state} onChangeText={set('state')} />
          <Field label="PIN code" value={form.pincode} onChangeText={set('pincode')} />
        </>
      ) : null}
      <View style={{ backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 8 }}>
        <Text style={{ fontWeight: '700', color: colors.ink }}>Current location</Text>
        <Text style={{ color: colors.muted }}>{location.message}</Text>
        {location.point ? <Text>{location.point.latitude.toFixed(5)}, {location.point.longitude.toFixed(5)}</Text> : null}
        <Button label={location.point ? 'Retry location' : 'Use my location'} tone="ghost" onPress={() => void location.capture()} disabled={location.status === 'loading'} />
      </View>
      {error ? <Notice text={error} /> : null}
      <Button label={pending ? 'Creating…' : 'Create account'} onPress={() => void submit()} disabled={pending || !location.point} />
    </ScrollView>
  )
}
