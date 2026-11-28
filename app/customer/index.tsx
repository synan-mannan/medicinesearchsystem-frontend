import { useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { getMedicineRequests } from '../../src/api/requests'
import { ApiError } from '../../src/api/http'
import { Badge, Button, Notice, colors } from '../../src/components/ui'

const filters = ['ALL', 'ACTIVE', 'COMPLETED', 'CANCELLED'] as const

export default function CustomerHome() {
  const router = useRouter()
  const [filter, setFilter] = useState<(typeof filters)[number]>('ALL')
  const query = useQuery({ queryKey: ['medicine-requests', filter], queryFn: () => getMedicineRequests(filter) })

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ color: colors.muted }}>Each submission is one request, shared with every pharmacy in range.</Text>
      <Button label="New request" onPress={() => router.push('/customer/new')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {filters.map((item) => (
          <Button key={item} label={item} tone={item === filter ? 'primary' : 'ghost'} onPress={() => setFilter(item)} />
        ))}
      </ScrollView>
      {query.isLoading ? <Text>Loading requests…</Text> : null}
      {query.isError ? <Notice text={query.error instanceof ApiError ? query.error.message : 'Requests could not be loaded.'} /> : null}
      {query.data?.content.length === 0 ? <Text style={{ color: colors.muted }}>No requests in this view yet.</Text> : null}
      {query.data?.content.map((request) => (
        <Pressable key={request.requestId} onPress={() => router.push(`/customer/request/${request.requestId}`)} style={{ backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ fontWeight: '700', flex: 1 }}>{request.requestNumber ?? `Request ${request.requestId}`}</Text>
            <Badge value={request.status} />
          </View>
          <Text>{request.items.map((item) => `${item.medicineName} × ${item.quantity}`).join(', ') || 'Medicines'}</Text>
          <Text style={{ color: colors.muted }}>{request.pharmaciesContacted} notified · {request.acceptedPharmacies.length} accepted</Text>
        </Pressable>
      ))}
    </ScrollView>
  )
}
