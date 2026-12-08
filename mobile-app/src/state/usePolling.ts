import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';

export function usePolling(task: () => Promise<void>, intervalMs: number) {
  useFocusEffect(useCallback(() => {
    void task();
    const id = setInterval(() => void task(), intervalMs);
    return () => clearInterval(id);
  }, [task, intervalMs]));
}
