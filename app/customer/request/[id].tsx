import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, Easing, Linking, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cancelMedicineRequest, getTracking } from '../../../src/api/requests'
import { ApiError } from '../../../src/api/http'
import type { MedicineRequest, PharmacyResponse, RealtimeEvent } from '../../../src/api/types'
import { useAuth } from '../../../src/auth/AuthProvider'
import {
  AnimatedEntrance,
  Badge,
  BrutalCard,
  Button,
  Notice,
  PulseDot,
  SectionLabel,
  colors,
} from '../../../src/components/ui'
import { applyRealtimeEvent, routeSignature } from '../../../src/domain/tracking'
import { calculateRoadRoute, type RoutePlan } from '../../../src/map/osrm'
import { TrackingMap } from '../../../src/map/TrackingMap'
import { useRealtimeTopic } from '../../../src/realtime/socket'

const OPEN_STATUSES = ['CREATED', 'SEARCHING', 'AWAITING_RESPONSES', 'PARTIALLY_FULFILLED']

const SEARCH_LINES = [
  'Searching nearby pharmacies who can accept your request',
  'Checking pharmacies around you',
  'Waiting for the first pharmacy to accept',
]

export default function TrackingScreen() {
  const params = useLocalSearchParams<{ id: string; created?: string }>()
  const requestId = Number(params.id)
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const insets = useSafeAreaInsets()
  const [live, setLive] = useState<MedicineRequest | null>(null)
  const [route, setRoute] = useState<RoutePlan | null>(null)
  const [routeError, setRouteError] = useState('')
  const [routeAttempt, setRouteAttempt] = useState(0)
  const liveRef = useRef(live)
  liveRef.current = live

  const query = useQuery({
    queryKey: ['tracking', requestId],
    queryFn: () => getTracking(requestId),
    enabled: Number.isInteger(requestId) && requestId > 0,
  })

  useEffect(() => {
    if (query.data) setLive((current) => current ?? query.data)
  }, [query.data])

  const onEvent = useCallback((event: RealtimeEvent) => {
    if (Number(event.requestId) !== requestId) return
    setLive((current) => (current ? applyRealtimeEvent(current, event) : current))
  }, [requestId])

  const onReconnect = useCallback(() => {
    getTracking(requestId).then((fresh) => setLive(fresh)).catch(() => undefined)
  }, [requestId])

  const topic = user?.customerId && requestId ? `/topic/customer/${user.customerId}/requests/${requestId}` : null
  const connection = useRealtimeTopic(topic, onEvent, onReconnect)
  const signature = live ? routeSignature(live) : ''

  useEffect(() => {
    if (live?.status === 'FULFILLED' || live?.status === 'PARTIALLY_FULFILLED') {
      void queryClient.invalidateQueries({ queryKey: ['medicine-requests'] })
    }
  }, [live?.status, queryClient])

  useEffect(() => {
    const current = liveRef.current
    if (!current || current.acceptedPharmacies.length === 0) {
      setRoute(null)
      setRouteError('')
      return
    }
    const controller = new AbortController()
    calculateRoadRoute({ latitude: current.latitude, longitude: current.longitude }, current.acceptedPharmacies, controller.signal)
      .then((plan) => {
        setRoute(plan)
        setRouteError('')
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setRoute(null)
        setRouteError(error instanceof Error ? error.message : 'Road routing is unavailable.')
      })
    return () => controller.abort()
  }, [signature, routeAttempt])

  const cancel = useMutation({
    mutationFn: () => cancelMedicineRequest(requestId),
    onSuccess: (updated) => {
      setLive(updated)
      void queryClient.invalidateQueries({ queryKey: ['medicine-requests'] })
    },
  })

  if (!live) {
    return (
      <View style={{ padding: 16 }}>
        {query.isError ? (
          <Notice text={query.error instanceof ApiError ? query.error.message : 'The request could not be loaded.'} />
        ) : (
          <BrutalCard style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <PulseDot color={colors.gold} active size={7} />
            <Text style={{ fontWeight: '500', color: colors.ink }}>Loading the latest request</Text>
          </BrutalCard>
        )}
      </View>
    )
  }

  const fullyAccepted = live.status === 'FULFILLED' || live.acceptedPharmacies.some((pharmacy) => pharmacy.status === 'COMPLETE')
  const canCancel = OPEN_STATUSES.includes(live.status) && !fullyAccepted
  const searching = live.acceptedPharmacies.length === 0 && OPEN_STATUSES.includes(live.status)

  if (searching) {
    return (
      <View style={styles.searchScreen}>
        <View style={styles.searchMap}>
          <TrackingMap
            latitude={live.latitude}
            longitude={live.longitude}
            pharmacies={live.acceptedPharmacies}
            route={route}
            fill
            hideNote
          />
          <SearchRadar />
        </View>
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.handle} />
          <View style={styles.sheetHead}>
            <PulseDot color={colors.ink} active size={8} />
            <Badge value={connection} />
          </View>
          <SearchCopy />
          <View style={styles.meds}>
            {live.items.map((item) => (
              <Text key={`${item.requestItemId ?? item.medicineName}`} style={styles.medLine}>
                {item.medicineName} × {item.quantity}{item.dosage ? ` · ${item.dosage}` : ''}
              </Text>
            ))}
          </View>
          {params.created === '1' ? (
            <Text style={styles.sent}>Sent to pharmacies around this location.</Text>
          ) : null}
          <Button
            label={cancel.isPending ? 'Cancelling…' : 'Cancel request'}
            tone="danger"
            onPress={() => cancel.mutate()}
            disabled={cancel.isPending}
          />
          {cancel.isError ? (
            <Notice text={cancel.error instanceof ApiError ? cancel.error.message : 'Cancel failed.'} />
          ) : null}
        </View>
      </View>
    )
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      <AnimatedEntrance index={0}>
        <TrackingMap
          latitude={live.latitude}
          longitude={live.longitude}
          pharmacies={live.acceptedPharmacies}
          route={route}
          routeError={routeError}
          onRetry={() => setRouteAttempt((value) => value + 1)}
        />
      </AnimatedEntrance>

      {live.acceptedPharmacies.map((pharmacy) => (
        <AnimatedEntrance key={pharmacy.pharmacyId} index={1}>
          <BrutalCard style={{ gap: 10 }}>
            <Text style={styles.pickup}>{pickupMessage(pharmacy)}</Text>
            {pharmacy.pharmacyAddress ? (
              <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>{pharmacy.pharmacyAddress}</Text>
            ) : null}
            <Button
              label={pharmacy.pharmacyPhone ? `Call ${pharmacy.pharmacyName}` : 'No pharmacy number'}
              onPress={() => void callPhone(pharmacy.pharmacyPhone)}
              disabled={!pharmacy.pharmacyPhone}
            />
          </BrutalCard>
        </AnimatedEntrance>
      ))}

      <AnimatedEntrance index={2}>
        <BrutalCard style={{ gap: 10 }}>
          <Text style={{ fontWeight: '600', fontSize: 15, color: colors.ink, letterSpacing: -0.2 }}>
            Medicines
          </Text>
          <View style={{ gap: 6 }}>
            {live.items.map((item) => (
              <Text key={`${item.requestItemId ?? item.medicineName}`} style={{ fontSize: 15, color: colors.ink }}>
                {item.medicineName} × {item.quantity}{item.dosage ? ` · ${item.dosage}` : ''}
              </Text>
            ))}
          </View>
          {live.status === 'CLOSED' ? (
            <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
              Closed one hour after it was created. Pharmacy answers already received stay on this screen.
            </Text>
          ) : null}
          {canCancel ? (
            <View style={{ marginTop: 4 }}>
              <Button
                label={cancel.isPending ? 'Cancelling…' : 'Cancel request'}
                tone="danger"
                onPress={() => cancel.mutate()}
                disabled={cancel.isPending}
              />
            </View>
          ) : null}
          {cancel.isError ? (
            <Notice text={cancel.error instanceof ApiError ? cancel.error.message : 'Cancel failed.'} />
          ) : null}
        </BrutalCard>
      </AnimatedEntrance>

      <SectionLabel label="Pharmacy responses" />

      {live.responses.length === 0 ? (
        <BrutalCard>
          <Text style={{ color: colors.muted, lineHeight: 20 }}>
            No pharmacy responded before this request ended.
          </Text>
        </BrutalCard>
      ) : null}

      {live.responses.map((response, index) => (
        <AnimatedEntrance key={response.pharmacyId} index={index}>
          <BrutalCard style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontWeight: '600', fontSize: 16, color: colors.ink, flex: 1, letterSpacing: -0.2 }}>
                {response.pharmacyName}
              </Text>
              <Badge value={response.status === 'UNAVAILABLE' ? 'REJECTED' : response.status} />
            </View>
            <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
              {response.pharmacyAddress || 'Address unavailable'}
            </Text>
            <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.subtleLine, paddingTop: 10, marginTop: 2, gap: 4 }}>
              {response.items.map((item) => (
                <Text key={item.requestItemId} style={{ fontSize: 14, color: colors.ink }}>
                  {item.medicineName}: {item.availableQuantity} of {item.requestedQuantity}
                  {item.unavailableQuantity > 0 ? ` · ${item.unavailableQuantity} unavailable` : ''}
                </Text>
              ))}
            </View>
          </BrutalCard>
        </AnimatedEntrance>
      ))}
    </ScrollView>
  )
}

