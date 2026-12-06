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
  EmptyState,
  ErrorState,
  Input,
  Loader,
  PageContainer,
  Select,
} from '../../components/common';
import { formatINR } from '../../utils/mockData';
import { useEntitlement } from '../../hooks/useEntitlement';
import UpgradePrompt from '../../components/common/UpgradePrompt';
import { usePageMeta } from '../../utils/usePageMeta';

const STATUS_BADGE = {
  paid: 'success',
  created: 'warning',
  failed: 'danger',
  refunded: 'neutral',
};

export default function Payments() {
  usePageMeta({
    title: 'Payments & Packages — Unfazed Dashboard',
    description: 'Configure session packages, view Razorpay payments, and download invoices.',
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [payments, setPayments] = useState([]);
  const [packages, setPackages] = useState([]);

  // Create package form
  const [pkgName, setPkgName] = useState('3-Session Care Pack');
  const [sessionCount, setSessionCount] = useState('3');
  const [pricePerSessionInr, setPricePerSessionInr] = useState('1400');
  const [validityDays, setValidityDays] = useState('90');
  const [creating, setCreating] = useState(false);
  const [pkgMsg, setPkgMsg] = useState('');
  const { allowed: canCreatePackages, currentTier } =
    useEntitlement('packageCreation');

  const apiBaseUrl =
    import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [payRes, pkgRes] = await Promise.all([
        api.get('/payments'),
        api.get('/payments/packages'),
      ]);
      setPayments(payRes.data?.payments || []);
      setPackages(pkgRes.data?.packages || []);
    } catch (err) {
      setError(err.message || 'Could not load payments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/payments'), api.get('/payments/packages')])
      .then(([payRes, pkgRes]) => {
        if (!active) return;
        setPayments(payRes.data?.payments || []);
        setPackages(pkgRes.data?.packages || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load payments.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreatePackage = async (e) => {
    e.preventDefault();
    setCreating(true);
    setPkgMsg('');
    try {
      const perSessionPaise = Math.round(
        Math.max(1, Number(pricePerSessionInr) || 0) * 100
      );
      const res = await api.post('/payments/packages', {
        name: pkgName,
        sessionCount: Number(sessionCount),
        pricePerSession: perSessionPaise,
        validityDays: Number(validityDays) || 90,
      });
      if (res.data?.package) {
        setPackages((prev) => [...prev, res.data.package]);
      }
      setPkgMsg('Session package created.');
    } catch (err) {
      setPkgMsg(err.message || 'Could not create package.');
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <PageContainer title="Payments & Packages">
        <Loader message="Loading payments and packages..." />
      </PageContainer>
    );
  }

  if (error) {
    return (
      <PageContainer title="Payments & Packages">
        <ErrorState title="Could not load payments" message={error} onRetry={loadData} />
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title="Payments & Packages"
      subtitle="Razorpay test-mode transactions, session packages, and GST-style demo invoices."
      actions={<Badge variant="neutral">Razorpay Test Mode</Badge>}
    >
      <div className="space-y-6">
        {/* Session Packages */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Session Packages (3 / 6 / 12 Sessions)</CardTitle>
              <CardDescription>
                Offer multi-session bundles with per-session pricing and expiry tracking.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {!canCreatePackages && (
              <UpgradePrompt
                title="Session packages require Professional or Premium"
                message="Upgrade your plan to offer 3, 6, and 12-session bundles to clients."
                currentTier={currentTier}
              />
            )}
            <form
              onSubmit={handleCreatePackage}
              className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div className="sm:col-span-2">
                <Input
                  label="Package Name"
                  required
                  value={pkgName}
                  onChange={(e) => setPkgName(e.target.value)}
                />
              </div>
              <Select
                label="Sessions"
                value={sessionCount}
                onChange={(e) => setSessionCount(e.target.value)}
              >
                <option value="3">3 Sessions</option>
                <option value="6">6 Sessions</option>
                <option value="12">12 Sessions</option>
              </Select>
              <Input
                label="Per Session (₹)"
                type="number"
                min="10"
                required
                value={pricePerSessionInr}
                onChange={(e) => setPricePerSessionInr(e.target.value)}
              />
              <Button type="submit" loading={creating}>
                Add Package
              </Button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Validity (days)"
                type="number"
                min="1"
                max="365"
                value={validityDays}
                onChange={(e) => setValidityDays(e.target.value)}
              />
              <div className="flex items-end pb-1">
                {pkgMsg && <p className="text-xs text-sage-700">{pkgMsg}</p>}
              </div>
            </div>

            {packages.length === 0 ? (
              <EmptyState
                title="No packages configured"
                description="Create a 3, 6, or 12-session package above."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {packages.map((pkg) => (
                  <div
                    key={pkg._id}
                    className="rounded-xl border border-warm-200 bg-warm-50 p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-charcoal">
                        {pkg.name}
                      </p>
                      <Badge variant="sage">{pkg.sessionCount}x</Badge>
                    </div>
                    <p className="text-sm text-charcoal">
                      {formatINR(pkg.totalPrice)}{' '}
                      <span className="text-xs text-ink-muted">
                        ({formatINR(pkg.pricePerSession)}/session)
                      </span>
                    </p>
                    <p className="text-xs text-ink-muted">
                      Valid for {pkg.validityDays} days
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Payment History */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Payment History</CardTitle>
              <CardDescription>
                Transactions update only after verified Razorpay signature or webhook.
              </CardDescription>
            </div>
            <Badge variant="neutral">{payments.length} records</Badge>
          </CardHeader>
          <CardContent>
            {payments.length === 0 ? (
              <EmptyState
                title="No payments recorded yet"
                description="Completed and pending Razorpay test transactions will appear here."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-warm-200 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      <th className="py-2.5 pr-4">Client</th>
                      <th className="py-2.5 pr-4">Type</th>
                      <th className="py-2.5 pr-4">Amount</th>
                      <th className="py-2.5 pr-4">Net</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Invoice</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warm-100">
                    {payments.map((p) => (
                      <tr key={p._id}>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-charcoal">
                            {p.clientId?.name || 'Client'}
                          </p>
                          <p className="text-xs text-ink-muted">
                            {p.clientId?.email}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-ink-muted">
                          {p.packageId
                            ? `${p.packageId.name} (${p.packageId.sessionCount})`
                            : 'Single Session'}
                        </td>
                        <td className="py-3 pr-4 font-medium text-charcoal">
                          {formatINR(p.amount)}
                        </td>
                        <td className="py-3 pr-4 text-ink-muted">
                          {formatINR(p.netAmount)}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant={STATUS_BADGE[p.status] || 'neutral'}>
                            {p.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          {p.status === 'paid' ? (
                            <a
                              href={`${apiBaseUrl}/payments/${p._id}/invoice`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-medium text-sage-700 hover:underline"
                            >
                              Download PDF
                            </a>
                          ) : (
                            <span className="text-xs text-ink-subtle">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
