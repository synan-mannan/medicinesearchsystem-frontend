import * as Location from 'expo-location'
import { useState } from 'react'

export interface GeoPoint {
  latitude: number
  longitude: number
}

type LocationStatus = 'idle' | 'loading' | 'ready' | 'denied' | 'unavailable'

export function usePhoneLocation() {
  const [point, setPoint] = useState<GeoPoint | null>(null)
  const [status, setStatus] = useState<LocationStatus>('idle')
  const [message, setMessage] = useState('Location is required before this can be submitted.')

  async function capture() {
    setStatus('loading')
    setMessage('Waiting for permission and a location fix.')
    const permission = await Location.requestForegroundPermissionsAsync()
    if (!permission.granted) {
      setPoint(null)
      setStatus('denied')
      setMessage('Location permission was denied. Allow it in system settings, then try again.')
      return
    }
    try {
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
      const next = { latitude: position.coords.latitude, longitude: position.coords.longitude }
      if (!validPoint(next)) {
        setPoint(null)
        setStatus('unavailable')
        setMessage('The phone returned coordinates that cannot be used.')
        return
      }
      setPoint(next)
      setStatus('ready')
      setMessage('Current location captured.')
    } catch {
      setPoint(null)
      setStatus('unavailable')
      setMessage('Location services are unavailable. Try again in a place with a clearer signal.')
    }
  }

  return { point, status, message, capture }
}

export function validPoint(point: GeoPoint | null): point is GeoPoint {
  return !!point
    && Number.isFinite(point.latitude)
    && Number.isFinite(point.longitude)
    && point.latitude >= -90
    && point.latitude <= 90
    && point.longitude >= -180
    && point.longitude <= 180
}
