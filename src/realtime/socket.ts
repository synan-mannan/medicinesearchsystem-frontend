import { Client, IMessage, StompSubscription } from '@stomp/stompjs'
import { useEffect, useState } from 'react'
import { getAuthToken, webSocketUrl } from '../api/http'
import type { RealtimeEvent } from '../api/types'

export type ConnectionState = 'connecting' | 'live' | 'reconnecting' | 'offline'
type Listener = (event: RealtimeEvent) => void

class RealtimeClient {
  private client: Client | null = null
  private state: ConnectionState = 'offline'
  private stateListeners = new Set<(state: ConnectionState) => void>()
  private reconnectListeners = new Set<() => void>()
  private subscriptions = new Map<string, { listeners: Set<Listener>; stomp?: StompSubscription }>()
  private attempts = 0
  private closing = false

  connectionState() {
    return this.state
  }

  watchState(listener: (state: ConnectionState) => void) {
    this.stateListeners.add(listener)
    listener(this.state)
    return () => {
      this.stateListeners.delete(listener)
    }
  }

  watchReconnect(listener: () => void) {
    this.reconnectListeners.add(listener)
    return () => {
      this.reconnectListeners.delete(listener)
    }
  }

  connect() {
    this.closing = false
    if (this.client?.active) return
    const token = getAuthToken()
    if (!token) {
      this.publish('offline')
      return
    }
    this.publish(this.attempts > 0 ? 'reconnecting' : 'connecting')
    this.client = new Client({
      brokerURL: webSocketUrl(),
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 4000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        const restored = this.attempts > 0
        this.attempts = 0
        this.publish('live')
        for (const [topic, entry] of this.subscriptions) this.bind(topic, entry)
        if (restored) this.reconnectListeners.forEach((listener) => listener())
      },
      onStompError: () => this.publish('reconnecting'),
      onWebSocketClose: () => {
        if (this.closing) {
          this.publish('offline')
          return
        }
        this.attempts += 1
        this.publish('reconnecting')
      },
    })
    this.client.activate()
  }

  subscribe(topic: string, listener: Listener) {
    let entry = this.subscriptions.get(topic)
    if (!entry) {
      entry = { listeners: new Set() }
      this.subscriptions.set(topic, entry)
    }
    entry.listeners.add(listener)
    if (this.client?.connected) this.bind(topic, entry)
    else this.connect()
    return () => {
      entry?.listeners.delete(listener)
      if (entry && entry.listeners.size === 0) {
        entry.stomp?.unsubscribe()
        this.subscriptions.delete(topic)
      }
    }
  }

  disconnect() {
    this.closing = true
    this.attempts = 0
    for (const entry of this.subscriptions.values()) entry.stomp?.unsubscribe()
    this.subscriptions.clear()
    void this.client?.deactivate()
    this.client = null
    this.publish('offline')
  }

  private bind(topic: string, entry: { listeners: Set<Listener>; stomp?: StompSubscription }) {
    entry.stomp?.unsubscribe()
    entry.stomp = this.client?.subscribe(topic, (message: IMessage) => {
      try {
        const event = JSON.parse(message.body) as RealtimeEvent
        entry.listeners.forEach((listener) => listener(event))
      } catch {
        /* ignore malformed frames */
      }
    })
  }

  private publish(state: ConnectionState) {
    this.state = state
    this.stateListeners.forEach((listener) => listener(state))
  }
}

export const realtimeClient = new RealtimeClient()

export function useRealtimeTopic(topic: string | null, onEvent: (event: RealtimeEvent) => void, onReconnect?: () => void) {
  const [connection, setConnection] = useState<ConnectionState>(realtimeClient.connectionState())
  useEffect(() => realtimeClient.watchState(setConnection), [])
  useEffect(() => {
    if (!onReconnect) return
    return realtimeClient.watchReconnect(onReconnect)
  }, [onReconnect])
  useEffect(() => {
    if (!topic) return
    return realtimeClient.subscribe(topic, onEvent)
  }, [topic, onEvent])
  return connection
}
