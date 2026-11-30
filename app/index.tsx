import { useEffect, useState } from 'react'
import { Animated, Easing, Text, View } from 'react-native'
import { Redirect } from 'expo-router'
import { useAuth } from '../src/auth/AuthProvider'
import { PulseDot, colors } from '../src/components/ui'

export default function Start() {
  const { user, ready } = useAuth()
  const [opacity] = useState(() => new Animated.Value(0))
  const [translateY] = useState(() => new Animated.Value(10))

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 560,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: true,
      }),
    ]).start()
  }, [opacity, translateY])

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper, padding: 24 }}>
        <Animated.View style={{ opacity, transform: [{ translateY }], flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <PulseDot color={colors.ink} active size={7} />
          <Text style={{ fontSize: 15, fontWeight: '500', color: colors.ink, letterSpacing: -0.2 }}>
            Preparing your session
          </Text>
        </Animated.View>
      </View>
    )
  }
  if (!user) return <Redirect href="/login" />
  return <Redirect href={user.role === 'PHARMACY' ? '/pharmacy' : '/customer'} />
}
