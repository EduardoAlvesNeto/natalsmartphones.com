'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  loadPublishedCatalog,
  type CatalogConfig,
  type CatalogSnapshot,
} from '@/lib/catalog';

export const CATALOG_REFRESH_MS = 300_000;

export function usePublishedCatalog(config: CatalogConfig | null) {
  const origin = config?.origin;
  const tenantId = config?.tenantId;
  const [snapshot, setSnapshot] = useState<CatalogSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const snapshotRef = useRef<CatalogSnapshot | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const lastSuccessAtRef = useRef(Number.NEGATIVE_INFINITY);

  const retry = useCallback(async () => {
    if (!origin || !tenantId) {
      setLoading(false);
      setRefreshing(false);
      setError('Catálogo indisponível no momento.');
      return;
    }

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const hasSnapshot = Boolean(snapshotRef.current);
    setError(null);
    setLoading(!hasSnapshot);
    setRefreshing(hasSnapshot);

    try {
      const nextSnapshot = await loadPublishedCatalog(
        { origin, tenantId },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      lastSuccessAtRef.current = Date.now();
      snapshotRef.current = nextSnapshot;
      setSnapshot(nextSnapshot);
    } catch (loadError) {
      if (controller.signal.aborted) return;
      setError(loadError instanceof Error
        ? loadError.message
        : 'Não foi possível carregar os produtos.');
    } finally {
      if (!controller.signal.aborted && controllerRef.current === controller) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [origin, tenantId]);

  useEffect(() => {
    void retry();
    return () => controllerRef.current?.abort();
  }, [retry]);

  useEffect(() => {
    if (!origin || !tenantId) return;

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void retry();
    }, CATALOG_REFRESH_MS);
    const refreshWhenVisible = () => {
      const isStale = Date.now() - lastSuccessAtRef.current >= CATALOG_REFRESH_MS;
      if (document.visibilityState === 'visible' && isStale) void retry();
    };
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [origin, retry, tenantId]);

  return { snapshot, loading, refreshing, error, retry };
}
