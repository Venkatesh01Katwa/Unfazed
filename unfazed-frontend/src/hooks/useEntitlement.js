import { useCallback, useEffect, useState } from 'react';
import api from '../api/axiosInstance';

/**
 * Frontend UI-hint hook for checking subscription entitlements.
 * Backend EntitlementService.canAccess() remains the authoritative gate.
 */
export function useEntitlement(featureKey) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchSummary = useCallback(async () => {
    try {
      const res = await api.get('/therapists/subscription');
      setSummary(res.data || null);
    } catch {
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get('/therapists/subscription')
      .then((res) => {
        if (active) setSummary(res.data || null);
      })
      .catch(() => {
        if (active) setSummary(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const config = summary?.currentConfig;
  let allowed = false;
  let value = null;

  if (config) {
    if (featureKey === 'maxActiveClients') {
      const limit = config.maxActiveClients;
      const current = summary?.usage?.activeClients ?? 0;
      allowed = limit === -1 || current < limit;
      value = { limit, current };
    } else if (featureKey === 'analyticsDepth') {
      allowed = true;
      value = config.features?.analyticsDepth || 'basic';
    } else if (config.features && featureKey in config.features) {
      allowed = Boolean(config.features[featureKey]);
      value = allowed;
    }
  }

  return {
    allowed,
    value,
    currentTier: summary?.currentTier || 'free',
    summary,
    loading,
    refresh: fetchSummary,
  };
}
