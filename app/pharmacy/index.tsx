import { useCallback, useEffect, useState } from 'react'
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getIncomingRequests, getPharmacyHistory, getPharmacyRequest, submitPharmacyResponse } from '../../src/api/pharmacies'
import { ApiError } from '../../src/api/http'
import type { PharmacyResponse, RealtimeEvent, RoutedRequest } from '../../src/api/types'
import { useAuth } from '../../src/auth/AuthProvider'
import {
  AnimatedEntrance,
  Badge,
  BrutalCard,
  Button,
  Field,
  Notice,
  Expand,
  PulseDot,
  SectionLabel,
  colors,
  monoFont,
} from '../../src/components/ui'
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
      setToast(`Request from ${routed.customerName || 'a customer'} arrived`)
    }
    if (event.eventType === 'REQUEST_CLOSED') {
      setIncoming((current) => current.map((item) => item.medicineRequestId === Number(event.requestId) ? { ...item, status: 'CLOSED' } : item))
      setToast(`Request ${event.requestId} closed`)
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
    if (submittingId != null || request.status === 'RESPONDED' || request.status === 'CLOSED') return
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
      setMessage(`Request from ${request.customerName || 'the customer'} saved as ${saved.status}.`)
      setOpenId(null)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The response was not saved.')
    } finally {
      setSubmittingId(null)
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      <AnimatedEntrance index={0}>
        <BrutalCard style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', letterSpacing: 1.3, textTransform: 'uppercase' }}>
              Queue
            </Text>
            <Text style={{ color: colors.ink, fontWeight: '500', fontSize: 15, lineHeight: 21 }}>
              {pending.length} waiting. New requests appear on this screen.
            </Text>
          </View>
          <Badge value={connection} />
        </BrutalCard>
      </AnimatedEntrance>

      {toast ? <Notice tone="ok" text={toast} /> : null}
      {message ? <Notice tone="ok" text={message} /> : null}
      {error ? <Notice text={error} /> : null}
      {incomingQuery.isError ? (
        <Notice text={incomingQuery.error instanceof ApiError ? incomingQuery.error.message : 'The queue could not be loaded.'} />
      ) : null}

      <SectionLabel label={`Incoming (${pending.length})`} />

      {pending.length === 0 && !incomingQuery.isLoading ? (
        <BrutalCard style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <PulseDot color={colors.sage} active size={7} />
          <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 20, flex: 1 }}>
            No pending requests. Listening for new ones.
          </Text>
        </BrutalCard>
      ) : null}

      {pending.map((request, index) => {
        const open = openId === request.requestId
        const draft = drafts[request.requestId] ?? {}
        return (
          <AnimatedEntrance key={request.requestId} index={index + 1}>
            <BrutalCard style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontWeight: '600', fontSize: 16, color: colors.ink, letterSpacing: -0.2, flex: 1 }}>
                  Request from {request.customerName || 'a customer'}
                </Text>
                <Badge value={request.status} />
              </View>
              <Text style={{ color: colors.muted, fontFamily: monoFont, fontSize: 12 }}>
                {request.latitude ?? '—'}, {request.longitude ?? '—'}
                {request.distanceMeters != null ? ` · ${Math.round(request.distanceMeters)} m` : ''}
              </Text>
              {!open ? (
                <Button label="Review medicines" tone="ghost" onPress={() => void openRequest(request)} />
              ) : null}
              <Expand visible={open}>
                <View style={{ gap: 10, paddingTop: 4 }}>
              {request.items.map((item) => (
                <Field
                  key={item.requestItemId ?? item.medicineName}
                  label={`${item.medicineName} (requested ${item.quantity})`}
                  value={draft[item.requestItemId ?? 0] ?? '0'}
                  keyboard="numeric"
                  onChangeText={(value) => setDrafts((current) => ({ ...current, [request.requestId]: { ...draft, [item.requestItemId ?? 0]: value } }))}
                />
              ))}
              <Field label="Rejection note, optional" value={remarks} onChangeText={setRemarks} placeholder="Reason if unavailable" />
                <View style={{ gap: 8, marginTop: 4 }}>
                  <Button label="Accept completely" onPress={() => void send(request, 'all')} disabled={submittingId === request.requestId} />
                  <Button label="Accept these quantities" tone="ghost" onPress={() => void send(request, 'chosen')} disabled={submittingId === request.requestId} />
                  <Button label="Reject" tone="danger" onPress={() => void send(request, 'reject')} disabled={submittingId === request.requestId} />
                </View>
                </View>
              </Expand>
            </BrutalCard>
          </AnimatedEntrance>
        )
      })}

      <SectionLabel label="Your answers" />

      {history.map((response, index) => (
        <AnimatedEntrance key={`${response.responseId}-${response.pharmacyRequestId}`} index={index}>
          <BrutalCard style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontWeight: '600', fontSize: 15, color: colors.ink, letterSpacing: -0.2, flex: 1 }}>
                Request from {response.customerName || 'a customer'}
              </Text>
              <Badge value={response.status === 'UNAVAILABLE' ? 'REJECTED' : response.status} />
            </View>
            <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.subtleLine, paddingTop: 10, gap: 4 }}>
              {response.items.map((item) => (
                <Text key={item.requestItemId} style={{ fontSize: 14, color: colors.ink }}>
                  {item.medicineName}: {item.availableQuantity} of {item.requestedQuantity}
                </Text>
              ))}
            </View>
            {response.status === 'COMPLETE' || response.status === 'PARTIAL' ? (
              <Button
                label={response.customerPhone ? 'Call customer' : 'No customer number'}
                tone="ghost"
                onPress={() => void callPhone(response.customerPhone)}
                disabled={!response.customerPhone}
              />
            ) : null}
          </BrutalCard>
        </AnimatedEntrance>
      ))}
    </ScrollView>
  )
}

function callPhone(phone?: string | null) {
  if (!phone) return
  const number = phone.replace(/[^\d+]/g, '')
  if (!number) return
  void Linking.openURL(`tel:${number}`)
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
