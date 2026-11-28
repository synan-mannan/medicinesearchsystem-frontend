import { apiRequest } from './http'
import type {
  PageResult,
  PharmacyResponse,
  RawPage,
  RawPharmacyResponse,
  RawRoutedRequest,
  RoutedRequest,
} from './types'
import { availabilityFor, normalizeResponse, normalizeRouted, overallStatus } from '../domain/normalize'

export function getIncomingRequests(page = 0, size = 50) {
  return apiRequest<RawPage<RawRoutedRequest>>('/api/pharmacies/requests', {
    params: { page, size },
  }).then((result) => normalizePage(result))
}

export function getPharmacyRequest(pharmacyRequestId: number) {
  return apiRequest<RawRoutedRequest>(`/api/pharmacies/requests/${pharmacyRequestId}`).then((raw) => {
    const routed = normalizeRouted(raw)
    if (!routed) throw new Error('The pharmacy request could not be read.')
    return routed
  })
}

export function getPharmacyHistory() {
  return apiRequest<RawPharmacyResponse[]>('/api/pharmacies/responses').then((rows) =>
    rows.map(normalizeResponse).filter((row): row is PharmacyResponse => row !== null),
  )
}

export interface QuantityChoice {
  requestItemId: number
  medicineName: string
  requested: number
  available: number
  remarks?: string
}

export function submitPharmacyResponse(pharmacyRequestId: number, choices: QuantityChoice[]) {
  const lines = choices.map((choice) => ({
    available: clamp(choice.available, 0, choice.requested),
    requested: choice.requested,
  }))
  const status = overallStatus(lines)
  const responseItems: Record<number, unknown> = {}
  choices.forEach((choice) => {
    const available = clamp(choice.available, 0, choice.requested)
    responseItems[choice.requestItemId] = {
      requestItemId: choice.requestItemId,
      availableQuantity: available,
      availabilityStatus: availabilityFor(available, choice.requested),
      remarks: choice.remarks?.trim() || null,
    }
  })
  return apiRequest<RawPharmacyResponse>(`/api/pharmacies/requests/${pharmacyRequestId}/respond`, {
    method: 'POST',
    body: { overallStatus: status, responseItems },
  }).then((raw) => {
    const response = normalizeResponse(raw)
    if (!response) throw new Error('The pharmacy response was saved without a pharmacy id.')
    return response
  })
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.trunc(value)))
}

function normalizePage(raw: RawPage<RawRoutedRequest>): PageResult<RoutedRequest> {
  const content = (raw.content ?? [])
    .map((item) => normalizeRouted(item))
    .filter((item): item is RoutedRequest => item !== null)
  return {
    content,
    totalElements: raw.totalElements ?? content.length,
    totalPages: raw.totalPages ?? 1,
    number: raw.number ?? 0,
    size: raw.size ?? content.length,
  }
}
