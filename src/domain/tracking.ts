import type { MedicineRequest, PharmacyResponse, RealtimeEvent } from '../api/types'
import { acceptedRoute, isAcceptedStatus, mergeResponses, normalizeRequest, normalizeResponse } from './normalize'

export interface ResponseCounts {
  contacted: number
  responded: number
  pending: number
  complete: number
  partial: number
  rejected: number
}

export function responseCounts(request: MedicineRequest): ResponseCounts {
  const complete = request.responses.filter((response) => response.status === 'COMPLETE').length
  const partial = request.responses.filter((response) => response.status === 'PARTIAL').length
  const rejected = request.responses.filter((response) => response.status === 'UNAVAILABLE').length
  const responded = request.responses.length
  const contacted = Math.max(request.pharmaciesContacted, responded)
  const pending = Math.max(request.pharmaciesPending, contacted - responded, 0)
  return { contacted, responded, pending, complete, partial, rejected }
}

export function applyRealtimeEvent(request: MedicineRequest, event: RealtimeEvent): MedicineRequest {
  if (Number(event.requestId) !== request.requestId) return request

  let next: MedicineRequest = { ...request, responses: [...request.responses] }

  if (event.customerRequest) {
    const snapshot = normalizeRequest(event.customerRequest)
    next = {
      ...next,
      ...snapshot,
      items: snapshot.items.length > 0 ? snapshot.items : next.items,
      responses: snapshot.responses.length > 0 ? mergeResponses(next.responses, snapshot.responses) : next.responses,
      latitude: event.customerRequest.latitude != null ? snapshot.latitude : next.latitude,
      longitude: event.customerRequest.longitude != null ? snapshot.longitude : next.longitude,
    }
  }

  if (event.requestStatus) next.status = event.requestStatus

  const fromEvent = responseFromEvent(event)
  if (fromEvent) {
    next.responses = mergeResponses(next.responses, [fromEvent])
  }

  next.acceptedPharmacies = acceptedRoute(next.responses)
  next.pharmaciesResponded = next.responses.length
  next.pharmaciesPending = Math.max(next.pharmaciesContacted - next.responses.length, 0)
  return next
}

function responseFromEvent(event: RealtimeEvent): PharmacyResponse | null {
  if (event.pharmacyResponse) {
    const normalized = normalizeResponse(event.pharmacyResponse)
    if (!normalized) return null
    if (!isAcceptedStatus(normalized.status)) {
      return { ...normalized, latitude: null, longitude: null }
    }
    return {
      ...normalized,
      latitude: normalized.latitude ?? finite(event.pharmacyLatitude),
      longitude: normalized.longitude ?? finite(event.pharmacyLongitude),
    }
  }

  if (!event.pharmacyId) return null
  if (
    event.eventType !== 'PHARMACY_ACCEPTED' &&
    event.eventType !== 'PHARMACY_PARTIALLY_ACCEPTED' &&
    event.eventType !== 'PHARMACY_REJECTED'
  ) {
    return null
  }

  const status =
    event.responseStatus ??
    (event.eventType === 'PHARMACY_ACCEPTED'
      ? 'COMPLETE'
      : event.eventType === 'PHARMACY_PARTIALLY_ACCEPTED'
        ? 'PARTIAL'
        : 'UNAVAILABLE')
  const accepted = isAcceptedStatus(status)
  return {
    responseId: 0,
    pharmacyId: event.pharmacyId,
    pharmacyRequestId: 0,
    status,
    pharmacyName: `Pharmacy ${event.pharmacyId}`,
    latitude: accepted ? finite(event.pharmacyLatitude) : null,
    longitude: accepted ? finite(event.pharmacyLongitude) : null,
    respondedAt: event.timestamp,
    items: (event.acceptedMedicines ?? []).map((item) => ({
      requestItemId: item.requestItemId ?? 0,
      medicineName: item.medicineName || 'Medicine',
      dosage: item.dosage,
      requestedQuantity: item.requestedQuantity ?? item.availableQuantity ?? 0,
      availableQuantity: item.availableQuantity ?? 0,
      unavailableQuantity: item.unavailableQuantity ?? 0,
      availabilityStatus: item.availabilityStatus ?? 'AVAILABLE',
      price: item.price,
      alternativeMedicineName: item.alternativeMedicineName,
      remarks: item.remarks,
    })),
  }
}

function finite(value?: number | null): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function routeSignature(request: MedicineRequest): string {
  const stops = request.acceptedPharmacies
    .map((pharmacy) => `${pharmacy.pharmacyId}:${pharmacy.latitude},${pharmacy.longitude}`)
    .join('|')
  return `${request.latitude},${request.longitude}|${stops}`
}
