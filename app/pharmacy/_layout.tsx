import { Stack, useRouter } from 'expo-router'
import { Pressable, Text } from 'react-native'
import { useAuth } from '../../src/auth/AuthProvider'
import { colors } from '../../src/components/ui'

export default function PharmacyLayout() {
  const { signOut } = useAuth()
  const router = useRouter()
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.forest },
        headerTintColor: '#f6f1e7',
        contentStyle: { backgroundColor: colors.paper },
        headerRight: () => (
          <Pressable onPress={() => { void signOut().then(() => router.replace('/login')) }}>
            <Text style={{ color: '#f6f1e7', fontWeight: '700' }}>Sign out</Text>
          </Pressable>
        ),
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Incoming' }} />
    </Stack>
  )
}
