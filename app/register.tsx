import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Redirect, useRouter } from 'expo-router'
import { registerCustomer, registerPharmacy } from '../src/api/auth'
import { ApiError } from '../src/api/http'
import { homePath, useAuth } from '../src/auth/AuthProvider'
import { usePhoneLocation, validPoint } from '../src/components/useLocation'
import {
  AnimatedEntrance,
  BrutalCard,
  Button,
  Field,
  Notice,
  PulseDot,
  ScreenTitle,
  SectionLabel,
  colors,
  monoFont,
} from '../src/components/ui'

export default function RegisterScreen() {
  const { establish, user, ready } = useAuth()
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
    if (!form.phone.trim()) {
      setError('A mobile number is required so you can be called about this request.')
      return
    }
    setPending(true)
    setError('')
    try {
      const session = role === 'CUSTOMER'
        ? await registerCustomer({ name: form.name, email: form.email, password: form.password, phone: form.phone, latitude: location.point.latitude, longitude: location.point.longitude })
        : await registerPharmacy({ ...form, latitude: location.point.latitude, longitude: location.point.longitude })
      await establish(session)
      router.replace(homePath(session.role))
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Registration failed.')
    } finally {
      setPending(false)
    }
  }

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.paper }} />
  if (user) return <Redirect href={homePath(user.role)} />

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 40 }}>
      <ScreenTitle
        tag="Account"
        title="Join the network."
        subtitle="Select your role and lock your coordinates to start."
      />

      <AnimatedEntrance index={1}>
        <BrutalCard style={{ gap: 12 }}>
          <SectionLabel label="Account role" />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button label="Customer" tone={role === 'CUSTOMER' ? 'acid' : 'ghost'} onPress={() => setRole('CUSTOMER')} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Pharmacy" tone={role === 'PHARMACY' ? 'acid' : 'ghost'} onPress={() => setRole('PHARMACY')} />
            </View>
          </View>
        </BrutalCard>
      </AnimatedEntrance>

      <AnimatedEntrance index={2}>
        <BrutalCard style={{ gap: 12 }}>
          <SectionLabel label={role === 'PHARMACY' ? 'Pharmacy profile' : 'Customer details'} />
          <Field label="Name" value={form.name} onChangeText={set('name')} />
          <Field label="Email" value={form.email} onChangeText={set('email')} keyboard="email-address" />
          <Field label="Password" value={form.password} onChangeText={set('password')} secure placeholder="Min. 12 characters" />
          <Field label="Mobile number" value={form.phone} onChangeText={set('phone')} keyboard="phone-pad" />
          {role === 'PHARMACY' ? (
            <>
              <Field label="Address" value={form.address} onChangeText={set('address')} />
              <Field label="City" value={form.city} onChangeText={set('city')} />
              <Field label="State" value={form.state} onChangeText={set('state')} />
              <Field label="PIN code" value={form.pincode} onChangeText={set('pincode')} />
            </>
          ) : null}
        </BrutalCard>
      </AnimatedEntrance>

      <AnimatedEntrance index={3}>
        <BrutalCard backgroundColor={location.point ? colors.okBg : colors.card} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontWeight: '600', color: colors.ink, fontSize: 15, letterSpacing: -0.2 }}>
              Location
            </Text>
            <PulseDot
              color={location.point ? colors.sage : location.status === 'loading' ? colors.gold : colors.terracotta}
              active={location.status === 'loading' || !!location.point}
            />
          </View>
          <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>{location.message}</Text>
          {location.point ? (
            <Text style={{ color: colors.ink, fontFamily: monoFont, fontSize: 13 }}>
              {location.point.latitude.toFixed(5)}, {location.point.longitude.toFixed(5)}
            </Text>
          ) : null}
          <Button
            label={location.point ? 'Retry location' : 'Use my location'}
            tone="ghost"
            onPress={() => void location.capture()}
            disabled={location.status === 'loading'}
          />
        </BrutalCard>
      </AnimatedEntrance>

      {error ? <Notice text={error} /> : null}
      <AnimatedEntrance index={4}>
        <Button label={pending ? 'Creating…' : 'Create account'} onPress={() => void submit()} disabled={pending || !location.point} />
      </AnimatedEntrance>
    </ScrollView>
  )
}
