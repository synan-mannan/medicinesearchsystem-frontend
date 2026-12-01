import type {
  MedicineItem,
  MedicineRequest,
  PharmacyResponse,
  RawMedicineItem,
  RawMedicineRequest,
  RawPharmacyResponse,
  RawResponseItem,
  RawRoutedRequest,
  ResponseLine,
  RoutedRequest,
} from '../api/types'

export function isAcceptedStatus(status?: string | null): boolean {
  return status === 'COMPLETE' || status === 'PARTIAL'
}

export function normalizeItems(raw?: RawMedicineItem[] | null): MedicineItem[] {
  return (raw ?? [])
    .filter((item) => item && item.medicineName)
    .map((item) => ({
      requestItemId: item.requestItemId,
      medicineName: item.medicineName ?? 'Medicine',
      quantity: item.quantity ?? 0,
      dosage: item.dosage,
      notes: item.notes,
    }))
}

export function normalizeResponse(raw: RawPharmacyResponse): PharmacyResponse | null {
  if (raw.pharmacyId == null) return null
  const items = Object.values(raw.responseItems ?? {}).map(normalizeLine)
  return {
    responseId: raw.responseId ?? 0,
    pharmacyId: raw.pharmacyId,
    pharmacyRequestId: raw.requestId ?? 0,
    medicineRequestId: raw.medicineRequestId,
    status: raw.status ?? 'PENDING',
    pharmacyName: raw.pharmacyName || `Pharmacy ${raw.pharmacyId}`,
    customerName: raw.customerName,
    pharmacyAddress: raw.pharmacyAddress,
    pharmacyPhone: raw.pharmacyPhone,
    customerPhone: raw.customerPhone,
    pharmacyEmail: raw.pharmacyEmail,
    latitude: finiteOrNull(raw.pharmacyLatitude),
    longitude: finiteOrNull(raw.pharmacyLongitude),
    distanceMeters: raw.distanceMeters,
    respondedAt: raw.respondedAt,
    items,
  }
}

function normalizeLine(raw: RawResponseItem): ResponseLine {
  const requested = raw.requestedQuantity ?? 0
  const available = raw.availableQuantity ?? 0
  return {
    requestItemId: raw.requestItemId ?? 0,
    medicineName: raw.medicineName || 'Medicine',
    dosage: raw.dosage,
    requestedQuantity: requested,
    availableQuantity: available,
    unavailableQuantity: raw.unavailableQuantity ?? Math.max(requested - available, 0),
    availabilityStatus: raw.availabilityStatus ?? availabilityFor(available, requested),
    price: raw.price,
    alternativeMedicineName: raw.alternativeMedicineName,
    remarks: raw.remarks,
  }
}

export function availabilityFor(available: number, requested: number): ResponseLine['availabilityStatus'] {
  if (available <= 0) return 'UNAVAILABLE'
  if (available >= requested) return 'AVAILABLE'
  return 'PARTIALLY_AVAILABLE'
}

export function overallStatus(lines: Array<{ available: number; requested: number }>): 'COMPLETE' | 'PARTIAL' | 'UNAVAILABLE' {
  if (lines.length === 0 || lines.every((line) => line.available <= 0)) return 'UNAVAILABLE'
  if (lines.every((line) => line.available === line.requested)) return 'COMPLETE'
  return 'PARTIAL'
}

export function normalizeRequest(raw: RawMedicineRequest): MedicineRequest {
  const responses = (raw.pharmacyResponses ?? [])
    .map(normalizeResponse)
    .filter((item): item is PharmacyResponse => item !== null)
  const acceptedFromServer = (raw.acceptedPharmacies ?? [])
    .map(normalizeResponse)
    .filter((item): item is PharmacyResponse => item !== null && isAcceptedStatus(item.status))
  const request: MedicineRequest = {
    requestId: raw.requestId ?? 0,
    requestNumber: raw.requestNumber,
    status: raw.status ?? 'CREATED',
    customerId: raw.customerId,
    latitude: raw.latitude ?? 0,
    longitude: raw.longitude ?? 0,
    items: normalizeItems(raw.items ?? raw.medicines),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    completedAt: raw.completedAt,
    expiresAt: raw.expiresAt,
    pharmaciesContacted: raw.pharmaciesContacted ?? 0,
    pharmaciesResponded: raw.pharmaciesResponded ?? responses.length,
    pharmaciesPending: raw.pharmaciesPending ?? 0,
    responses,
    acceptedPharmacies: [],
  }
  request.acceptedPharmacies = acceptedRoute(
    acceptedFromServer.length > 0 ? mergeResponses(responses, acceptedFromServer) : responses,
  )
  return request
}

export function normalizeRouted(raw: RawRoutedRequest, receivedAt?: string): RoutedRequest | null {
  if (raw.requestId == null || raw.medicineRequestId == null) return null
  return {
    requestId: raw.requestId,
    medicineRequestId: raw.medicineRequestId,
    pharmacyId: raw.pharmacyId ?? 0,
    pharmacyName: raw.pharmacyName,
    status: raw.status ?? 'PENDING',
    distanceMeters: raw.distanceMeters,
    customerId: raw.customerId,
    customerName: raw.customerName,
    customerPhone: raw.customerPhone,
    latitude: raw.latitude,
    longitude: raw.longitude,
    items: normalizeItems(raw.items ?? raw.medicines),
    receivedAt,
  }
}

export function acceptedRoute(responses: PharmacyResponse[]): PharmacyResponse[] {
  return responses
    .filter(
      (response) =>
        isAcceptedStatus(response.status) &&
        response.latitude != null &&
        response.longitude != null,
    )
    .sort((left, right) => (left.distanceMeters ?? Number.POSITIVE_INFINITY) - (right.distanceMeters ?? Number.POSITIVE_INFINITY))
}

export function mergeResponses(current: PharmacyResponse[], incoming: PharmacyResponse[]): PharmacyResponse[] {
  const byPharmacy = new Map<number, PharmacyResponse>()
  for (const response of current) byPharmacy.set(response.pharmacyId, response)
  for (const response of incoming) {
    const existing = byPharmacy.get(response.pharmacyId)
    byPharmacy.set(response.pharmacyId, existing ? { ...existing, ...response, items: response.items.length > 0 ? response.items : existing.items } : response)
  }
  return [...byPharmacy.values()]
}

function finiteOrNull(value?: number | null): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}
