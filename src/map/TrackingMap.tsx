import { useEffect, useMemo, useRef, type ComponentType, type Ref } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { WebView, type WebViewProps } from 'react-native-webview'

const LeafletView = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebView> }>
import type { PharmacyResponse } from '../api/types'
import { colors } from '../components/ui'
import type { RoutePlan } from './osrm'
import { leafletDocument } from './leafletHtml'

export function TrackingMap({
  latitude,
  longitude,
  pharmacies,
  route,
  routeError,
  onRetry,
}: {
  latitude: number
  longitude: number
  pharmacies: PharmacyResponse[]
  route: RoutePlan | null
  routeError?: string
  onRetry?: () => void
}) {
  const webRef = useRef<WebView>(null)
  const html = useMemo(() => leafletDocument(), [])
  const payload = JSON.stringify({
    latitude,
    longitude,
    pharmacies: pharmacies.map((pharmacy) => ({
      pharmacyName: pharmacy.pharmacyName,
      status: pharmacy.status,
      latitude: pharmacy.latitude,
      longitude: pharmacy.longitude,
      items: pharmacy.items.map((item) => ({
        medicineName: item.medicineName,
        availableQuantity: item.availableQuantity,
      })),
    })),
    route: route?.coordinates ?? [],
  })

  useEffect(() => {
    webRef.current?.injectJavaScript(`window.updateMap && window.updateMap(${payload}); true;`)
  }, [payload])

  return (
    <View style={styles.wrap}>
      <LeafletView
        ref={webRef}
        originWhitelist={['*']}
        source={{ html }}
        onLoadEnd={() => webRef.current?.injectJavaScript(`window.updateMap && window.updateMap(${payload}); true;`)}
        style={styles.map}
      />
      <View style={styles.note}>
        <Text style={styles.noteText}>Green is a full accept. Gold is a partial accept. Rejected pharmacies stay off the map.</Text>
        {pharmacies.length === 0 ? <Text style={styles.noteText}>No pharmacy has accepted yet.</Text> : null}
        {routeError ? <Text style={styles.noteText} onPress={onRetry}>{routeError} Tap to retry the road route.</Text> : null}
        {route && route.distanceMeters > 0 ? (
          <Text style={styles.noteText}>
            {(route.distanceMeters / 1000).toFixed(1)} km · {Math.round(route.durationSeconds / 60)} min
          </Text>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { height: 360, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.card },
  map: { flex: 1, backgroundColor: colors.paper },
  note: { position: 'absolute', left: 10, right: 10, bottom: 10, backgroundColor: 'rgba(251,247,240,0.94)', borderRadius: 14, padding: 10, gap: 4 },
  noteText: { color: colors.ink, fontSize: 13 },
})