function pickupMessage(pharmacy: PharmacyResponse) {
  const names = pharmacy.items.filter((item) => item.availableQuantity > 0).map((item) => item.medicineName)
  const medicines = names.length === 0
    ? 'your medicine'
    : names.length === 1
      ? names[0]
      : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
  return `${pharmacy.pharmacyName} has accepted ${medicines}. Please go and pick your requested medicine from there.`
}

function callPhone(phone?: string | null) {
  if (!phone) return
  const number = phone.replace(/[^\d+]/g, '')
  if (!number) return
  void Linking.openURL(`tel:${number}`)
}

function SearchCopy() {
  const [index, setIndex] = useState(0)
  const opacity = useRef(new Animated.Value(1)).current

  useEffect(() => {
    const timer = setInterval(() => {
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(({ finished }) => {
        if (!finished) return
        setIndex((current) => (current + 1) % SEARCH_LINES.length)
        Animated.timing(opacity, { toValue: 1, duration: 280, useNativeDriver: true }).start()
      })
    }, 2800)
    return () => clearInterval(timer)
  }, [opacity])

  return (
    <Animated.Text style={[styles.searchTitle, { opacity }]}>
      {SEARCH_LINES[index]}
    </Animated.Text>
  )
}

function SearchRadar() {
  return (
    <View pointerEvents="none" style={styles.radar}>
      {[0, 1, 2].map((ring) => (
        <RadarRing key={ring} delay={ring * 700} />
      ))}
      <View style={styles.radarCore} />
    </View>
  )
}

