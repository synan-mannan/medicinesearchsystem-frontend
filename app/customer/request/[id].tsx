import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cancelMedicineRequest, getTracking } from '../../../src/api/requests'
import { ApiError } from '../../../src/api/http'
import type { MedicineRequest, RealtimeEvent } from '../../../src/api/types'
import { useAuth } from '../../../src/auth/AuthProvider'
import { Badge, Button, Notice, colors } from '../../../src/components/ui'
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
    return <View style={{ padding: 16 }}>{query.isError ? <Notice text={query.error instanceof ApiError ? query.error.message : 'The request could not be loaded.'} /> : <Text>Loading the latest request…</Text>}</View>
  }

  const counts = responseCounts(live)
  const canCancel = ['CREATED', 'SEARCHING', 'AWAITING_RESPONSES', 'PARTIALLY_FULFILLED'].includes(live.status)

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontWeight: '700', fontSize: 18, flex: 1 }}>{live.requestNumber ?? `Request ${live.requestId}`}</Text>
        <Badge value={connection} />
      </View>
      {params.created === '1' ? <Notice tone="ok" text={`Request ${live.requestId} was created and sent to nearby pharmacies.`} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Stat label="Notified" value={counts.contacted} />
        <Stat label="Pending" value={counts.pending} />
        <Stat label="Full" value={counts.complete} />
        <Stat label="Partial" value={counts.partial} />
        <Stat label="Rejected" value={counts.rejected} />
      </View>
      <View style={{ backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontWeight: '700' }}>Request</Text>
          <Badge value={live.status} />
        </View>
        <Text>Start {live.latitude.toFixed(5)}, {live.longitude.toFixed(5)}</Text>
        {live.items.map((item) => <Text key={`${item.requestItemId ?? item.medicineName}`}>{item.medicineName} × {item.quantity}{item.dosage ? ` · ${item.dosage}` : ''}</Text>)}
        {canCancel ? <Button label={cancel.isPending ? 'Cancelling…' : 'Cancel request'} tone="danger" onPress={() => cancel.mutate()} disabled={cancel.isPending} /> : null}
        {cancel.isError ? <Notice text={cancel.error instanceof ApiError ? cancel.error.message : 'Cancel failed.'} /> : null}
      </View>
      <TrackingMap
        latitude={live.latitude}
        longitude={live.longitude}
        pharmacies={live.acceptedPharmacies}
        route={route}
        routeError={routeError}
        onRetry={() => setRouteAttempt((value) => value + 1)}
      />
      <Text style={{ fontSize: 22, fontWeight: '600' }}>Pharmacy responses</Text>
      {live.responses.length === 0 ? <Text style={{ color: colors.muted }}>Waiting for the first pharmacy. {counts.pending} still pending.</Text> : null}
      {live.responses.map((response) => (
        <View key={response.pharmacyId} style={{ backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ fontWeight: '700', flex: 1 }}>{response.pharmacyName}</Text>
            <Badge value={response.status === 'UNAVAILABLE' ? 'REJECTED' : response.status} />
          </View>
          <Text style={{ color: colors.muted }}>{response.pharmacyAddress || 'Address unavailable'}{response.pharmacyPhone ? ` · ${response.pharmacyPhone}` : ''}</Text>
          <Text style={{ color: colors.muted }}>
            {response.latitude != null && response.longitude != null ? `${response.latitude.toFixed(5)}, ${response.longitude.toFixed(5)}` : 'Not included on the accepted route'}
          </Text>
          {response.items.map((item) => (
            <Text key={item.requestItemId}>{item.medicineName}: {item.availableQuantity} of {item.requestedQuantity}{item.unavailableQuantity > 0 ? ` · ${item.unavailableQuantity} unavailable` : ''}</Text>
          ))}
        </View>
      ))}
    </ScrollView>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 14, padding: 10, minWidth: 88 }}>
      <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
      <Text style={{ fontSize: 22, fontWeight: '700' }}>{value}</Text>
    </View>
  )
}
