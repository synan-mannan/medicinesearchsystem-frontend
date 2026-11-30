import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cancelMedicineRequest, getTracking } from '../../../src/api/requests'
import { ApiError } from '../../../src/api/http'
import type { MedicineRequest, RealtimeEvent } from '../../../src/api/types'
import { useAuth } from '../../../src/auth/AuthProvider'
import {
  AnimatedEntrance,
  AnimatedNumber,
  Badge,
  BrutalCard,
  Button,
  Notice,
  PulseDot,
  SectionLabel,
  colors,
  monoFont,
} from '../../../src/components/ui'
import { applyRealtimeEvent, responseCounts, routeSignature } from '../../../src/domain/tracking'
import { calculateRoadRoute, type RoutePlan } from '../../../src/map/osrm'
import { TrackingMap } from '../../../src/map/TrackingMap'
import { useRealtimeTopic } from '../../../src/realtime/socket'

export default function TrackingScreen() {
  const params = useLocalSearchParams<{ id: string; created?: string }>()
  const requestId = Number(params.id)
  const { user } = useAuth()
  const queryClient = useQueryClient()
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

  const counts = responseCounts(live)
  const canCancel = ['CREATED', 'SEARCHING', 'AWAITING_RESPONSES', 'PARTIALLY_FULFILLED'].includes(live.status)

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      <AnimatedEntrance index={0}>
        <BrutalCard style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', letterSpacing: 1.3, textTransform: 'uppercase' }}>
              Live
            </Text>
            <Text style={{ color: colors.ink, fontWeight: '600', fontSize: 20, letterSpacing: -0.4 }}>
              {live.requestNumber ?? `REQ-${live.requestId}`}
            </Text>
          </View>
          <Badge value={connection} />
        </BrutalCard>
      </AnimatedEntrance>

      {params.created === '1' ? (
        <Notice tone="ok" text={`Request ${live.requestId} was created and sent to nearby pharmacies.`} />
      ) : null}

      <AnimatedEntrance index={1}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Stat label="Notified" value={counts.contacted} accent={colors.ink} />
          <Stat label="Pending" value={counts.pending} accent={colors.blue} />
          <Stat label="Full" value={counts.complete} accent={colors.sage} />
          <Stat label="Partial" value={counts.partial} accent={colors.gold} />
          <Stat label="Rejected" value={counts.rejected} accent={colors.terracotta} />
        </View>
      </AnimatedEntrance>

      <AnimatedEntrance index={2}>
        <BrutalCard style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontWeight: '600', fontSize: 15, color: colors.ink, letterSpacing: -0.2 }}>
              Medicines
            </Text>
            <Badge value={live.status} />
          </View>
          <Text style={{ fontFamily: monoFont, fontSize: 12, color: colors.muted }}>
            {live.latitude.toFixed(5)}, {live.longitude.toFixed(5)}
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

      <AnimatedEntrance index={3}>
        <TrackingMap
          latitude={live.latitude}
          longitude={live.longitude}
          pharmacies={live.acceptedPharmacies}
          route={route}
          routeError={routeError}
          onRetry={() => setRouteAttempt((value) => value + 1)}
        />
      </AnimatedEntrance>

      <SectionLabel label="Pharmacy responses" />

      {live.responses.length === 0 ? (
        <BrutalCard style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <PulseDot color={colors.gold} active size={7} />
          <Text style={{ color: colors.muted, flex: 1, lineHeight: 20 }}>
            Waiting for the first pharmacy. {counts.pending} still pending.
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
              {response.pharmacyAddress || 'Address unavailable'}{response.pharmacyPhone ? ` · ${response.pharmacyPhone}` : ''}
            </Text>
            <Text style={{ color: colors.muted, fontFamily: monoFont, fontSize: 11 }}>
              {response.latitude != null && response.longitude != null
                ? `${response.latitude.toFixed(5)}, ${response.longitude.toFixed(5)}`
                : 'Not on the accepted route'}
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

function Stat({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <BrutalCard style={{ padding: 12, minWidth: 96, gap: 6 }}>
      <View style={{ height: 2, width: 18, backgroundColor: accent }} />
      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' }}>
        {label}
      </Text>
      <AnimatedNumber value={value} style={{ fontSize: 26, fontWeight: '600', letterSpacing: -0.6, color: colors.ink }} />
    </BrutalCard>
  )
}
