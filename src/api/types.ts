export type Role = 'CUSTOMER' | 'PHARMACY' | 'ADMIN'

export interface AuthSession {
  accessToken: string
  tokenType: string
  expiresAt: string
  role: Role
}

export interface CurrentUser {
  accountId: number
  email: string
  role: Role
  customerId: number | null
  pharmacyId: number | null
}

export interface MedicineItem {
  requestItemId?: number
  medicineName: string
  quantity: number
  dosage?: string | null
  notes?: string | null
}

export interface ResponseLine {
  requestItemId: number
  medicineName: string
  dosage?: string | null
  requestedQuantity: number
  availableQuantity: number
  unavailableQuantity: number
  availabilityStatus: 'AVAILABLE' | 'PARTIALLY_AVAILABLE' | 'UNAVAILABLE'
  price?: number | null
  alternativeMedicineName?: string | null
  remarks?: string | null
}

export interface PharmacyResponse {
  responseId: number
  pharmacyId: number
  pharmacyRequestId: number
  medicineRequestId?: number
  status: string
  pharmacyName: string
  customerName?: string
  pharmacyAddress?: string
  pharmacyPhone?: string
  customerPhone?: string
  pharmacyEmail?: string
  latitude: number | null
  longitude: number | null
  distanceMeters?: number | null
  respondedAt?: string
  items: ResponseLine[]
}

export interface MedicineRequest {
  requestId: number
  requestNumber?: string
  status: string
  customerId?: number
  latitude: number
  longitude: number
  items: MedicineItem[]
  createdAt?: string
  updatedAt?: string
  completedAt?: string
  expiresAt?: string
  pharmaciesContacted: number
  pharmaciesResponded: number
  pharmaciesPending: number
  responses: PharmacyResponse[]
  acceptedPharmacies: PharmacyResponse[]
}

export interface PageResult<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

export interface RoutedRequest {
  requestId: number
  medicineRequestId: number
  pharmacyId: number
  pharmacyName?: string
  status: string
  distanceMeters?: number | null
  customerId?: number
  customerName?: string
  customerPhone?: string
  latitude?: number | null
  longitude?: number | null
  items: MedicineItem[]
  receivedAt?: string
}

export interface RealtimeEvent {
  eventType: string
  requestId: number
  customerId?: number | null
  pharmacyId?: number | null
  requestStatus?: string | null
  responseStatus?: string | null
  pharmacyLatitude?: number | null
  pharmacyLongitude?: number | null
  acceptedMedicines?: RawResponseItem[]
  customerRequest?: RawMedicineRequest | null
  pharmacyRequest?: RawRoutedRequest | null
  pharmacyResponse?: RawPharmacyResponse | null
  timestamp?: string
}

export interface RawMedicineItem {
  requestItemId?: number
  medicineName?: string
  quantity?: number
  dosage?: string | null
  notes?: string | null
}

export interface RawResponseItem {
  requestItemId?: number
  medicineName?: string
  dosage?: string | null
  requestedQuantity?: number
  availableQuantity?: number
  unavailableQuantity?: number
  availabilityStatus?: ResponseLine['availabilityStatus']
  price?: number | null
  alternativeMedicineName?: string | null
  remarks?: string | null
}

export interface RawPharmacyResponse {
  responseId?: number
  pharmacyId?: number
  requestId?: number
  medicineRequestId?: number
  status?: string
  pharmacyName?: string
  customerName?: string
  pharmacyAddress?: string
  pharmacyPhone?: string
  customerPhone?: string
  pharmacyEmail?: string
  pharmacyLatitude?: number | null
  pharmacyLongitude?: number | null
  distanceMeters?: number | null
  respondedAt?: string
  responseItems?: Record<string, RawResponseItem>
}

export interface RawMedicineRequest {
  requestId?: number
  requestNumber?: string
  status?: string
  customerId?: number
  latitude?: number
  longitude?: number
  items?: RawMedicineItem[]
  medicines?: RawMedicineItem[]
  createdAt?: string
  updatedAt?: string
  completedAt?: string
  expiresAt?: string
  pharmaciesContacted?: number
  pharmaciesResponded?: number
  pharmaciesPending?: number
  pharmacyResponses?: RawPharmacyResponse[]
  acceptedPharmacies?: RawPharmacyResponse[]
}

export interface RawRoutedRequest {
  requestId?: number
  medicineRequestId?: number
  pharmacyId?: number
  pharmacyName?: string
  status?: string
  distanceMeters?: number | null
  customerId?: number
  customerName?: string
  customerPhone?: string
  latitude?: number | null
  longitude?: number | null
  items?: RawMedicineItem[]
  medicines?: RawMedicineItem[]
}

export interface RawPage<T> {
  content?: T[]
  totalElements?: number
  totalPages?: number
  number?: number
  size?: number
}
