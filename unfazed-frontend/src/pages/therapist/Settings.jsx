import { useEffect, useState } from 'react';
import api from '../../api/axiosInstance';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  Loader,
  PageContainer,
} from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { formatINR } from '../../utils/mockData';
import { usePageMeta } from '../../utils/usePageMeta';

export default function Settings() {
  usePageMeta({
    title: 'Subscription & Settings — Unfazed Dashboard',
    description: 'Manage your subscription plan, client limits, and feature access.',
  });

  const { refreshUser } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [switching, setSwitching] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/therapists/subscription')
      .then((res) => {
        if (active) setSummary(res.data || null);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load subscription info.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSwitchTier = async (tierName) => {
    setSwitching(tierName);
    setStatusMsg('');
    try {
      const res = await api.put('/therapists/subscription', { tierName });
      setSummary(res.data || null);
      await refreshUser();
      setStatusMsg(`Switched plan to ${tierName.toUpperCase()} (demo mode).`);
    } catch (err) {
      setStatusMsg(err.message || 'Could not switch plan.');
    } finally {
      setSwitching('');
    }
  };

  if (loading) {
    return (
      <PageContainer title="Settings & Plan">
        <Loader message="Loading subscription details..." />
      </PageContainer>
    );
  }

  if (error || !summary) {
    return (
      <PageContainer title="Settings & Plan">
        <ErrorState title="Could not load subscription" message={error} />
      </PageContainer>
    );
  }

  const { currentTier, currentConfig, usage, availableTiers = [] } = summary;
  const clientLimit = currentConfig?.maxActiveClients ?? 5;

  return (
    <PageContainer
      title="Subscription & Plan"
      subtitle="All feature access is governed centrally by the Unfazed Entitlement Service."
      actions={
        <Badge variant="sage" className="capitalize">
          Current: {currentConfig?.displayName || currentTier}
        </Badge>
      }
    >
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Current Usage</CardTitle>
              <CardDescription>
                Active client capacity and enabled entitlements
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-6 text-sm">
            <div>
              <span className="text-ink-muted block text-xs">Active Clients</span>
              <span className="text-lg font-semibold text-charcoal">
                {usage?.activeClients ?? 0} /{' '}
                {clientLimit === -1 ? 'Unlimited' : clientLimit}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block text-xs">Analytics Depth</span>
              <span className="text-lg font-semibold text-charcoal capitalize">
                {currentConfig?.features?.analyticsDepth || 'basic'}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block text-xs">Session Packages</span>
              <span className="text-lg font-semibold text-charcoal">
                {currentConfig?.features?.packageCreation ? 'Enabled' : 'Locked'}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block text-xs">SOAP / DAP Templates</span>
              <span className="text-lg font-semibold text-charcoal">
                {currentConfig?.features?.advancedNoteTemplates ? 'Enabled' : 'Locked'}
              </span>
            </div>
          </CardContent>
        </Card>

        {statusMsg && (
          <div
            role="status"
            className="rounded-lg border border-emerald-200 bg-status-success-bg px-4 py-3 text-sm text-status-success-text"
          >
            {statusMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {availableTiers.map((tier) => {
            const isCurrent = tier.tierName === currentTier;
            return (
              <Card
                key={tier.tierName}
                className={`flex flex-col justify-between ${
                  isCurrent ? 'border-sage-500 ring-1 ring-sage-500/30' : ''
                }`}
              >
                <div>
                  <CardHeader>
                    <div>
                      <CardTitle>{tier.displayName}</CardTitle>
                      <CardDescription>
                        {tier.pricing?.monthly === 0
                          ? 'Free'
                          : `${formatINR(tier.pricing?.monthly)}/month`}
                      </CardDescription>
                    </div>
                    {isCurrent && <Badge variant="success">Active</Badge>}
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2 text-xs sm:text-sm text-charcoal">
                      <li>
                        • Active clients:{' '}
                        <strong>
                          {tier.maxActiveClients === -1
                            ? 'Unlimited'
                            : tier.maxActiveClients}
                        </strong>
                      </li>
                      <li>
                        • Analytics:{' '}
                        <strong className="capitalize">
                          {tier.features?.analyticsDepth}
                        </strong>
                      </li>
                      <li>
                        • Session packages:{' '}
                        <strong>
                          {tier.features?.packageCreation ? 'Included' : 'No'}
                        </strong>
                      </li>
                      <li>
                        • SOAP / DAP templates:{' '}
                        <strong>
                          {tier.features?.advancedNoteTemplates ? 'Included' : 'No'}
                        </strong>
                      </li>
                    </ul>
                  </CardContent>
                </div>

                <div className="pt-5">
                  <Button
                    variant={isCurrent ? 'secondary' : 'primary'}
                    className="w-full"
                    disabled={isCurrent}
                    loading={switching === tier.tierName}
                    onClick={() => handleSwitchTier(tier.tierName)}
                  >
                    {isCurrent ? 'Current Plan' : `Switch to ${tier.displayName}`}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </PageContainer>
  );
}
