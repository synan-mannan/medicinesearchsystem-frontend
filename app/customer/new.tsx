import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createMedicineRequest } from '../../src/api/requests'
import { ApiError } from '../../src/api/http'
import { usePhoneLocation, validPoint } from '../../src/components/useLocation'
import {
  AnimatedEntrance,
  BrutalCard,
  Button,
  Field,
  Notice,
  PulseDot,
  SectionLabel,
  colors,
  monoFont,
} from '../../src/components/ui'

const suggestions = ['Paracetamol', 'Amoxicillin', 'Cetirizine', 'Ibuprofen', 'Azithromycin', 'ORS']

interface DraftMedicine {
  medicineName: string
  quantity: string
  dosage: string
}

export default function NewRequest() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const location = usePhoneLocation()
  const [name, setName] = useState('')
  const [medicines, setMedicines] = useState<DraftMedicine[]>([])
  const [error, setError] = useState('')

  function addMedicine(medicineName: string) {
    const trimmed = medicineName.trim()
    if (!trimmed) return
    setMedicines((current) => current.some((item) => item.medicineName.toLowerCase() === trimmed.toLowerCase())
      ? current
      : [...current, { medicineName: trimmed, quantity: '1', dosage: '' }])
    setName('')
  }

  const mutation = useMutation({
    mutationFn: createMedicineRequest,
    onSuccess: async (request) => {
      await queryClient.invalidateQueries({ queryKey: ['medicine-requests'] })
      router.replace({ pathname: '/customer/request/[id]', params: { id: String(request.requestId), created: '1' } })
    },
  })

  function submit() {
    const parsed = medicines.map((item) => ({ ...item, quantity: Number(item.quantity) }))
    if (parsed.length === 0 || parsed.some((item) => !Number.isInteger(item.quantity) || item.quantity < 1)) {
      setError('Add at least one medicine with a quantity greater than zero.')
      return
    }
    if (!validPoint(location.point)) {
      setError('Capture your current location before submitting. A request is never sent from a fixed coordinate.')
      return
    }
    setError('')
    mutation.mutate({
      latitude: location.point.latitude,
      longitude: location.point.longitude,
      items: parsed.map((item) => ({ medicineName: item.medicineName, quantity: item.quantity, dosage: item.dosage || undefined })),
    })
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      <AnimatedEntrance index={0}>
        <BrutalCard>
          <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 21 }}>
            The same list is forwarded to every pharmacy found around this location.
          </Text>
        </BrutalCard>
      </AnimatedEntrance>

      <AnimatedEntrance index={1}>
        <BrutalCard style={{ gap: 12 }}>
          <SectionLabel label="Add medicine" />
          <Field label="Medicine name" value={name} onChangeText={setName} placeholder="e.g. Paracetamol 500mg" />
          <Button label="+ Add medicine" tone="dark" onPress={() => addMedicine(name)} disabled={!name.trim()} />
          <View style={{ gap: 6, marginTop: 4 }}>
            <Text style={{ fontSize: 11, fontWeight: '600', color: colors.muted, letterSpacing: 1.1, textTransform: 'uppercase' }}>
              Quick picks
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {suggestions.map((suggestion) => (
                <Button key={suggestion} compact label={`+ ${suggestion}`} tone="ghost" onPress={() => addMedicine(suggestion)} />
              ))}
            </View>
          </View>
        </BrutalCard>
      </AnimatedEntrance>

      {medicines.length > 0 ? <SectionLabel label={`List (${medicines.length})`} /> : null}

      {medicines.map((medicine, index) => (
        <AnimatedEntrance key={medicine.medicineName} index={index}>
          <BrutalCard style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontWeight: '600', fontSize: 16, color: colors.ink, flex: 1, letterSpacing: -0.2 }}>
                {medicine.medicineName}
              </Text>
              <Button
                compact
                label="Remove ×"
                tone="danger"
                onPress={() => setMedicines((current) => current.filter((_, itemIndex) => itemIndex !== index))}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Field
                  label="Quantity"
                  value={medicine.quantity}
                  keyboard="numeric"
                  onChangeText={(value) => setMedicines((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, quantity: value } : item))}
                />
              </View>
              <View style={{ flex: 2 }}>
                <Field
                  label="Dosage (opt)"
                  value={medicine.dosage}
                  placeholder="e.g. 500mg"
                  onChangeText={(value) => setMedicines((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, dosage: value } : item))}
                />
              </View>
            </View>
          </BrutalCard>
        </AnimatedEntrance>
      ))}

      <AnimatedEntrance index={2}>
        <BrutalCard backgroundColor={location.point ? colors.okBg : colors.card} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontWeight: '600', fontSize: 15, color: colors.ink, letterSpacing: -0.2 }}>
              Location · {location.status}
            </Text>
            <PulseDot
              color={location.point ? colors.sage : location.status === 'loading' ? colors.gold : colors.terracotta}
              active={location.status === 'loading' || !!location.point}
            />
          </View>
          <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>{location.message}</Text>
          {location.point ? (
            <Text style={{ color: colors.ink, fontFamily: monoFont, fontSize: 13 }}>
              {location.point.latitude.toFixed(5)}, {location.point.longitude.toFixed(5)}
            </Text>
          ) : null}
          <Button
            label={location.point ? 'Retry location' : 'Use my location'}
            tone="ghost"
            onPress={() => void location.capture()}
            disabled={location.status === 'loading'}
          />
        </BrutalCard>
      </AnimatedEntrance>

      {(error || mutation.isError) ? (
        <Notice text={error || (mutation.error instanceof ApiError ? mutation.error.message : 'The request could not be created.')} />
      ) : null}

      <Button
        label={mutation.isPending ? 'Submitting…' : 'Submit request'}
        onPress={submit}
        disabled={mutation.isPending || !location.point || medicines.length === 0}
      />
    </ScrollView>
  )
}
