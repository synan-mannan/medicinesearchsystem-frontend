import { apiRequest } from './http'
import type { MedicineRequest, PageResult, PharmacyResponse, RawMedicineRequest, RawPage, RawPharmacyResponse } from './types'
import { normalizeRequest, normalizeResponse } from '../domain/normalize'

export interface NewMedicineRequest {
  latitude: number
  longitude: number
  items: Array<{ medicineName: string; quantity: number; dosage?: string }>
}

export function createMedicineRequest(body: NewMedicineRequest) {
  return apiRequest<RawMedicineRequest>('/api/medicine-requests', { method: 'POST', body }).then(normalizeRequest)
}

export function getMedicineRequests(filter = 'ALL', page = 0, size = 20) {
  return apiRequest<RawPage<RawMedicineRequest>>('/api/medicine-requests', {
    params: { filter, page, size },
  }).then((pageResult) => normalizePage(pageResult, normalizeRequest))
}

export function getMedicineRequest(requestId: number) {
  return apiRequest<RawMedicineRequest>(`/api/medicine-requests/${requestId}`).then(normalizeRequest)
}

export function getTracking(requestId: number) {
  return apiRequest<RawMedicineRequest>(`/api/medicine-requests/${requestId}/tracking`).then(normalizeRequest)
}

export function getResponses(requestId: number) {
  return apiRequest<RawPharmacyResponse[]>(`/api/medicine-requests/${requestId}/responses`).then((rows) =>
    rows.map(normalizeResponse).filter((row): row is PharmacyResponse => row !== null),
  )
}

export function getAcceptedPharmacies(requestId: number) {
  return apiRequest<RawPharmacyResponse[]>(`/api/medicine-requests/${requestId}/accepted-pharmacies`).then((rows) =>
    rows.map(normalizeResponse).filter((row): row is PharmacyResponse => row !== null),
  )
}

export function cancelMedicineRequest(requestId: number) {
  return apiRequest<RawMedicineRequest>(`/api/medicine-requests/${requestId}/cancel`, {
    method: 'PATCH',
  }).then(normalizeRequest)
}

function normalizePage<TRaw, T>(raw: RawPage<TRaw>, mapItem: (item: TRaw) => T): PageResult<T> {
  const content = (raw.content ?? []).map(mapItem)
  return {
    content,
    totalElements: raw.totalElements ?? content.length,
    totalPages: raw.totalPages ?? 1,
    number: raw.number ?? 0,
    size: raw.size ?? content.length,
  }
}

export type { MedicineRequest }
