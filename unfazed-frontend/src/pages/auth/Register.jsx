import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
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

export default function Register() {
  usePageMeta({
    title: 'Create Account — Unfazed',
    description: 'Sign up as a Client or Therapist on Unfazed.',
  });

  const { register: signup } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState('client');
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { name: '', email: '', password: '' },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await signup({ ...values, role });
      navigate(role === 'client' ? '/portal' : '/dashboard', { replace: true });
    } catch (err) {
      if (Array.isArray(err.errors) && err.errors.length > 0) {
        err.errors.forEach(({ field, message }) => {
          if (field === 'name' || field === 'email' || field === 'password') {
            setError(field, { type: 'server', message });
          }
        });
      }
      setServerError(err.message || 'Unable to create account.');
    }
  };

  return (
    <PageContainer maxWidth="max-w-md" className="py-12 sm:py-16 px-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="text-xl">Create your account</CardTitle>
            <CardDescription>
              {role === 'client'
                ? 'Book sessions, complete intake, and access shared notes.'
                : 'Start your therapist workspace and branded public link.'}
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
              Sign Up as Client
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
              Sign Up as Therapist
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
              label="Full name"
              type="text"
              autoComplete="name"
              placeholder={role === 'therapist' ? 'Dr. Ananya Sharma' : 'Aarav Mehta'}
              required
              error={errors.name?.message}
              {...register('name', {
                required: 'Full name is required',
                minLength: {
                  value: 2,
                  message: 'Name must be at least 2 characters',
                },
              })}
            />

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
              autoComplete="new-password"
              placeholder="At least 8 characters"
              helperText="Use at least 8 characters."
              required
              error={errors.password?.message}
              {...register('password', {
                required: 'Password is required',
                minLength: {
                  value: 8,
                  message: 'Password must be at least 8 characters',
                },
              })}
            />

            <Button
              type="submit"
              loading={isSubmitting}
              className="w-full mt-2"
              size="lg"
            >
              {role === 'client' ? 'Create Client Account' : 'Create Therapist Account'}
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-ink-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-sage-700 hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
