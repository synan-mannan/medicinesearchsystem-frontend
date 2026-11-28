import { useCallback, useEffect, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getIncomingRequests, getPharmacyHistory, getPharmacyRequest, submitPharmacyResponse } from '../../src/api/pharmacies'
import { ApiError } from '../../src/api/http'
import type { PharmacyResponse, RealtimeEvent, RoutedRequest } from '../../src/api/types'
import { useAuth } from '../../src/auth/AuthProvider'
import { Badge, Button, Field, Notice, colors } from '../../src/components/ui'
import { normalizeRouted } from '../../src/domain/normalize'
import { useRealtimeTopic } from '../../src/realtime/socket'

export default function PharmacyInbox() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [incoming, setIncoming] = useState<RoutedRequest[]>([])
  const [history, setHistory] = useState<PharmacyResponse[]>([])
  const [openId, setOpenId] = useState<number | null>(null)
  const [drafts, setDrafts] = useState<Record<number, Record<number, string>>>({})
  const [remarks, setRemarks] = useState('')
  const [submittingId, setSubmittingId] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  const incomingQuery = useQuery({ queryKey: ['pharmacy-requests'], queryFn: () => getIncomingRequests() })
  const historyQuery = useQuery({ queryKey: ['pharmacy-history'], queryFn: getPharmacyHistory })

  useEffect(() => {
    if (!incomingQuery.data) return
    setIncoming((current) => mergeIncoming(incomingQuery.data.content, current))
  }, [incomingQuery.data])
  useEffect(() => {
    if (historyQuery.data) setHistory(historyQuery.data)
  }, [historyQuery.data])

  const onEvent = useCallback((event: RealtimeEvent) => {
    if (event.eventType === 'REQUEST_RECEIVED' && event.pharmacyRequest) {
      const routed = normalizeRouted(event.pharmacyRequest, event.timestamp)
      if (!routed) return
      setIncoming((current) => current.some((item) => item.requestId === routed.requestId) ? current : [routed, ...current])
      setToast(`Request ${routed.medicineRequestId} arrived`)
    }
    if (event.eventType === 'PHARMACY_RESPONSE_UPDATED' && event.pharmacyResponse?.requestId) {
      const pharmacyRequestId = event.pharmacyResponse.requestId
      setIncoming((current) => current.map((item) => item.requestId === pharmacyRequestId ? { ...item, status: 'RESPONDED' } : item))
    }
  }, [])
  const onReconnect = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['pharmacy-requests'] })
    void queryClient.invalidateQueries({ queryKey: ['pharmacy-history'] })
  }, [queryClient])
  const connection = useRealtimeTopic(user?.pharmacyId ? `/topic/pharmacy/${user.pharmacyId}/requests` : null, onEvent, onReconnect)
  const pending = incoming.filter((item) => item.status === 'PENDING' || item.status === 'VIEWED')

  async function openRequest(request: RoutedRequest) {
    setOpenId(request.requestId)
    setError('')
    try {
      const detail = await getPharmacyRequest(request.requestId)
      setIncoming((current) => current.map((item) => item.requestId === detail.requestId ? { ...item, ...detail } : item))
      setDrafts((current) => ({
        ...current,
        [detail.requestId]: Object.fromEntries(detail.items.map((item) => [item.requestItemId ?? 0, String(item.quantity)])),
      }))
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The request could not be opened.')
    }
  }

  async function send(request: RoutedRequest, mode: 'all' | 'chosen' | 'reject') {
    if (submittingId != null || request.status === 'RESPONDED') return
    if (request.items.some((item) => item.requestItemId == null)) {
      setError('This request is missing medicine identifiers, so it cannot be answered yet.')
      return
    }
    setSubmittingId(request.requestId)
    setError('')
    try {
      const draft = drafts[request.requestId] ?? {}
      const saved = await submitPharmacyResponse(request.requestId, request.items.map((item) => ({
        requestItemId: item.requestItemId ?? 0,
        medicineName: item.medicineName,
        requested: item.quantity,
        available: mode === 'all' ? item.quantity : mode === 'reject' ? 0 : Number(draft[item.requestItemId ?? 0] ?? 0),
        remarks: mode === 'reject' ? remarks : undefined,
      })))
      setIncoming((current) => current.map((item) => item.requestId === request.requestId ? { ...item, status: 'RESPONDED' } : item))
      setHistory((current) => [saved, ...current.filter((item) => item.pharmacyRequestId !== saved.pharmacyRequestId)])
      setMessage(`Request ${request.medicineRequestId} saved as ${saved.status}.`)
      setOpenId(null)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The response was not saved.')
    } finally {
      setSubmittingId(null)
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.muted, flex: 1 }}>{pending.length} waiting. New requests appear without leaving this screen.</Text>
        <Badge value={connection} />
      </View>
      {toast ? <Notice tone="ok" text={toast} /> : null}
      {message ? <Notice tone="ok" text={message} /> : null}
      {error ? <Notice text={error} /> : null}
      {incomingQuery.isError ? <Notice text={incomingQuery.error instanceof ApiError ? incomingQuery.error.message : 'The queue could not be loaded.'} /> : null}
      {pending.length === 0 && !incomingQuery.isLoading ? <Text style={{ color: colors.muted }}>No pending requests.</Text> : null}
      {pending.map((request) => {
        const open = openId === request.requestId
        const draft = drafts[request.requestId] ?? {}
        return (
          <View key={request.requestId} style={{ backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontWeight: '700' }}>Request {request.medicineRequestId}</Text>
              <Badge value={request.status} />
            </View>
            <Text style={{ color: colors.muted }}>Customer {request.latitude ?? '—'}, {request.longitude ?? '—'}{request.distanceMeters != null ? ` · ${Math.round(request.distanceMeters)} m` : ''}</Text>
            {!open ? <Button label="Review medicines" onPress={() => void openRequest(request)} /> : null}
            {open ? request.items.map((item) => (
              <Field
                key={item.requestItemId ?? item.medicineName}
                label={`${item.medicineName} requested ${item.quantity}`}
                value={draft[item.requestItemId ?? 0] ?? '0'}
                keyboard="numeric"
                onChangeText={(value) => setDrafts((current) => ({ ...current, [request.requestId]: { ...draft, [item.requestItemId ?? 0]: value } }))}
              />
            )) : null}
            {open ? <Field label="Rejection note, optional" value={remarks} onChangeText={setRemarks} /> : null}
            {open ? (
              <View style={{ gap: 8 }}>
                <Button label="Accept completely" onPress={() => void send(request, 'all')} disabled={submittingId === request.requestId} />
                <Button label="Accept these quantities" tone="ghost" onPress={() => void send(request, 'chosen')} disabled={submittingId === request.requestId} />
                <Button label="Reject" tone="danger" onPress={() => void send(request, 'reject')} disabled={submittingId === request.requestId} />
              </View>
            ) : null}
          </View>
        )
      })}
      <Text style={{ fontSize: 22, fontWeight: '600' }}>Your answers</Text>
      {history.map((response) => (
        <View key={`${response.responseId}-${response.pharmacyRequestId}`} style={{ backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontWeight: '700' }}>Request {response.medicineRequestId}</Text>
            <Badge value={response.status === 'UNAVAILABLE' ? 'REJECTED' : response.status} />
          </View>
          {response.items.map((item) => <Text key={item.requestItemId}>{item.medicineName}: {item.availableQuantity} of {item.requestedQuantity}</Text>)}
        </View>
      ))}
    </ScrollView>
  )
}

function mergeIncoming(server: RoutedRequest[], local: RoutedRequest[]) {
  const byId = new Map<number, RoutedRequest>()
  for (const item of server) byId.set(item.requestId, item)
  for (const item of local) {
    const existing = byId.get(item.requestId)
    if (!existing) byId.set(item.requestId, item)
    else if (item.status === 'RESPONDED') byId.set(item.requestId, { ...existing, ...item })
  }
  return [...byId.values()]
}