function RadarRing({ delay }: { delay: number }) {
  const scale = useRef(new Animated.Value(0.35)).current
  const opacity = useRef(new Animated.Value(0.45)).current

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(scale, {
            toValue: 1,
            duration: 2100,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 2100,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(scale, { toValue: 0.35, duration: 0, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0.45, duration: 0, useNativeDriver: true }),
        ]),
      ]),
    )
    const start = setTimeout(() => loop.start(), delay)
    return () => {
      clearTimeout(start)
      loop.stop()
    }
  }, [delay, opacity, scale])

  return (
    <Animated.View
      style={[
        styles.ring,
        { opacity, transform: [{ scale }] },
      ]}
    />
  )
}

const styles = StyleSheet.create({
  searchScreen: { flex: 1, backgroundColor: colors.paper },
  searchMap: { flex: 1 },
  radar: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1.5,
    borderColor: colors.ink,
    backgroundColor: 'rgba(22, 22, 22, 0.04)',
  },
  radarCore: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.ink,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  sheet: {
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.subtleLine,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 12,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.subtleLine,
    marginBottom: 2,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  searchTitle: {
    color: colors.ink,
    fontSize: 22,
    fontWeight: '600',
    letterSpacing: -0.4,
    lineHeight: 28,
  },
  pickup: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
    lineHeight: 22,
  },
  meds: { gap: 4 },
  medLine: { color: colors.ink, fontSize: 15 },
  sent: { color: colors.muted, fontSize: 13, lineHeight: 18 },
})
