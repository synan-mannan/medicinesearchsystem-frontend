import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { getMedicineRequests } from '../../src/api/requests'
import { ApiError } from '../../src/api/http'
import type { MedicineItem } from '../../src/api/types'
import {
  AnimatedEntrance,
  Badge,
  BrutalCard,
  Button,
  Notice,
  PressableBrutalCard,
  PulseDot,
  SectionLabel,
  colors,
} from '../../src/components/ui'

const filters = ['ALL', 'ACTIVE', 'COMPLETED', 'CLOSED', 'CANCELLED'] as const

function requestTitle(items: MedicineItem[]) {
  const names = items.map((item) => item.medicineName).filter(Boolean)
  if (names.length === 0) return 'Request for medicine'
  if (names.length === 1) return `Request for ${names[0]}`
  return `Request for ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

export default function CustomerHome() {
  const router = useRouter()
  const [filter, setFilter] = useState<(typeof filters)[number]>('ALL')
  const query = useQuery({ queryKey: ['medicine-requests', filter], queryFn: () => getMedicineRequests(filter) })

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      <AnimatedEntrance index={0}>
        <BrutalCard style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 11, fontWeight: '600', letterSpacing: 1.3, color: colors.muted, textTransform: 'uppercase' }}>
              Broadcast
            </Text>
            <PulseDot color={colors.sage} active size={6} />
          </View>
          <Text style={{ color: colors.ink, fontSize: 20, fontWeight: '600', letterSpacing: -0.4, lineHeight: 26 }}>
            One list, sent to every pharmacy in range.
          </Text>
          <Button label="New request" onPress={() => router.push('/customer/new')} />
        </BrutalCard>
      </AnimatedEntrance>

      <AnimatedEntrance index={1}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
          {filters.map((item) => (
            <Button
              key={item}
              compact
              label={item}
              tone={item === filter ? 'dark' : 'ghost'}
              onPress={() => setFilter(item)}
            />
          ))}
        </ScrollView>
      </AnimatedEntrance>

      <SectionLabel
        label="Requests"
        right={
          query.data ? (
            <Text style={{ fontSize: 12, fontWeight: '500', color: colors.muted }}>
              {query.data.content.length} shown
            </Text>
          ) : null
        }
      />

      {query.isLoading ? (
        <BrutalCard style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <PulseDot color={colors.gold} active size={7} />
          <Text style={{ fontWeight: '500', color: colors.ink }}>Loading requests</Text>
        </BrutalCard>
      ) : null}

      {query.isError ? (
        <Notice text={query.error instanceof ApiError ? query.error.message : 'Requests could not be loaded.'} />
      ) : null}

      {query.data?.content.length === 0 ? (
        <BrutalCard>
          <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>
            No requests in this view yet.
          </Text>
        </BrutalCard>
      ) : null}

      {query.data?.content.map((request, index) => (
        <AnimatedEntrance key={request.requestId} index={index + 2}>
          <PressableBrutalCard onPress={() => router.push(`/customer/request/${request.requestId}`)}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontWeight: '600', fontSize: 15, color: colors.ink, flex: 1, letterSpacing: -0.2 }}>
                {requestTitle(request.items)}
              </Text>
              <Badge value={request.status === 'FULFILLED' ? 'COMPLETED' : request.status} />
            </View>
          </PressableBrutalCard>
        </AnimatedEntrance>
      ))}
    </ScrollView>
  )
}
