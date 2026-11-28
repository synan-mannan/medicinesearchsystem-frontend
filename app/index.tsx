import { Redirect } from 'expo-router'
import { ActivityIndicator, View } from 'react-native'
import { useAuth } from '../src/auth/AuthProvider'
import { colors } from '../src/components/ui'

export default function Start() {
  const { user, ready } = useAuth()
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.forest} />
      </View>
    )
  }
  if (!user) return <Redirect href="/login" />
  return <Redirect href={user.role === 'PHARMACY' ? '/pharmacy' : '/customer'} />
}
