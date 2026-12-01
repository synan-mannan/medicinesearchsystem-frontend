import { useEffect, useMemo, useRef, type ComponentType, type Ref } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { WebView, type WebViewProps } from 'react-native-webview'
import type { PharmacyResponse } from '../api/types'
import { BrutalCard, colors, monoFont } from '../components/ui'
import type { RoutePlan } from './osrm'
import { leafletDocument } from './leafletHtml'

const LeafletView = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebView> }>

export function TrackingMap({
  latitude,
  longitude,
  pharmacies,
  route,
  routeError,
  onRetry,
  fill = false,
  hideNote = false,
}: {
  latitude: number
  longitude: number
  pharmacies: PharmacyResponse[]
  route: RoutePlan | null
  routeError?: string
  onRetry?: () => void
  fill?: boolean
  hideNote?: boolean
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
    <BrutalCard style={[styles.wrap, fill && styles.fill]}>
      <LeafletView
        ref={webRef}
        originWhitelist={['*']}
        source={{ html }}
        onLoadEnd={() => webRef.current?.injectJavaScript(`window.updateMap && window.updateMap(${payload}); true;`)}
        style={styles.map}
      />
      {hideNote ? null : (
        <View style={styles.note}>
          <Text style={styles.noteText}>
            Green is a full accept. Gold is partial. Rejected pharmacies stay off the map.
          </Text>
          {pharmacies.length === 0 ? <Text style={styles.noteSub}>No pharmacy has accepted yet.</Text> : null}
          {routeError ? (
            <Text style={[styles.noteSub, { color: colors.terracotta, fontWeight: '800' }]} onPress={onRetry}>
              {routeError} Tap to retry the road route.
            </Text>
          ) : null}
          {route && route.distanceMeters > 0 ? (
            <View style={styles.routePill}>
              <Text style={styles.routePillText}>
                {(route.distanceMeters / 1000).toFixed(1)} KM · {Math.round(route.durationSeconds / 60)} MIN
              </Text>
            </View>
          ) : null}
        </View>
      )}
    </BrutalCard>
  )
}

const styles = StyleSheet.create({
  wrap: { height: 420, padding: 0, overflow: 'hidden', gap: 0 },
  fill: { flex: 1, height: undefined, borderWidth: 0, borderRadius: 0 },
  map: { flex: 1, backgroundColor: colors.paper },
  note: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.subtleLine,
    backgroundColor: colors.card,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
  },
  noteText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  noteSub: {
    color: colors.muted,
    fontSize: 12,
  },
  routePill: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  routePillText: {
    color: colors.ink,
    fontFamily: monoFont,
    fontSize: 12,
  },
})
