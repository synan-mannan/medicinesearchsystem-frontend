import { Stack, useRouter } from 'expo-router'
import { useAuth } from '../../src/auth/AuthProvider'
import { SignOutButton, navigationTheme } from '../../src/components/ui'

export default function CustomerLayout() {
  const { signOut } = useAuth()
  const router = useRouter()
  return (
    <Stack
      screenOptions={{
        ...navigationTheme,
        headerRight: () => (
          <SignOutButton
            onPress={() => {
              void signOut().then(() => router.replace('/login'))
            }}
          />
        ),
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Requests' }} />
      <Stack.Screen name="new" options={{ title: 'New request' }} />
      <Stack.Screen name="request/[id]" options={{ title: 'Tracking' }} />
    </Stack>
  )
}
