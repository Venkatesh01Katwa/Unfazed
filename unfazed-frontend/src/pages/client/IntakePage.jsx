import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axiosInstance';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  PageContainer,
  Select,
  Textarea,
} from '../../components/common';
import { usePageMeta } from '../../utils/usePageMeta';

export default function IntakePage() {
  const { slug } = useParams();
  const [submittedInfo, setSubmittedInfo] = useState(null);
  const [serverError, setServerError] = useState('');

  usePageMeta({
    title: 'Client Intake & Consent — Unfazed',
    description: 'Complete your pre-session intake form and digital consent.',
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      age: '',
      gender: '',
      occupation: '',
      city: '',
      presentingConcern: '',
      history: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      emergencyContactRelationship: '',
      consentGiven: false,
    },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const res = await api.post('/clients/intake', {
        slug,
        ...values,
        consentGiven: Boolean(values.consentGiven),
      });
      setSubmittedInfo(res.data);
    } catch (err) {
      setServerError(
        err.errors?.[0]?.message ||
          err.message ||
          'Could not submit intake form.'
      );
    }
  };

  if (submittedInfo) {
    return (
      <PageContainer maxWidth="max-w-2xl" className="px-4 sm:px-6 py-12">
        <Card className="border-emerald-200">
          <CardHeader>
            <div>
              <Badge variant="success" className="mb-2">
                Intake Recorded
              </Badge>
              <CardTitle className="text-xl">
                Thank you — your intake and consent are saved
              </CardTitle>
              <CardDescription>
                Consent timestamp:{' '}
                {new Date(submittedInfo.consentTimestamp).toLocaleString()}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-ink-muted">
              Your therapist can now review your intake before your session.
            </p>
            <div className="flex items-center gap-4">
              <Link
                to={`/${slug}/book`}
                className="text-sm font-medium text-sage-700 hover:underline"
              >
                Book a session →
              </Link>
              <Link
                to={`/${slug}`}
                className="text-sm font-medium text-ink-muted hover:text-charcoal"
              >
                Back to profile
              </Link>
            </div>
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer
      maxWidth="max-w-2xl"
      className="px-4 sm:px-6 py-8 sm:py-12 space-y-5"
    >
      <div className="flex items-center justify-between">
        <Link
          to={`/${slug}`}
          className="text-sm font-medium text-ink-muted hover:text-charcoal"
        >
          ← Back to profile
        </Link>
        <Badge variant="sage">Pre-Session Onboarding</Badge>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle className="text-xl">Client Intake &amp; Consent Form</CardTitle>
            <CardDescription>
              Please complete this brief form before your first session.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {serverError && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-status-danger-bg px-3.5 py-2.5 text-sm text-status-danger-text"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                required
                error={errors.name?.message}
                {...register('name', { required: 'Full name is required' })}
              />
              <Input
                label="Email Address"
                type="email"
                required
                error={errors.email?.message}
                {...register('email', {
                  required: 'Email is required',
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: 'Enter a valid email address',
                  },
                })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input label="Phone" {...register('phone')} />
              <Input
                label="Age"
                type="number"
                min="5"
                max="120"
                error={errors.age?.message}
                {...register('age')}
              />
              <Select label="Gender" {...register('gender')}>
                <option value="">Prefer not to say</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Non-binary">Non-binary</option>
                <option value="Other">Other</option>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Occupation" {...register('occupation')} />
              <Input label="City" {...register('city')} />
            </div>

            <Textarea
              label="What brings you to therapy right now?"
              required
              rows={3}
              error={errors.presentingConcern?.message}
              {...register('presentingConcern', {
                required: 'Please share your presenting concern',
              })}
            />

            <Textarea
              label="Relevant medical or therapy history (optional)"
              rows={3}
              {...register('history')}
            />

            <div className="pt-2 border-t border-warm-100 space-y-3">
              <h3 className="text-sm font-semibold text-charcoal">
                Emergency Contact (optional)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input label="Contact Name" {...register('emergencyContactName')} />
                <Input label="Contact Phone" {...register('emergencyContactPhone')} />
                <Input
                  label="Relationship"
                  {...register('emergencyContactRelationship')}
                />
              </div>
            </div>

            <div className="rounded-xl border border-warm-200 bg-warm-50 p-4 space-y-1.5">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 rounded border-warm-300 text-sage-600 focus:ring-sage-500"
                  {...register('consentGiven', {
                    required: 'You must accept digital consent to submit',
                  })}
                />
                <span className="text-xs sm:text-sm text-charcoal leading-relaxed">
                  I consent to receiving therapy services and understand that my
                  intake information will be kept confidential by my therapist.
                  I confirm that the information provided above is accurate.
                </span>
              </label>
              {errors.consentGiven && (
                <p className="text-xs text-status-danger-text pl-7" role="alert">
                  {errors.consentGiven.message}
                </p>
              )}
            </div>

            <div className="flex justify-end">
              <Button type="submit" loading={isSubmitting} size="lg">
                Submit Intake &amp; Consent
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
