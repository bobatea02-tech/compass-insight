import { useEffect, useState } from 'react';
import { API_URL } from '@/types/compass';

export type HealthStatus = 'open' | 'connecting' | 'closed';

function getApiUrl(): string {
  const url = import.meta.env.VITE_API_URL?.trim();
  if (url) return url.replace(/\/$/, '');
  const ws = import.meta.env.VITE_WS_URL?.trim();
  if (ws) return ws.replace(/^ws/, 'http').replace(/\/ws\/?.*$/, '').replace(/\/$/, '');
  return API_URL.replace(/\/$/, '');
}

/** Poll the backend readiness endpoint; never assume a failed request is healthy. */
export function useBackendHealth(intervalMs = 20000): HealthStatus {
  const base = getApiUrl();
  const [status, setStatus] = useState<HealthStatus>('connecting');

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let active: AbortController | undefined;
    setStatus('connecting');

    const ping = async () => {
      const ctrl = new AbortController();
      active = ctrl;
      const timeout = setTimeout(() => ctrl.abort(), 5000);
      try {
        const res = await fetch(`${base}/health`, { signal: ctrl.signal, cache: 'no-store' });
        const data = res.ok ? await res.json() : null;
        if (!cancelled) setStatus(res.ok && data?.status === 'ok' ? 'open' : 'closed');
      } catch {
        if (!cancelled) setStatus('closed');
      } finally {
        clearTimeout(timeout);
        active = undefined;
        if (!cancelled) timer = setTimeout(ping, intervalMs);
      }
    };

    void ping();
    return () => {
      cancelled = true;
      active?.abort();
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [base, intervalMs]);

  return status;
}
