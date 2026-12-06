import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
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
  Input,
  Loader,
  PageContainer,
} from '../../components/common';
import { formatINR } from '../../utils/mockData';
import { usePageMeta } from '../../utils/usePageMeta';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function Payment() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('sessionId');
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPkg, setSelectedPkg] = useState(null);
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [paidResult, setPaidResult] = useState(null);

  usePageMeta({
    title: 'Packages & Checkout — Unfazed',
    description: 'Purchase a therapy session package using Razorpay test mode.',
  });

  useEffect(() => {
    let active = true;
    api
      .get(`/payments/public-packages/${encodeURIComponent(slug || '')}`)
      .then((res) => {
        if (!active) return;
        const list = res.data?.packages || [];
        setPackages(list);
        if (list.length > 0) setSelectedPkg(list[0]);
      })
      .catch(() => {
        if (active) setPackages([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (!selectedPkg && !sessionId) return;
    setProcessing(true);
    setError('');

    try {
      const orderRes = await api.post('/payments/create-order', {
        slug,
        ...(sessionId ? { sessionId } : { packageId: selectedPkg._id }),
        clientName,
        clientEmail,
      });

      const orderData = orderRes.data;
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setError('Razorpay checkout script could not be loaded.');
        setProcessing(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'Unfazed (Test Mode)',
        description: selectedPkg.name,
        order_id: orderData.orderId,
        prefill: { name: clientName, email: clientEmail },
        handler: async (response) => {
          try {
            const verifyRes = await api.post('/payments/verify', {
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            setPaidResult(verifyRes.data?.payment || null);
          } catch (err) {
            setError(err.message || 'Payment verification failed.');
          } finally {
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: () => setProcessing(false),
        },
      });

      rzp.open();
    } catch (err) {
      setError(err.message || 'Could not initiate payment order.');
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <PageContainer maxWidth="max-w-3xl" className="px-4 py-12">
        <Loader message="Loading packages..." />
      </PageContainer>
    );
  }

  return (
    <PageContainer maxWidth="max-w-3xl" className="px-4 sm:px-6 py-10 space-y-6">
      <div className="flex items-center justify-between">
        <Link to={`/${slug}`} className="text-sm font-medium text-ink-muted hover:text-charcoal">
          ← Back to profile
        </Link>
        <Badge variant="neutral">Razorpay Test Mode</Badge>
      </div>

      {paidResult ? (
        <Card className="border-emerald-200">
          <CardHeader>
            <div>
              <Badge variant="success" className="mb-2">
                Payment Verified
              </Badge>
              <CardTitle>Package activated</CardTitle>
              <CardDescription>
                Invoice {paidResult.invoiceNumber} · Amount paid:{' '}
                {formatINR(paidResult.amount)}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <Link to={`/${slug}/book`} className="text-sm font-medium text-sage-700 hover:underline">
              Book your next session →
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Session Packages</CardTitle>
              <CardDescription>
                Select a package to pay securely via Razorpay test mode.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {packages.length === 0 ? (
              <EmptyState
                title="No packages available"
                description="This therapist has not published multi-session packages yet."
              />
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {packages.map((pkg) => {
                    const active = selectedPkg?._id === pkg._id;
                    return (
                      <button
                        key={pkg._id}
                        type="button"
                        onClick={() => setSelectedPkg(pkg)}
                        className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                          active
                            ? 'bg-sage-50 border-sage-500'
                            : 'bg-white border-warm-200 hover:bg-warm-50'
                        }`}
                      >
                        <p className="text-sm font-semibold text-charcoal">
                          {pkg.name}
                        </p>
                        <p className="text-base font-semibold text-sage-700 mt-1">
                          {formatINR(pkg.totalPrice)}
                        </p>
                        <p className="text-xs text-ink-muted mt-0.5">
                          {pkg.sessionCount} sessions · {pkg.validityDays} days
                        </p>
                      </button>
                    );
                  })}
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-status-danger-bg px-3.5 py-2.5 text-sm text-status-danger-text"
                  >
                    {error}
                  </div>
                )}

                <form onSubmit={handleCheckout} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="Full Name"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                    />
                    <Input
                      label="Email Address"
                      type="email"
                      required
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                    />
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit" loading={processing} size="lg">
                      Pay {selectedPkg ? formatINR(selectedPkg.totalPrice) : ''} (Test)
                    </Button>
                  </div>
                </form>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </PageContainer>
  );
}
