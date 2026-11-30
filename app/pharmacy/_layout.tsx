import { Stack, useRouter } from 'expo-router'
import { useAuth } from '../../src/auth/AuthProvider'
import { SignOutButton, navigationTheme } from '../../src/components/ui'

export default function PharmacyLayout() {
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
      <Stack.Screen name="index" options={{ title: 'Inbox' }} />
    </Stack>
  )
}
