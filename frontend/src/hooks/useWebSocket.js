import { useState, useEffect, useRef, useCallback } from 'react'

export function useWebSocket() {
  const [logs, setLogs] = useState([])
  const [connected, setConnected] = useState(false)
  const wsRef = useRef(null)

  const connect = useCallback(() => {
    const ws = new WebSocket('ws://localhost:8000/ws/agent')
    wsRef.current = ws

    ws.onopen = () => setConnected(true)
    ws.onclose = () => {
      setConnected(false)
      // Reconnect after 3 seconds
      setTimeout(connect, 3000)
    }
    ws.onerror = () => ws.close()
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === 'agent_log') {
          setLogs((prev) => [
            { message: data.message, timestamp: data.timestamp, id: Date.now() },
            ...prev.slice(0, 99),
          ])
        }
      } catch {}
    }
  }, [])

  useEffect(() => {
    connect()
    return () => wsRef.current?.close()
  }, [connect])

  return { logs, connected }
}
