import { useEffect, useRef } from 'react';
import { API_URL } from '@/services/api';

export type GroupEvent = { type: string; groupId: string; occurredAt: string; payload: Record<string, unknown> };

/**
 * Subscribes to the backend's per-group WebSocket event stream and calls `onEvent`
 * for every real event (connection/pong frames are swallowed). Reconnects automatically
 * on drop. Use this to refetch screen data live instead of only on focus.
 */
export function useGroupEvents(groupId: string | undefined, token: string | undefined, onEvent: (event: GroupEvent) => void) {
  const onEventRef = useRef(onEvent);
  useEffect(() => {
    onEventRef.current = onEvent;
  });

  useEffect(() => {
    if (!groupId || !token) return undefined;

    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

    const connect = () => {
      const wsUrl = `${API_URL.replace(/^http/, 'ws')}/api/v1/groups/${groupId}/events?token=${encodeURIComponent(token)}`;
      socket = new WebSocket(wsUrl);

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data)) as GroupEvent & { type: string };
          if (data.type === 'connected' || data.type === 'pong') return;
          onEventRef.current(data);
        } catch {
          // ignore malformed frames
        }
      };

      socket.onclose = () => {
        if (!stopped) reconnectTimer = setTimeout(connect, 3000);
      };

      socket.onerror = () => {
        socket?.close();
      };
    };

    connect();

    return () => {
      stopped = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [groupId, token]);
}
