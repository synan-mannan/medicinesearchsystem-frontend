import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createMedicineRequest } from '../../src/api/requests'
import { ApiError } from '../../src/api/http'
import { usePhoneLocation, validPoint } from '../../src/components/useLocation'
import { Button, Field, Notice, colors } from '../../src/components/ui'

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
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ color: colors.muted }}>The same list is forwarded to every pharmacy found around this location.</Text>
      <Field label="Medicine name" value={name} onChangeText={setName} />
      <Button label="Add medicine" onPress={() => addMedicine(name)} disabled={!name.trim()} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {suggestions.map((suggestion) => (
          <Button key={suggestion} label={suggestion} tone="ghost" onPress={() => addMedicine(suggestion)} />
        ))}
      </View>
      {medicines.map((medicine, index) => (
        <View key={medicine.medicineName} style={{ backgroundColor: colors.card, borderRadius: 16, padding: 12, gap: 8 }}>
          <Text style={{ fontWeight: '700' }}>{medicine.medicineName}</Text>
          <Field label="Quantity" value={medicine.quantity} keyboard="numeric" onChangeText={(value) => setMedicines((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, quantity: value } : item))} />
          <Field label="Dosage, optional" value={medicine.dosage} onChangeText={(value) => setMedicines((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, dosage: value } : item))} />
          <Button label="Remove" tone="ghost" onPress={() => setMedicines((current) => current.filter((_, itemIndex) => itemIndex !== index))} />
        </View>
      ))}
      <View style={{ backgroundColor: colors.card, borderRadius: 16, padding: 12, gap: 8 }}>
        <Text style={{ fontWeight: '700' }}>Current location · {location.status}</Text>
        <Text style={{ color: colors.muted }}>{location.message}</Text>
        {location.point ? <Text>{location.point.latitude.toFixed(5)}, {location.point.longitude.toFixed(5)}</Text> : null}
        <Button label={location.point ? 'Retry location' : 'Use my location'} tone="ghost" onPress={() => void location.capture()} disabled={location.status === 'loading'} />
      </View>
      {(error || mutation.isError) ? <Notice text={error || (mutation.error instanceof ApiError ? mutation.error.message : 'The request could not be created.')} /> : null}
      <Button label={mutation.isPending ? 'Submitting…' : 'Submit one request'} onPress={submit} disabled={mutation.isPending || !location.point || medicines.length === 0} />
    </ScrollView>
  )
}
