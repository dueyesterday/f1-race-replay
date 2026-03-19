import { useEffect, useRef, useCallback } from 'react'

interface Options {
  onMessage: (data: unknown) => void
  onOpen?: () => void
  onClose?: () => void
  reconnectDelayMs?: number
  maxRetries?: number
}

export function useWebSocket(url: string | null, options: Options) {
  const wsRef = useRef<WebSocket | null>(null)
  const retriesRef = useRef(0)
  const maxRetries = options.maxRetries ?? 5
  const reconnectDelayMs = options.reconnectDelayMs ?? 2000
  const optionsRef = useRef(options)
  optionsRef.current = options

  const connect = useCallback(() => {
    if (!url) return

    const ws = new WebSocket(url)
    wsRef.current = ws

    ws.onopen = () => {
      retriesRef.current = 0
      optionsRef.current.onOpen?.()
    }

    ws.onmessage = (event) => {
      try {
        optionsRef.current.onMessage(JSON.parse(event.data))
      } catch {
        // ignore malformed messages
      }
    }

    ws.onclose = () => {
      optionsRef.current.onClose?.()
      if (retriesRef.current < maxRetries) {
        retriesRef.current++
        setTimeout(connect, reconnectDelayMs * retriesRef.current)
      }
    }

    ws.onerror = () => ws.close()
  }, [url, maxRetries, reconnectDelayMs])

  useEffect(() => {
    connect()
    return () => {
      wsRef.current?.close()
      wsRef.current = null
    }
  }, [connect])

  const send = useCallback((data: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data))
    }
  }, [])

  return { send }
}
