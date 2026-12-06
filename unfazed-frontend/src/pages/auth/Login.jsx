import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  PageContainer,
} from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { usePageMeta } from '../../utils/usePageMeta';

export default function Login() {
  usePageMeta({
    title: 'Sign In — Unfazed',
    description: 'Sign in as a Client or Therapist on Unfazed.',
  });

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [role, setRole] = useState('client');
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await login({ ...values, role });
      const fallbackDest = role === 'client' ? '/portal' : '/dashboard';
      const from = location.state?.from?.pathname || fallbackDest;
      navigate(from, { replace: true });
    } catch (err) {
      setServerError(err.message || 'Unable to sign in. Please try again.');
    }
  };

  return (
    <PageContainer maxWidth="max-w-md" className="py-12 sm:py-16 px-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="text-xl">Welcome back</CardTitle>
            <CardDescription>
              Choose your account type to sign in.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {/* Role Switcher */}
          <div
            role="tablist"
            aria-label="Account type"
            className="grid grid-cols-2 gap-1 p-1 mb-5 rounded-xl bg-warm-50 border border-warm-200"
          >
            <button
              type="button"
              role="tab"
              aria-selected={role === 'client'}
              onClick={() => {
                setRole('client');
                setServerError('');
              }}
              className={`py-2 rounded-lg text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                role === 'client'
                  ? 'bg-white text-charcoal shadow-card'
                  : 'text-ink-muted hover:text-charcoal'
              }`}
            >
              Login as Client
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={role === 'therapist'}
              onClick={() => {
                setRole('therapist');
                setServerError('');
              }}
              className={`py-2 rounded-lg text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                role === 'therapist'
                  ? 'bg-white text-charcoal shadow-card'
                  : 'text-ink-muted hover:text-charcoal'
              }`}
            >
              Login as Therapist
            </button>
          </div>

          {serverError && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-status-danger-bg px-3.5 py-2.5 text-sm text-status-danger-text"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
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

            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              error={errors.password?.message}
              {...register('password', {
                required: 'Password is required',
              })}
            />

            <Button
              type="submit"
              loading={isSubmitting}
              className="w-full mt-2"
              size="lg"
            >
              {role === 'client' ? 'Sign In as Client' : 'Sign In as Therapist'}
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-ink-muted">
            New to Unfazed?{' '}
            <Link
              to="/register"
              className="font-medium text-sage-700 hover:underline"
            >
              Create an account
            </Link>
          </p>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
